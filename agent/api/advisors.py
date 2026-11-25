"""Conseillers : authentification par code personnel et attribution des validations.

* `SAMA_ADVISOR_TOKENS` (agent/.env) : « Awa Diop:code1,Fatou Sarr:code2,Moussa Ndiaye:code3 ».
  Vide = comportement d'origine (pas d'identité, tout le monde peut valider).
* L'identité est déduite du code envoyé (en-tête Authorization), jamais d'un nom fourni par l'interface.
* Attribution d'une action en attente, à partir des traces (résultats réels des outils) :
  - visite (`creer_visite`) : le conseiller demandé dans les paramètres ;
  - déplacement / annulation : le conseiller dont l'agenda porte la visite ;
  - autre (email) : le conseiller qui suit déjà le client sur ce fil (dernière visite confirmée) ;
  - sinon : file commune, que n'importe quel conseiller identifié peut valider.
"""
from __future__ import annotations

import hmac
import unicodedata

VISIT_TOOLS = ("creer_visite", "deplacer_visite", "annuler_visite")


def norm(name: str | None) -> str:
    s = unicodedata.normalize("NFKD", name or "")
    return " ".join("".join(c for c in s if not unicodedata.combining(c)).lower().split())


def parse_tokens(raw: str) -> dict[str, str]:
    """{code: nom}. Entrées mal formées ignorées ; un code en double est refusé (ambiguïté)."""
    out: dict[str, str] = {}
    for part in (raw or "").split(","):
        name, sep, code = part.rpartition(":")
        name, code = name.strip(), code.strip()
        if not sep or not name or not code:
            continue
        if code in out:
            raise ValueError(f"SAMA_ADVISOR_TOKENS : le même code est utilisé par {out[code]} et {name}.")
        out[code] = name
    return out


def identify(tokens: dict[str, str], sent: str) -> str | None:
    """Nom du conseiller dont le code correspond (comparaison à temps constant), sinon None."""
    found = None
    for code, name in tokens.items():
        if hmac.compare_digest(sent.encode(), code.encode()):
            found = name
    return found


def match(name: str | None, advisors: list[str]) -> str | None:
    """Nom configuré correspondant à `name` (sans accents ni casse, nom approché comme les outils Google)."""
    n = norm(name)
    if not n:
        return None
    exact = [a for a in advisors if norm(a) == n]
    if exact:
        return exact[0]
    close = [a for a in advisors if n in norm(a) or norm(a) in n]
    return close[0] if len(close) == 1 else None


def _ok_visit_results(events: list[dict]):
    for e in events:
        res = e.get("result")
        if e.get("event") == "tool_result" and e.get("tool") in VISIT_TOOLS and isinstance(res, dict) and res.get("ok"):
            yield e, res


def visit_owners(threads: dict[str, list[dict]]) -> dict[str, str]:
    """{event_id de la visite: conseiller}, d'après les résultats confirmés par Google Calendar."""
    out: dict[str, str] = {}
    for evs in threads.values():
        for _, res in _ok_visit_results(evs):
            if res.get("event_id") and res.get("conseiller"):
                out[str(res["event_id"])] = str(res["conseiller"])
    return out


def thread_owner(events: list[dict]) -> str | None:
    """Conseiller qui suit le client sur ce fil : celui de la dernière visite confirmée."""
    last = None
    for _, res in _ok_visit_results(events):
        if res.get("conseiller"):
            last = str(res["conseiller"])
    return last


def assign(tool: str, args: dict, thread_events: list[dict], owners: dict[str, str], advisors: list[str]) -> str | None:
    """Conseiller responsable de l'action (nom configuré), ou None = file commune."""
    if tool == "creer_visite":
        return match(args.get("conseiller"), advisors)
    if tool in ("deplacer_visite", "annuler_visite"):
        owner = owners.get(str(args.get("event_id") or ""))
        if owner:
            return match(owner, advisors)
    return match(thread_owner(thread_events), advisors)


def decided_by(events: list[dict], index: int, call_id: str | None) -> str | None:
    """Conseiller qui a pris la décision `events[index]` (événement `approval_actor` tracé avant la reprise)."""
    for e in reversed(events[:index]):
        if e.get("event") == "approval_actor" and call_id in (e.get("call_ids") or []):
            return e.get("advisor")
    return None
