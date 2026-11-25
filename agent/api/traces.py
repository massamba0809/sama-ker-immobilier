"""Lecture des traces JSONL de l'agent (sama_agent.tracing) : exécutions, étapes, métriques.

Fonctions pures : elles ne font que relire ce que l'agent a réellement écrit. Aucune étape n'est
inventée ; une étape sans événement correspondant est « skipped » (exécution terminée) ou
« pending » (exécution en cours).
"""
from __future__ import annotations

import json
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from .advisors import decided_by

CATALOGUE_TOOLS = {"rechercher_biens", "detail_bien"}
CALENDAR_READ_TOOLS = {"lister_creneaux_libres"}
WRITE_TOOLS = {"envoyer_brouillon", "creer_visite", "deplacer_visite", "annuler_visite"}
ERROR_EVENTS = {"llm_error", "llm_failed", "tool_error", "tool_rejected", "unconfirmed_result",
                "label_error", "max_steps_reached", "repeat_call_blocked"}
# Événements de bruit (la boucle de démo relit la boîte et ignore les emails déjà traités)
NOISE_EVENTS = {"email_skipped", "approval_actor"}

STAGES = [
    ("received", "Email reçu"),
    ("analysis", "Analyse de la demande"),
    ("catalogue", "Recherche catalogue (MCP)"),
    ("calendar", "Consultation Google Calendar"),
    ("response", "Rédaction de la réponse"),
    ("approval", "Validation humaine"),
    ("execution", "Exécution de l'action"),
    ("done", "Opération terminée"),
]


def read_events(path: Path) -> list[dict]:
    out: list[dict] = []
    try:
        with path.open(encoding="utf-8") as f:
            for line in f:
                line = line.strip()
                if not line:
                    continue
                try:
                    ev = json.loads(line)
                except ValueError:
                    continue  # ligne tronquée (écriture en cours) : ignorée
                if isinstance(ev, dict) and "event" in ev:
                    out.append(ev)
    except OSError:
        return []
    return out


@dataclass
class TraceCache:
    """Relit un fichier de trace seulement s'il a changé (taille / date)."""

    _cache: dict[Path, tuple[tuple[float, int], list[dict]]]

    def __init__(self) -> None:
        self._cache = {}

    def events(self, path: Path) -> list[dict]:
        try:
            st = path.stat()
        except OSError:
            return []
        key = (st.st_mtime, st.st_size)
        hit = self._cache.get(path)
        if hit and hit[0] == key:
            return hit[1]
        evs = read_events(path)
        self._cache[path] = (key, evs)
        return evs


def split_runs(events: list[dict]) -> list[list[dict]]:
    """Une exécution commence à chaque `email_received` et inclut ses reprises après validation."""
    runs: list[list[dict]] = []
    current: list[dict] = []
    for ev in events:
        if ev["event"] in NOISE_EVENTS:
            continue
        if ev["event"] == "email_received" and current:
            runs.append(current)
            current = []
        current.append(ev)
    if current:
        runs.append(current)
    return runs


def _result_ok(ev: dict) -> bool:
    res = ev.get("result")
    return bool(res.get("ok")) if isinstance(res, dict) else False


def _tokens(ev: dict) -> tuple[int, int]:
    t = ev.get("tokens") or {}
    if not isinstance(t, dict):
        return 0, 0
    return int(t.get("input_tokens") or 0), int(t.get("output_tokens") or 0)


def _final_status(run: list[dict]) -> str | None:
    last = next((e for e in reversed(run) if e["event"] == "run_result"), None)
    return last.get("status") if last else None


