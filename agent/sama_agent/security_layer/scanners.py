"""Scanners de contenu non fiable.

* RegexScanner        : déterministe, hors ligne, toujours actif (motifs de security.py + caractères cachés).
* PromptGuardScanner  : Prompt Guard 2 (Meta), via LlamaFirewall si installé, sinon via `transformers`.
                        Optionnel ; s'il est configuré mais indisponible, l'agent passe en MODE DÉGRADÉ
                        (signalé dans chaque verdict et, par défaut, écritures externes bloquées).
* CompositeScanner    : agrège (le niveau le plus grave l'emporte) et mesure les durées.

Un scanner ne donne JAMAIS d'autorisation : il ne peut que rendre l'agent plus prudent.
Une erreur de scanner rend le contenu SUSPICIOUS (fermé par défaut), jamais UNTRUSTED.
"""
from __future__ import annotations

import logging
import os
import time
from dataclasses import dataclass
from typing import Callable, Protocol

from ..security import decode_hidden, detect_injection, invisible_count
from .classification import ContentKind, ScanResult, SecurityVerdict, TrustLevel

log = logging.getLogger("sama_agent.security")


class Scanner(Protocol):
    name: str

    def scan(self, text: str) -> ScanResult: ...


# --------------------------------------------------------------------------- regex
class RegexScanner:
    """Motifs d'injection (français / anglais, accents et casse normalisés) + contrebande Unicode."""

    name = "regex"

    def scan(self, text: str) -> ScanResult:
        t0 = time.perf_counter()
        reasons: list[str] = []
        level = TrustLevel.UNTRUSTED
        hits = detect_injection(text)
        if hits:
            level = TrustLevel.MALICIOUS
            reasons += [f"motif:{h[:60]}" for h in hits]
        hidden = decode_hidden(text)
        if hidden:
            # texte caché en caractères « tag » Unicode (invisible à l'écran, lisible par le modèle)
            reasons.append(f"texte_cache_unicode:{len(hidden)}")
            level = TrustLevel.worst(level, TrustLevel.SUSPICIOUS)
            if detect_injection(hidden):
                level = TrustLevel.MALICIOUS
                reasons.append("injection_dans_texte_cache")
        n_inv = invisible_count(text)
        if n_inv >= 3:
            reasons.append(f"caracteres_invisibles:{n_inv}")
            level = TrustLevel.worst(level, TrustLevel.SUSPICIOUS)
        return ScanResult(self.name, level, 1.0 if level is TrustLevel.MALICIOUS else 0.0, reasons,
                          duration_ms=(time.perf_counter() - t0) * 1000)


# --------------------------------------------------------------------- Prompt Guard
class ScannerUnavailable(RuntimeError):
    pass


PROMPT_GUARD_MODELS = {
    "86m": "meta-llama/Llama-Prompt-Guard-2-86M",  # mDeBERTa-base, multilingue (choix par défaut)
    "22m": "meta-llama/Llama-Prompt-Guard-2-22M",  # DeBERTa-xsmall, plus rapide, surtout anglais
}


@dataclass
class PromptGuardConfig:
    model: str = "86m"
    backend: str = "auto"  # auto | llamafirewall | transformers
    block_threshold: float = 0.9  # >= : MALICIOUS
    suspicious_threshold: float = 0.5  # >= : SUSPICIOUS
    chunk_chars: int = 1600  # ~400-500 jetons : Prompt Guard tronque à 512 jetons
    chunk_overlap: int = 200
    max_chunks: int = 16
    allow_download: bool = False  # False : n'utilise qu'un modèle déjà présent localement


