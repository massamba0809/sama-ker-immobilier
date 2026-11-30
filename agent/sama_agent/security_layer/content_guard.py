"""Garde des contenus non fiables, AVANT qu'ils n'atteignent le LLM.

* emails entrants : nettoyage (caractères invisibles), troncature, scan -> verdict ;
* résultats d'outils (MCP catalogue, Calendar, Gmail) : validation de structure, taille, scan champ
  par champ ; un champ MALICIOUS est remplacé par un marqueur (le modèle ne le voit jamais) ;
  les balises d'encadrement sont neutralisées dans chaque chaîne.
"""
from __future__ import annotations

import json
import time
from typing import Any

from ..security import invisible_count, neutralize, strip_invisible
from .classification import ContentKind, SecurityVerdict, TrustLevel
from .scanners import CompositeScanner

REDACTED = "[contenu retiré par la couche de sécurité : instructions suspectes]"

# Structure attendue de certains résultats (clé -> type). Un résultat non conforme est refusé :
# un serveur MCP compromis ne peut pas renvoyer n'importe quoi au modèle.
RESULT_SHAPES: dict[str, dict[str, type | tuple[type, ...]]] = {
    "rechercher_biens": {"biens": list},
    "detail_bien": {"bien": dict},
    "lister_creneaux_libres": {"creneaux": list},
}


class ContentGuard:
    def __init__(self, scanner: CompositeScanner, max_chars: int = 12000, max_result_chars: int = 30000,
                 max_depth: int = 6):
        self.scanner = scanner
        self.max_chars = max_chars
        self.max_result_chars = max_result_chars
        self.max_depth = max_depth

    # ----------------------------------------------------------------- emails
    def prepare_email_text(self, text: str) -> tuple[str, SecurityVerdict]:
        """Texte prêt pour le LLM (nettoyé, tronqué) + verdict calculé sur CE QUE LE LLM VERRA ET sur
        l'original (le texte caché est analysé avant d'être retiré)."""
        t0 = time.perf_counter()
        original = text or ""
        verdict = self.scanner.scan(original[: self.max_chars * 2], ContentKind.EMAIL)
        cleaned = strip_invisible(original)
        verdict.stripped_chars = invisible_count(original)
        if len(cleaned) > self.max_chars:
            cleaned = cleaned[: self.max_chars] + "\n[… contenu tronqué par la couche de sécurité]"
            verdict.truncated = True
        verdict.duration_ms = (time.perf_counter() - t0) * 1000
        return cleaned, verdict

    # ---------------------------------------------------------- tool results
    def inspect_tool_result(self, tool: str, result: dict) -> tuple[dict, SecurityVerdict, str | None]:
        """(résultat assaini, verdict, erreur). `erreur` non nulle = résultat refusé en bloc."""
        t0 = time.perf_counter()
        verdict = SecurityVerdict(level=TrustLevel.UNTRUSTED, kind=ContentKind.TOOL_RESULT,
                                  degraded=self.scanner.degraded)
        try:
            size = len(json.dumps(result, ensure_ascii=False, default=str))
        except (TypeError, ValueError):
            return {}, self._fail(verdict, t0), "résultat d'outil non sérialisable"
        if size > self.max_result_chars:
            return {}, self._fail(verdict, t0), f"résultat d'outil trop volumineux ({size} caractères)"
        shape = RESULT_SHAPES.get(tool)
        if shape and result.get("ok", True):
            for key, typ in shape.items():
                if key in result and not isinstance(result[key], typ):
                    return {}, self._fail(verdict, t0), f"structure inattendue: '{key}' n'est pas {typ}"

        # 1) un seul scan sur l'ensemble des textes (coût ML maîtrisé) ; 2) seulement si quelque chose
        #    est signalé, scan champ par champ pour ne retirer que les champs fautifs.
        strings: list[str] = []
        _collect(result, strings, 0, self.max_depth)
        overall = self.scanner.scan("\n".join(strings), ContentKind.TOOL_RESULT) if strings else None
        scan_fields = overall is not None and overall.level is not TrustLevel.UNTRUSTED
        if overall is not None:
            verdict.results.extend(overall.results)
            verdict.level = TrustLevel.worst(verdict.level, overall.level)
        redacted = 0

        def walk(value: Any, depth: int) -> Any:
            nonlocal redacted
            if depth > self.max_depth:
                redacted += 1
                return "[structure trop profonde]"
            if isinstance(value, dict):
                return {str(neutralize(str(k)))[:100]: walk(v, depth + 1) for k, v in value.items()}
            if isinstance(value, list):
                return [walk(v, depth + 1) for v in value]
            if isinstance(value, str):
                if scan_fields and len(value) >= 12:  # identifiants courts / dates : pas d'instruction
                    v = self.scanner.scan(value, ContentKind.TOOL_RESULT)
                    verdict.results.extend(v.results)
                    verdict.level = TrustLevel.worst(verdict.level, v.level)
                    if v.level is TrustLevel.MALICIOUS:
                        redacted += 1
                        return REDACTED
                return neutralize(value)
            return value

        clean = walk(result, 0)
        if overall is not None:
            # niveau final = celui des champs restants ; un champ MALICIOUS retiré laisse un contexte SUSPICIOUS
            verdict.results = overall.results + [r for r in verdict.results[len(overall.results):] if r.reasons or r.error]
            if redacted:
                verdict.level = TrustLevel.worst(TrustLevel.SUSPICIOUS, verdict.level)
        verdict.stripped_chars = redacted
        verdict.duration_ms = (time.perf_counter() - t0) * 1000
        return clean, verdict, None

    @staticmethod
    def _fail(verdict: SecurityVerdict, t0: float) -> SecurityVerdict:
        verdict.level = TrustLevel.SUSPICIOUS
        verdict.duration_ms = (time.perf_counter() - t0) * 1000
        return verdict


def _collect(value: Any, out: list[str], depth: int, max_depth: int) -> None:
    if depth > max_depth:
        return
    if isinstance(value, dict):
        for k, v in value.items():
            out.append(str(k))
            _collect(v, out, depth + 1, max_depth)
    elif isinstance(value, list):
        for v in value:
            _collect(v, out, depth + 1, max_depth)
    elif isinstance(value, str):
        out.append(value)