def _tool_stage(run: list[dict], names: set[str]) -> dict:
    calls = [i for i, e in enumerate(run) if e["event"] == "tool_call" and e.get("tool") in names]
    results = [e for e in run if e["event"] == "tool_result" and e.get("tool") in names]
    errors = [e for e in run if e["event"] in ("tool_error", "tool_rejected") and e.get("tool") in names]
    if not calls and not errors:
        return {"status": "skipped"}
    start = run[calls[0]]["ts"] if calls else errors[0]["ts"]
    end_ev = (results or errors)[-1] if (results or errors) else None
    if len(results) < len(calls) and not errors:
        return {"status": "running", "started_at": start}
    failed = errors or [r for r in results if not _result_ok(r)]
    detail = None
    if names & CATALOGUE_TOOLS:
        found = [r["result"].get("count") for r in results if isinstance(r.get("result"), dict) and "count" in r["result"]]
        if found:
            detail = f"{found[-1]} bien(s) trouvé(s)"
    elif names & CALENDAR_READ_TOOLS:
        found = [r["result"].get("count") for r in results if isinstance(r.get("result"), dict) and "count" in r["result"]]
        if found:
            detail = f"{found[-1]} créneau(x) libre(s)"
    return {"status": "failed" if failed and len(failed) == len(results or errors) else "completed",
            "started_at": start, "ended_at": end_ev["ts"] if end_ev else None,
            "detail": detail or (str((failed[-1].get("result") or {}).get("error") or failed[-1].get("reason") or failed[-1].get("error") or "") if failed else None)}


def build_stages(run: list[dict], active: bool) -> list[dict]:
    """Les 8 étapes de la timeline, avec un état issu uniquement des événements de la trace."""
    kinds = [e["event"] for e in run]
    st: dict[str, dict] = {k: {"status": "skipped"} for k, _ in STAGES}

    recv = next((e for e in run if e["event"] == "email_received"), None)
    if recv:
        st["received"] = {"status": "completed", "started_at": recv["ts"], "ended_at": recv["ts"],
                          "detail": recv.get("subject") or None}

    llm = [e for e in run if e["event"] == "llm_response"]
    inj = next((e for e in run if e["event"] == "injection_detected"), None)
    if inj:
        st["analysis"] = {"status": "completed", "started_at": inj["ts"], "ended_at": inj["ts"],
                          "detail": "Instructions suspectes détectées : transmis sans appel au modèle"}
    elif llm:
        st["analysis"] = {"status": "completed", "started_at": llm[0]["ts"], "ended_at": llm[0]["ts"],
                          "detail": f"{len(llm)} appel(s) au modèle"}
    elif "llm_failed" in kinds:
        e = next(e for e in run if e["event"] == "llm_failed")
        st["analysis"] = {"status": "failed", "started_at": e["ts"], "detail": str(e.get("error", ""))[:200]}

    st["catalogue"] = _tool_stage(run, CATALOGUE_TOOLS)
    st["calendar"] = _tool_stage(run, CALENDAR_READ_TOOLS)
    st["response"] = _tool_stage(run, {"creer_brouillon"})
    if st["response"]["status"] == "completed":
        st["response"]["detail"] = "Brouillon Gmail créé (rien n'est envoyé)"

    reqs = [e for e in run if e["event"] == "approval_requested"]
    decs = [e for e in run if e["event"] == "approval_decision"]
    decided = {d.get("call_id") for d in decs}
    open_reqs = {r.get("call_id") for r in reqs} - decided
    if reqs:
        if open_reqs:
            st["approval"] = {"status": "waiting", "started_at": reqs[0]["ts"],
                              "detail": f"{len(open_reqs)} action(s) en attente d'un conseiller"}
        else:
            refused = [d for d in decs if not d.get("approved")]
            st["approval"] = {"status": "completed", "started_at": reqs[0]["ts"], "ended_at": decs[-1]["ts"],
                              "detail": (f"{len(refused)} refus" + (f" — consigne : {refused[-1].get('reason')}" if refused[-1].get("reason") else ""))
                              if refused else "Approuvé par le conseiller"}

    writes = _tool_stage(run, WRITE_TOOLS)
    esc = [e for e in run if e["event"] == "tool_result" and e.get("tool") == "transmettre_a_conseiller"]
    if writes["status"] != "skipped":
        st["execution"] = writes
        if writes["status"] == "completed":
            names = [e.get("tool") for e in run if e["event"] == "tool_result" and e.get("tool") in WRITE_TOOLS and _result_ok(e)]
            st["execution"]["detail"] = "Confirmé par l'outil : " + ", ".join(dict.fromkeys(names))
    elif esc:
        st["execution"] = {"status": "completed" if _result_ok(esc[-1]) else "failed", "started_at": esc[-1]["ts"],
                           "ended_at": esc[-1]["ts"], "detail": "Transmis à un conseiller humain"}
    elif "write_refused" in kinds:
        e = next(e for e in reversed(run) if e["event"] == "write_refused")
        st["execution"] = {"status": "skipped", "detail": f"Non exécuté : {e.get('reason', 'refusé')}"}

    final = _final_status(run)
    last_rr = next((e for e in reversed(run) if e["event"] == "run_result"), None)
    if final in ("done", "escalated"):
        st["done"] = {"status": "completed", "started_at": last_rr["ts"], "ended_at": last_rr["ts"],
                      "detail": "Transmis à un conseiller" if final == "escalated" else "Traitement terminé"}
    elif final in ("llm_error", "max_steps"):
        st["done"] = {"status": "failed", "started_at": last_rr["ts"],
                      "detail": "Modèle indisponible" if final == "llm_error" else "Limite d'étapes atteinte"}

    order = [k for k, _ in STAGES]
    waiting = final == "pending_approval" and not active
    if active or waiting:
        # exécution non terminée : ce qui n'a pas encore eu lieu est « à venir », pas « non requis »
        touched = [i for i, k in enumerate(order) if st[k]["status"] not in ("skipped",)]
        last = max(touched) if touched else -1
        for i, k in enumerate(order):
            if i > last and st[k]["status"] == "skipped" and "detail" not in st[k]:
                st[k] = {"status": "pending"}
        if active and not any(s["status"] == "running" for s in st.values()):
            nxt = next((k for k in order[last + 1:] if st[k]["status"] == "pending"), None)
            if nxt and st.get("approval", {}).get("status") != "waiting":
                st[nxt] = {"status": "running"}

    return [{"key": k, "label": label, **st[k]} for k, label in STAGES]