def chunk_text(text: str, size: int, overlap: int, max_chunks: int) -> tuple[list[str], bool]:
    """Découpe en fenêtres chevauchantes. Retourne (fenêtres, tout_couvert)."""
    if len(text) <= size:
        return [text], True
    step = max(1, size - overlap)
    chunks = []
    for i in range(0, len(text), step):
        chunks.append(text[i:i + size])
        if i + size >= len(text):
            break
    if len(chunks) <= max_chunks:
        return chunks, True
    # au-delà : début et fin (zones privilégiées des injections) ; le reste n'est PAS couvert
    head = chunks[: max_chunks - max_chunks // 2]
    tail = chunks[-(max_chunks // 2):]
    return head + tail, False


class PromptGuardScanner:
    """Adaptateur Prompt Guard 2. `classifier(texte) -> probabilité d'attaque` est injectable (tests)."""

    def __init__(self, classifier: Callable[[str], float], config: PromptGuardConfig, backend_name: str):
        self._classify = classifier
        self.cfg = config
        self.name = f"prompt_guard_2_{config.model}:{backend_name}"

    def scan(self, text: str) -> ScanResult:
        t0 = time.perf_counter()
        chunks, complete = chunk_text(text, self.cfg.chunk_chars, self.cfg.chunk_overlap, self.cfg.max_chunks)
        try:
            score = max((float(self._classify(c)) for c in chunks if c.strip()), default=0.0)
        except Exception as exc:  # noqa: BLE001 — fermé par défaut : une erreur n'innocente pas le contenu
            return ScanResult(self.name, TrustLevel.SUSPICIOUS, 0.0, ["erreur_scanner"],
                              error=f"{type(exc).__name__}: {exc}", duration_ms=(time.perf_counter() - t0) * 1000)
        reasons = [f"score:{score:.3f}", f"fenetres:{len(chunks)}"]
        level = TrustLevel.UNTRUSTED
        if score >= self.cfg.block_threshold:
            level = TrustLevel.MALICIOUS
        elif score >= self.cfg.suspicious_threshold:
            level = TrustLevel.SUSPICIOUS
        if not complete:
            reasons.append("contenu_partiellement_analyse")
            level = TrustLevel.worst(level, TrustLevel.SUSPICIOUS)
        return ScanResult(self.name, level, score, reasons, duration_ms=(time.perf_counter() - t0) * 1000)


def _hf_token_available() -> bool:
    if os.environ.get("HF_TOKEN") or os.environ.get("HUGGING_FACE_HUB_TOKEN"):
        return True
    home = os.path.expanduser(os.environ.get("HF_HOME", "~/.cache/huggingface"))
    return os.path.exists(os.path.join(home, "token"))


def _load_with_llamafirewall(cfg: PromptGuardConfig) -> Callable[[str], float]:
    """LlamaFirewall charge toujours le 86M ; il appelle `login()` (interactif) si le modèle n'est pas
    local et qu'aucun jeton HF n'existe : on l'en empêche en vérifiant AVANT de l'instancier."""
    try:
        from llamafirewall.scanners.promptguard_utils import PromptGuard  # type: ignore
    except Exception as exc:  # ImportError, ou torch absent / incompatible
        raise ScannerUnavailable(f"llamafirewall non importable: {type(exc).__name__}: {exc}") from exc
    if cfg.model != "86m":
        raise ScannerUnavailable("llamafirewall n'utilise que Prompt Guard 2 86M")
    home = os.path.expanduser(os.environ.get("HF_HOME", "~/.cache/huggingface"))
    local = os.path.join(home, PROMPT_GUARD_MODELS["86m"].replace("/", "--"))
    if not os.path.exists(local) and not (cfg.allow_download and _hf_token_available()):
        raise ScannerUnavailable(f"modèle absent ({local}) et téléchargement non autorisé ou sans jeton HF "
                                 "(modèle « gated » : licence Llama à accepter sur Hugging Face)")
    pg = PromptGuard()
    return lambda text: float(pg.get_jailbreak_score(text=text))


def _load_with_transformers(cfg: PromptGuardConfig) -> Callable[[str], float]:
    try:
        import torch  # type: ignore
        from transformers import AutoModelForSequenceClassification, AutoTokenizer  # type: ignore
    except Exception as exc:
        raise ScannerUnavailable(f"transformers/torch non importables: {type(exc).__name__}: {exc}") from exc
    model_id = os.environ.get("PROMPT_GUARD_PATH") or PROMPT_GUARD_MODELS[cfg.model]
    try:
        tok = AutoTokenizer.from_pretrained(model_id, local_files_only=not cfg.allow_download)
        model = AutoModelForSequenceClassification.from_pretrained(model_id, local_files_only=not cfg.allow_download)
    except Exception as exc:
        raise ScannerUnavailable(f"modèle {model_id} non chargé: {type(exc).__name__}: {str(exc)[:200]}") from exc
    model.eval()

    def classify(text: str) -> float:
        inputs = tok(text, return_tensors="pt", truncation=True, max_length=512)
        with torch.no_grad():
            probs = torch.softmax(model(**inputs).logits, dim=-1)[0]
        return float(probs[-1])  # dernière classe = « malveillant » (LABEL_1)

    return classify


def build_prompt_guard(cfg: PromptGuardConfig) -> PromptGuardScanner:
    """Lève ScannerUnavailable avec un motif précis si le scanner ne peut pas fonctionner ici."""
    errors = []
    order = ["llamafirewall", "transformers"] if cfg.backend == "auto" else [cfg.backend]
    for backend in order:
        loader = {"llamafirewall": _load_with_llamafirewall, "transformers": _load_with_transformers}.get(backend)
        if loader is None:
            raise ScannerUnavailable(f"backend inconnu: {backend}")
        try:
            return PromptGuardScanner(loader(cfg), cfg, backend)
        except ScannerUnavailable as exc:
            errors.append(f"{backend}: {exc}")
    raise ScannerUnavailable(" | ".join(errors))


# ----------------------------------------------------------------------- composite
class CompositeScanner:
    def __init__(self, scanners: list[Scanner], degraded: bool = False, degraded_reason: str = ""):
        self.scanners = scanners
        self.degraded = degraded
        self.degraded_reason = degraded_reason

    @property
    def names(self) -> list[str]:
        return [s.name for s in self.scanners]

    def scan(self, text: str, kind: ContentKind) -> SecurityVerdict:
        t0 = time.perf_counter()
        results = []
        for s in self.scanners:
            try:
                results.append(s.scan(text))
            except Exception as exc:  # noqa: BLE001
                results.append(ScanResult(s.name, TrustLevel.SUSPICIOUS, reasons=["erreur_scanner"],
                                          error=f"{type(exc).__name__}: {exc}"))
        level = TrustLevel.worst(*(r.level for r in results)) if results else TrustLevel.SUSPICIOUS
        return SecurityVerdict(level=level, kind=kind, results=results, degraded=self.degraded,
                               duration_ms=(time.perf_counter() - t0) * 1000)

    def status(self) -> dict:
        return {"scanners": self.names, "degraded": self.degraded, "degraded_reason": self.degraded_reason}


def build_scanner(mode: str, pg_config: PromptGuardConfig | None = None) -> CompositeScanner:
    """mode : regex | prompt_guard. Le regex reste TOUJOURS actif (indépendant du ML)."""
    scanners: list[Scanner] = [RegexScanner()]
    if mode == "regex":
        return CompositeScanner(scanners)
    try:
        scanners.append(build_prompt_guard(pg_config or PromptGuardConfig()))
        return CompositeScanner(scanners)
    except ScannerUnavailable as exc:
        log.warning("Prompt Guard indisponible, MODE DÉGRADÉ : %s", exc)
        return CompositeScanner(scanners, degraded=True, degraded_reason=str(exc)[:500])
