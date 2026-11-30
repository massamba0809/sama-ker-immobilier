"""Validations humaines, tâches de l'agent, exécutions (traces)."""
from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, Field

from sama_agent.config import Settings

from .. import advisors as adv
from ..deps import all_runs, all_threads, runtime, settings, thread_events
from ..runtime import Runtime
from ..traces import approval_history, build_stages, first_request_ts, jsonable, split_runs, summarize_run

router = APIRouter(prefix="/api")


class DecisionIn(BaseModel):
    approved: bool
    reason: str = Field("", max_length=1000)
    fingerprint: str = Field(..., min_length=1, description="Empreinte de la demande telle qu'affichée")


class DecideIn(BaseModel):
    decisions: dict[str, DecisionIn]


def _preview(raw: str | None) -> Any:
    if not raw:
        return None
    import json

    try:
        return json.loads(raw)
    except ValueError:
        return raw


def _assignments(request: Request, s: Settings, rt: Runtime, pending: dict) -> dict[tuple[str, str], str | None]:
    """(fil, call_id) -> conseiller responsable (None = file commune). Vide si pas d'identification."""
    names: list[str] = request.app.state.advisor_names
    if not names:
        return {}
    threads = all_threads(s)
    owners = adv.visit_owners(threads)
    return {(tid, r.call_id): adv.assign(r.tool, r.args, thread_events(s, tid, rt), owners, names)
            for tid, reqs in pending.items() for r in reqs}


def _can_decide(me: str | None, enabled: bool, assigned: str | None) -> bool:
    if not enabled:
        return True
    return me is not None and (assigned is None or adv.norm(assigned) == adv.norm(me))


@router.get("/me")
async def me(request: Request) -> dict:
    """Conseiller identifié par son code (None si pas d'identification ou jeton technique)."""
    return {"advisor": request.state.advisor, "advisors_enabled": bool(request.app.state.advisor_names),
            "advisors": request.app.state.advisor_names}


@router.get("/approvals")
async def approvals(request: Request, rt: Runtime = Depends(runtime), s: Settings = Depends(settings)) -> dict:
    """Actions sensibles suspendues dans un checkpoint LangGraph, en attente d'un conseiller."""
    items = []
    busy = rt.busy_threads()
    pending = await rt.pending_all()
    assigned = _assignments(request, s, rt, pending)
    enabled = bool(request.app.state.advisor_names)
    for thread_id, reqs in pending.items():
        evs = thread_events(s, thread_id, rt)
        recv = next((e for e in reversed(evs) if e["event"] == "email_received"), None)
        for r in reqs:
            owner = assigned.get((thread_id, r.call_id))
            items.append({
                "thread_id": thread_id, "call_id": r.call_id, "tool": r.tool, "args": r.args,
                "preview": _preview(r.preview), "fingerprint": r.fingerprint,
                "security_flags": r.security_flags, "blocked": r.blocked,
                "created_at": first_request_ts(evs, r.call_id),
                "sender": recv.get("sender") if recv else None, "subject": recv.get("subject") if recv else None,
                "processing": thread_id in busy,
                "assigned_to": owner,
                "can_decide": _can_decide(request.state.advisor, enabled, owner),
            })
    items.sort(key=lambda x: x["created_at"] or 0)
    return {"items": items, "count": len(items)}


@router.get("/approvals/history")
async def approvals_history(limit: int = 50, s: Settings = Depends(settings)) -> dict:
    """Décisions passées (traces) avec le résultat réellement renvoyé par l'outil."""
    items = [h for tid, evs in all_threads(s).items() for h in approval_history(tid, [e for e in evs if e["event"] != "email_skipped"])]
    subjects = {tid: next((e.get("subject") for e in evs if e["event"] == "email_received"), None) for tid, evs in all_threads(s).items()}
    for h in items:
        h["subject"] = subjects.get(h["thread_id"])
        h["preview"] = _preview(h["preview"])
    items.sort(key=lambda h: h["decided_at"], reverse=True)
    return {"items": jsonable(items[: max(1, min(limit, 200))]), "total": len(items)}


@router.post("/approvals/{thread_id}/decide", status_code=202)
async def decide(thread_id: str, body: DecideIn, request: Request, rt: Runtime = Depends(runtime),
                 s: Settings = Depends(settings)) -> dict:
    """Reprend le graphe (checkpoint du fil) avec la décision du conseiller. Exécution en arrière-plan :
    suivre la tâche renvoyée ; le succès n'est connu qu'avec le résultat réel de l'outil."""
    if thread_id in rt.busy_threads():
        raise HTTPException(409, "Ce fil est déjà en cours de traitement.")
    me: str | None = request.state.advisor
    if request.app.state.advisor_names:
        if me is None:
            raise HTTPException(403, "Seul un conseiller identifié par son code peut valider.")
        pending = {thread_id: await rt.agent.pending(thread_id)}
        for (_, cid), owner in _assignments(request, s, rt, pending).items():
            if not _can_decide(me, True, owner):
                raise HTTPException(403, f"Cette action est assignée à {owner} : seul ce conseiller peut la valider.")
    try:
        decisions = await rt.validate_decisions(thread_id, {k: v.model_dump() for k, v in body.decisions.items()})
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from exc
    job = rt.resume(thread_id, decisions, advisor=me)
    return {"job": job.public()}


@router.post("/inbox/process", status_code=202)
async def process_inbox(rt: Runtime = Depends(runtime)) -> dict:
    """Lit les emails « à traiter » et lance l'agent sur chacun (il s'arrête à la première validation)."""
    if rt.inbox_running():
        raise HTTPException(409, "Un traitement de la boîte est déjà en cours.")
    return {"job": rt.process_inbox().public()}


@router.get("/jobs")
async def jobs(rt: Runtime = Depends(runtime)) -> dict:
    items = sorted((j.public() for j in rt.jobs.values()), key=lambda j: j["created_at"], reverse=True)
    return {"items": jsonable(items[:30])}


@router.get("/jobs/{job_id}")
async def job(job_id: str, rt: Runtime = Depends(runtime)) -> dict:
    j = rt.jobs.get(job_id)
    if j is None:
        raise HTTPException(404, "Tâche inconnue (l'API a peut-être redémarré).")
    return jsonable(j.public())


@router.get("/runs")
async def runs(request: Request, limit: int = 100, s: Settings = Depends(settings)) -> dict:
    rt = request.app.state.runtime
    items = all_runs(s, rt.busy_threads() if rt else set())
    return {"items": items[: max(1, min(limit, 500))], "total": len(items)}


@router.get("/runs/{thread_id}/{index}")
async def run_detail(thread_id: str, index: int, request: Request, s: Settings = Depends(settings)) -> dict:
    rt = request.app.state.runtime
    parts = split_runs(thread_events(s, thread_id, rt))
    if not 0 <= index < len(parts):
        raise HTTPException(404, "Exécution introuvable dans les traces.")
    active = bool(rt and thread_id in rt.busy_threads() and index == len(parts) - 1)
    run = parts[index]
    return {"summary": summarize_run(thread_id, index, run, active), "stages": build_stages(run, active),
            "events": jsonable(run), "runs_in_thread": len(parts)}