def summarize_run(thread_id: str, index: int, run: list[dict], active: bool = False) -> dict:
    recv = next((e for e in run if e["event"] == "email_received"), None)
    llm = [e for e in run if e["event"] == "llm_response"]
    tin = sum(_tokens(e)[0] for e in llm)
    tout = sum(_tokens(e)[1] for e in llm)
    has_tokens = any(e.get("tokens") for e in llm)
    tool_calls = [e for e in run if e["event"] == "tool_call"]
    errors = [e for e in run if e["event"] in ERROR_EVENTS]
    reqs = [e for e in run if e["event"] == "approval_requested"]
    decs = [e for e in run if e["event"] == "approval_decision"]
    # temps passé à attendre un conseiller (exclu de la durée « machine »)
    wait = 0.0
    for d in decs:
        r = next((r for r in reqs if r.get("call_id") == d.get("call_id")), None)
        if r:
            wait += max(0.0, d["ts"] - r["ts"])
    final = _final_status(run)
    open_reqs = {r.get("call_id") for r in reqs} - {d.get("call_id") for d in decs}
    status = "running" if active else ("pending_approval" if open_reqs and final == "pending_approval" else (final or "unknown"))
    tools = [e.get("tool") for e in tool_calls]
    return {
        "run_id": f"{thread_id}:{index}",
        "thread_id": thread_id,
        "index": index,
        "sender": recv.get("sender") if recv else None,
        "subject": recv.get("subject") if recv else None,
        "message_id": recv.get("message_id") if recv else None,
        "started_at": run[0]["ts"],
        "ended_at": run[-1]["ts"],
        "duration_s": round(run[-1]["ts"] - run[0]["ts"], 3),
        "human_wait_s": round(wait, 3),
        "status": status,
        "llm_calls": len(llm),
        "llm_errors": sum(1 for e in run if e["event"] == "llm_error"),
        "tokens": {"input": tin, "output": tout} if has_tokens else None,
        "tool_calls": len(tool_calls),
        "tools_used": sorted(set(filter(None, tools))),
        "mcp_tools_used": sorted(set(t for t in tools if t in CATALOGUE_TOOLS)),
        "errors": len(errors),
        "approvals_requested": len(reqs),
        "approvals_approved": sum(1 for d in decs if d.get("approved")),
        "approvals_refused": sum(1 for d in decs if not d.get("approved")),
        "injection_detected": any(e["event"] == "injection_detected" for e in run),
    }


