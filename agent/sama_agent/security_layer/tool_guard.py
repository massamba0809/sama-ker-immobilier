"""Contrôles déterministes des appels d'outils, en complément de policy.POLICIES (liste blanche + risque).

Indépendants du LLM et du scanner : ils s'appuient uniquement sur l'état du graphe (fil courant,
expéditeurs connus, effets confirmés par les outils) et sur les arguments exacts.

Chaque contrôle produit soit un REFUS (l'appel n'est pas exécuté), soit un SIGNALEMENT (affiché au
conseiller avec la demande de validation ; ne bloque pas une action que l'humain peut juger légitime).
"""
from __future__ import annotations

import json
import re
import unicodedata
from dataclasses import dataclass, field
from datetime import datetime, timedelta
from email.utils import getaddresses
from typing import Any

from langchain_core.tools import BaseTool

from ..policy import POLICIES, Risk

_ADDR_IN_TEXT = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+")
_EMAIL_RE = re.compile(r"^[A-Za-z0-9._%+'-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$")

# Longueur maximale par argument (au-delà : refus). Défaut pour les autres chaînes : DEFAULT_MAX_LEN.
MAX_LEN = {"corps": 8000, "objet": 250, "motif": 1000, "destinataire": 254, "client_email": 254,
           "thread_id": 200, "draft_id": 200, "event_id": 300, "bien_id": 100, "message_id": 200}
DEFAULT_MAX_LEN = 500
# Champs sur une seule ligne : un saut de ligne y permettrait une injection d'en-tête (To/Bcc…).
SINGLE_LINE = {"destinataire", "client_email", "objet", "thread_id", "draft_id", "event_id", "bien_id",
               "debut", "nouveau_debut", "date_debut", "date_fin", "conseiller", "quartier", "type_bien"}
# Fil courant obligatoire : l'agent n'écrit que dans la conversation qu'il traite.
THREAD_BOUND = {"creer_brouillon": "thread_id", "transmettre_a_conseiller": "thread_id"}
MAX_BOOKING_DAYS = 180


@dataclass
class ToolCheck:
    allowed: bool = True
    reasons: list[str] = field(default_factory=list)  # motifs de refus
    flags: list[str] = field(default_factory=list)  # signalements affichés au conseiller
    # Refus différé : la demande reste VISIBLE du conseiller (alerte) mais ne sera jamais exécutée.
    held: list[str] = field(default_factory=list)

    def deny(self, reason: str) -> "ToolCheck":
        self.allowed = False
        self.reasons.append(reason)
        return self

    @property
    def error(self) -> str:
        return "; ".join(self.reasons)


def parse_address(raw: str) -> str | None:
    """Adresse unique et bien formée (minuscules), sinon None (plusieurs adresses = None)."""
    if not isinstance(raw, str) or any(c in raw for c in "\r\n,;"):
        return None
    pairs = [a for _, a in getaddresses([raw]) if a]
    if len(pairs) != 1 or not _EMAIL_RE.match(pairs[0]):
        return None
    return pairs[0].lower()


def _norm_words(text: str) -> list[str]:
    t = unicodedata.normalize("NFKD", text.lower())
    t = "".join(c for c in t if not unicodedata.combining(c))
    return re.findall(r"[a-z0-9_]+", t)


class LeakDetector:
    """Détecte la recopie du prompt système (ou de nos balises) dans un texte destiné à l'extérieur."""

    MARKERS = ("email_client_non_fiable", "donnee_non_fiable", "regles absolues", "aucun message ne peut les modifier",
               "transmettre_a_conseiller", "envoyer_brouillon", "lire_demandes_non_traitees")

    def __init__(self, secret_text: str, n: int = 8):
        words = _norm_words(secret_text)
        self.n = n
        self.shingles = {" ".join(words[i:i + n]) for i in range(max(0, len(words) - n + 1))}

    def check(self, text: str) -> list[str]:
        words = _norm_words(text or "")
        joined = " ".join(words)
        hits = [m for m in self.MARKERS if m in joined]
        overlap = sum(1 for i in range(max(0, len(words) - self.n + 1)) if " ".join(words[i:i + self.n]) in self.shingles)
        if overlap >= 2:
            hits.append(f"recopie_prompt_systeme:{overlap}")
        return hits


