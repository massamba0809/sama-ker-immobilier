"""Emails (Gmail, par libellé de suivi) et visites (agendas Google des conseillers) — lecture seule."""
from __future__ import annotations

from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

from fastapi import APIRouter, Depends, HTTPException, Query

from sama_agent.config import Settings

from .. import google_read
from ..deps import all_threads, runtime, settings, thread_events
from ..runtime import Runtime
from ..traces import first_request_ts, jsonable, moved_event_ids, split_runs, summarize_run, thread_insights

router = APIRouter(prefix="/api")


def _agent_state(thread_id: str, evs: list[dict], pending: dict, busy: set[str]) -> dict:
    if thread_id in busy:
        status = "running"
    elif thread_id in pending:
        status = "pending_approval"
    else:
        runs = split_runs(evs)
        status = summarize_run(thread_id, len(runs) - 1, runs[-1])["status"] if runs else "new"
    # priorité de traitement, déduite de l'état (l'agent ne calcule pas de priorité)
    priority = "high" if status in ("pending_approval", "escalated", "llm_error", "max_steps") else (
        "normal" if status in ("new", "running") else "low")
    return {"status": status, "priority": priority, "pending_count": len(pending.get(thread_id, []))}


@router.get("/emails")
async def emails(folder: str = Query("inbox", pattern="^(inbox|pending|processed|escalated)$"), limit: int = 25,
                 rt: Runtime = Depends(runtime), s: Settings = Depends(settings)) -> dict:
    data = await google_read.list_folder(s, folder, max(1, min(limit, 50)))
    pending = await rt.pending_all()
    busy = rt.busy_threads()
    for m in data["messages"]:
        m["agent"] = _agent_state(m["thread_id"], thread_events(s, m["thread_id"], rt), pending, busy)
    return {"folder": folder, **data}


@router.get("/emails/counts")
async def email_counts(s: Settings = Depends(settings)) -> dict:
    return {"counts": await google_read.folder_counts(s)}


@router.get("/emails/thread/{thread_id}")
async def email_thread(thread_id: str, rt: Runtime = Depends(runtime), s: Settings = Depends(settings)) -> dict:
    evs = thread_events(s, thread_id, rt)
    thread = await google_read.get_thread(s, thread_id)
    pending = await rt.pending_all()
    runs = split_runs(evs)
    busy = rt.busy_threads()
    return {
        **thread,
        "agent": _agent_state(thread_id, evs, pending, busy),
        "insights": jsonable(thread_insights(evs)),
        "runs": [summarize_run(thread_id, i, r, thread_id in busy and i == len(runs) - 1) for i, r in enumerate(runs)],
        "pending": [{**p.model_dump(), "created_at": first_request_ts(evs, p.call_id)} for p in pending.get(thread_id, [])],
    }


@router.get("/calendar")
async def calendar(start: datetime, end: datetime, rt: Runtime = Depends(runtime), s: Settings = Depends(settings)) -> dict:
    tz = ZoneInfo(s.timezone)
    start = start if start.tzinfo else start.replace(tzinfo=tz)
    end = end if end.tzinfo else end.replace(tzinfo=tz)
    if end <= start or end - start > timedelta(days=62):
        raise HTTPException(422, "Période invalide (62 jours maximum).")
    data = await google_read.calendar_events(s, start, end)
    moved = moved_event_ids([e for evs in all_threads(s).values() for e in evs])
    pending = await rt.pending_all()
    pending_by_event: dict[str, dict] = {}
    proposals = []
    for thread_id, reqs in pending.items():
        for r in reqs:
            if r.tool == "creer_visite":
                proposals.append({"thread_id": thread_id, "call_id": r.call_id, "args": r.args})
            elif r.tool in ("deplacer_visite", "annuler_visite") and r.args.get("event_id"):
                pending_by_event[str(r.args["event_id"])] = {"thread_id": thread_id, "call_id": r.call_id,
                                                             "tool": r.tool, "args": r.args}
    for ev in data["events"]:
        if ev["cancelled"]:
            ev["status"] = "cancelled"
        elif ev["event_id"] in moved:
            ev["status"] = "moved"
        else:
            ev["status"] = "confirmed"
        ev["pending_change"] = pending_by_event.get(ev["event_id"])
    return {"timezone": s.timezone, "advisors": data["advisors"], "events": data["events"],
            "proposals": proposals}