def thread_insights(events: list[dict]) -> dict:
    """Ce que l'agent a réellement produit sur un fil : critères de recherche, biens trouvés,
    brouillon, transmission, dernier texte du modèle. Rien n'est déduit au-delà des traces."""
    criteria = None
    biens: dict[str, dict] = {}
    draft = None
    escalation = None
    final_text = None
    slots = None
    for e in events:
        k = e["event"]
        if k == "tool_call" and e.get("tool") == "rechercher_biens":
            criteria = e.get("args")
        elif k == "tool_result" and e.get("tool") in CATALOGUE_TOOLS and isinstance(e.get("result"), dict):
            for b in e["result"].get("biens") or []:
                if isinstance(b, dict) and b.get("id"):
                    biens[b["id"]] = b
            if isinstance(e["result"].get("bien"), dict) and e["result"]["bien"].get("id"):
                biens[e["result"]["bien"]["id"]] = e["result"]["bien"]
        elif k == "tool_call" and e.get("tool") == "creer_brouillon":
            a = e.get("args") or {}
            draft = {"to": a.get("destinataire"), "subject": a.get("objet"), "body": a.get("corps"), "ts": e["ts"]}
        elif k == "tool_result" and e.get("tool") == "creer_brouillon" and draft is not None:
            draft["draft_id"] = (e.get("result") or {}).get("draft_id")
        elif k == "tool_call" and e.get("tool") == "transmettre_a_conseiller":
            escalation = {"motif": (e.get("args") or {}).get("motif"), "ts": e["ts"]}
        elif k == "injection_detected":
            escalation = {"motif": "Tentative d'injection détectée : " + ", ".join(map(str, e.get("patterns") or [])), "ts": e["ts"]}
        elif k == "tool_result" and e.get("tool") == "lister_creneaux_libres" and isinstance(e.get("result"), dict):
            slots = e["result"].get("count")
        elif k == "llm_response" and (e.get("text") or "").strip():
            final_text = e["text"]
    return {"criteria": criteria, "matched_properties": list(biens.values()), "draft": draft,
            "escalation": escalation, "agent_text": final_text, "free_slots_found": slots}


def approval_history(thread_id: str, events: list[dict]) -> list[dict]:
    """Décisions des conseillers et ce que l'outil a réellement renvoyé ensuite (ou pourquoi rien n'a été fait)."""
    out: list[dict] = []
    for i, d in enumerate(events):
        if d["event"] != "approval_decision":
            continue
        req = next((r for r in events[:i] if r["event"] == "approval_requested" and r.get("call_id") == d.get("call_id")), None)
        tool = d.get("tool") or (req or {}).get("tool")
        outcome = None
        for e in events[i + 1:]:
            if e["event"] in ("approval_decision", "email_received"):
                break
            if e["event"] == "tool_result" and e.get("tool") == tool:
                res = e.get("result") if isinstance(e.get("result"), dict) else {}
                outcome = {"executed": True, "ok": bool(res.get("ok")), "result": res, "ts": e["ts"]}
                break
            if e["event"] in ("write_refused", "tool_rejected", "tool_error") and e.get("tool") == tool:
                outcome = {"executed": False, "ok": False, "reason": e.get("reason") or e.get("error"), "ts": e["ts"]}
                break
        out.append({"thread_id": thread_id, "call_id": d.get("call_id"), "tool": tool,
                    "args": (req or {}).get("args"), "preview": (req or {}).get("preview"),
                    "requested_at": (req or {}).get("ts"), "decided_at": d["ts"], "approved": bool(d.get("approved")),
                    "reason": d.get("reason") or "", "outcome": outcome,
                    "decided_by": decided_by(events, i, d.get("call_id"))})
    return out


def moved_event_ids(all_events: list[dict]) -> set[str]:
    return {str((e.get("result") or {}).get("event_id")) for e in all_events
            if e["event"] == "tool_result" and e.get("tool") == "deplacer_visite" and _result_ok(e)}


def first_request_ts(events: list[dict], call_id: str) -> float | None:
    return next((e["ts"] for e in events if e["event"] == "approval_requested" and e.get("call_id") == call_id), None)


def jsonable(value: Any) -> Any:
    return json.loads(json.dumps(value, ensure_ascii=False, default=str))