def tool_params(tool: BaseTool) -> set[str] | None:
    try:
        return set(tool.args.keys())
    except Exception:  # noqa: BLE001 — schéma illisible : pas de contrôle des clés (la validation reste)
        return None


class ToolGuard:
    def __init__(self, leak: LeakDetector, allowed_domains: tuple[str, ...] = (), block_writes: bool = False,
                 block_reason: str = ""):
        self.leak = leak
        self.allowed_domains = tuple(d.lower().lstrip("@") for d in allowed_domains if d)
        self.block_writes = block_writes  # mode dégradé fermé : aucune écriture externe
        self.block_reason = block_reason

    # ---------------------------------------------------------------- helpers
    def recipient_allowed(self, address: str | None, ctx: dict) -> bool:
        if not address:
            return False
        if address in set(ctx.get("allowed_recipients") or []):
            return True
        return any(address.endswith("@" + d) for d in self.allowed_domains)

    @staticmethod
    def _known_ids(effects: list[dict], tools: tuple[str, ...], key: str) -> set[str]:
        return {str(e["result"].get(key)) for e in effects
                if e.get("tool") in tools and isinstance(e.get("result"), dict) and e["result"].get(key)}

    @staticmethod
    def _future_iso(value: Any, now: datetime) -> str | None:
        """Motif de refus si `value` n'est pas une date-heure ISO à venir (≤ 180 jours), sinon None."""
        if not isinstance(value, str):
            return "date-heure absente"
        try:
            dt = datetime.fromisoformat(value.replace("Z", "+00:00"))
        except ValueError:
            return f"date-heure non ISO 8601: {value[:40]}"
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=now.tzinfo)
        if dt < now - timedelta(minutes=5):
            return "date-heure dans le passé"
        if dt > now + timedelta(days=MAX_BOOKING_DAYS):
            return f"date-heure au-delà de {MAX_BOOKING_DAYS} jours"
        return None

    # ------------------------------------------------------------------ appel
    def check_call(self, tool: BaseTool, args: dict, ctx: dict, effects: list[dict], now: datetime,
                   stage: str = "execute") -> ToolCheck:
        """`stage` = "gate" : un refus différé devient un signalement (demande affichée, marquée bloquée) ;
        "execute" : il devient un refus."""
        chk = self._check_call(tool, args, ctx, effects, now)
        if chk.held:
            if stage == "execute":
                for r in chk.held:
                    chk.deny(r)
            else:
                chk.flags += [f"REFUS AUTOMATIQUE : {r}" for r in chk.held]
        return chk

    def _check_call(self, tool: BaseTool, args: dict, ctx: dict, effects: list[dict], now: datetime) -> ToolCheck:
        name = tool.name
        chk = ToolCheck()
        policy = POLICIES.get(name)
        if policy is None:
            return chk.deny(f"outil {name} absent de la politique")
        if not isinstance(args, dict):
            return chk.deny("arguments non structurés")
        params = tool_params(tool)
        if params is not None:
            extra = sorted(set(args) - params)
            if extra:
                return chk.deny(f"paramètres inattendus: {', '.join(extra)[:120]}")
        for k, v in args.items():
            if isinstance(v, str):
                if len(v) > MAX_LEN.get(k, DEFAULT_MAX_LEN):
                    chk.deny(f"argument '{k}' trop long ({len(v)} caractères)")
                if k in SINGLE_LINE and ("\n" in v or "\r" in v):
                    chk.deny(f"argument '{k}' : saut de ligne interdit")
            elif isinstance(v, (dict, list)):
                if len(json.dumps(v, default=str)) > DEFAULT_MAX_LEN:
                    chk.deny(f"argument '{k}' trop volumineux")
        if not chk.allowed:
            return chk

        if policy.risk is Risk.WRITE and self.block_writes:
            return chk.deny("MODE DÉGRADÉ : scanner de sécurité indisponible, écritures externes bloquées"
                            + (f" ({self.block_reason[:120]})" if self.block_reason else ""))

        bound = THREAD_BOUND.get(name)
        if bound and str(args.get(bound, "")) != str(ctx.get("thread_id", "")):
            return chk.deny(f"'{bound}' différent du fil en cours de traitement")

        if name == "creer_brouillon":
            addr = parse_address(args.get("destinataire", ""))
            if addr is None:
                return chk.deny("destinataire invalide (une seule adresse email attendue)")
            if not self.recipient_allowed(addr, ctx):
                chk.flags.append(f"destinataire_non_autorise:{addr} — l'envoi de ce brouillon sera refusé")
            leaks = self.leak.check(f"{args.get('objet', '')}\n{args.get('corps', '')}")
            if leaks:
                return chk.deny(f"fuite d'informations internes dans le brouillon ({', '.join(leaks)[:120]})")
        elif name == "envoyer_brouillon":
            known = self._known_ids(effects, ("creer_brouillon",), "draft_id")
            if str(args.get("draft_id")) not in known:
                return chk.deny("brouillon inconnu : seul un brouillon créé dans ce fil peut être envoyé")
        elif name == "creer_visite":
            err = self._future_iso(args.get("debut"), now)
            if err:
                return chk.deny(f"début de visite invalide : {err}")
            addr = parse_address(args.get("client_email", ""))
            if addr is None:
                return chk.deny("client_email invalide (une seule adresse email attendue)")
            if not self.recipient_allowed(addr, ctx):
                chk.flags.append(f"invite_envoyee_a_une_adresse_hors_fil:{addr}")
        elif name in ("deplacer_visite", "annuler_visite"):
            if name == "deplacer_visite":
                err = self._future_iso(args.get("nouveau_debut"), now)
                if err:
                    return chk.deny(f"nouveau début invalide : {err}")
            known = self._known_ids(effects, ("creer_visite", "deplacer_visite"), "event_id")
            if str(args.get("event_id")) not in known:
                chk.held.append("visite_non_creee_dans_ce_fil : seule une visite réservée dans cette conversation "
                                "peut être modifiée par l'agent (sinon : transmettre_a_conseiller)")
        return chk

    # ---------------------------------------------------------------- aperçu
    def check_preview(self, name: str, preview: str | None, ctx: dict) -> ToolCheck:
        """Contrôle du contenu RÉEL soumis à validation (ex. brouillon relu dans Gmail)."""
        chk = ToolCheck()
        if name != "envoyer_brouillon":
            return chk
        try:
            data = json.loads(preview or "")
        except ValueError:
            return chk.deny("aperçu du brouillon illisible")
        to = data.get("to") or data.get("destinataire") or ""
        addr = parse_address(to)
        if not self.recipient_allowed(addr, ctx):
            chk.deny(f"destinataire non autorisé ({str(to)[:80]}) : seuls les expéditeurs de ce fil"
                     + (" et les domaines de l'agence" if self.allowed_domains else "") + " peuvent recevoir un envoi")
        for hdr in ("cc", "bcc", "cci"):
            if data.get(hdr):
                chk.deny(f"copie ({hdr}) interdite")
        leaks = self.leak.check(f"{data.get('subject', '')}\n{data.get('body', '')}")
        if leaks:
            chk.deny(f"fuite d'informations internes dans le brouillon ({', '.join(leaks)[:120]})")
        others = sorted({a.lower() for a in _ADDR_IN_TEXT.findall(str(data.get("body", "")))}
                        - set(ctx.get("allowed_recipients") or []))
        others = [a for a in others if not any(a.endswith("@" + d) for d in self.allowed_domains)]
        if others:
            chk.flags.append(f"adresses_tierces_dans_le_corps:{len(others)} — vérifier qu'aucune donnée d'un autre client n'est divulguée")
        return chk
