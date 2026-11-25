"""Santé, état des intégrations, statistiques du tableau de bord (issues des traces)."""
from __future__ import annotations

import time
from collections import Counter, defaultdict
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

from fastapi import APIRouter, Depends, Request

from sama_agent.config import Settings

from .. import google_read
from ..deps import all_runs, all_threads, settings
from ..traces import CATALOGUE_TOOLS, ERROR_EVENTS, WRITE_TOOLS

router = APIRouter(prefix="/api")
_integrations_cache: dict = {"ts": 0.0, "data": None}


@router.get("/health")
async def health(request: Request) -> dict:
    rt = request.app.state.runtime
    s: Settings = request.app.state.settings
    return {"ok": rt is not None, "startup_error": request.app.state.startup_error, "tools_mode": s.tools_mode,
            "auth_required": request.app.state.auth_required,
            "advisors_enabled": bool(getattr(request.app.state, "advisor_names", [])), "started_at": request.app.state.started_at,
            "busy": bool(rt and (rt.busy_threads() or rt.inbox_running())),
            "auto_inbox_seconds": getattr(request.app.state, "auto_inbox", 0),
            "server_time": time.time(), "timezone": s.timezone}


async def _check(fn) -> dict:
    t0 = time.perf_counter()
    try:
        detail = await fn()
        return {"status": "connected", "detail": detail, "latency_ms": round((time.perf_counter() - t0) * 1000)}
    except Exception as exc:  # noqa: BLE001
        return {"status": "error", "detail": str(exc)[:300], "latency_ms": None}


@router.get("/integrations")
async def integrations(request: Request, refresh: bool = False) -> dict:
    """État réel de chaque intégration (vérifié par un appel en lecture), mis en cache 20 s."""
    if not refresh and _integrations_cache["data"] and time.time() - _integrations_cache["ts"] < 20:
        return _integrations_cache["data"]
    s: Settings = request.app.state.settings
    rt = request.app.state.runtime
    out: dict = {"tools_mode": s.tools_mode, "checked_at": time.time()}

    key_ok = bool(s.google_api_key) if s.llm_provider == "gemini" else True
    out["llm"] = {"status": "configured" if key_ok else "error", "provider": s.llm_provider, "model": s.llm_model,
                  "detail": "Clé API présente côté serveur (jamais transmise à l'interface)" if key_ok
                  else "GOOGLE_API_KEY absente de agent/.env"}
    out["langgraph"] = {"status": "connected" if rt else "error",
                        "detail": "Checkpointer SQLite : agent/" + s.data_dir + "/state.db" if rt
                        else request.app.state.startup_error}

    if rt is None:
        out["catalogue"] = {"status": "error", "detail": "Agent non démarré"}
    elif s.tools_mode in ("mock", "hybrid"):
        out["catalogue"] = {"status": "simulated", "detail": f"Catalogue simulé (TOOLS_MODE={s.tools_mode})"}
    else:
        async def cat():
            res = await rt.tool("rechercher_biens", {"disponible": None, "limit": 1})
            if not res.get("ok"):
                raise RuntimeError(res.get("error"))
            return f"Serveur MCP ({s.mcp_transport}) : {res.get('count')} biens"
        out["catalogue"] = await _check(cat)

    if s.tools_mode == "mock":
        out["gmail"] = out["calendar"] = {"status": "simulated", "detail": "Mode mock : Google non connecté"}
    else:
        async def gm():
            counts = await google_read.folder_counts(s)
            missing = [k for k, v in counts.items() if v is None]
            return "Libellés de suivi présents" if not missing else f"Libellés absents : {', '.join(missing)}"
        async def cal():
            names = await google_read.advisors(s)
            return f"{len(names)} agenda(s) conseiller : {', '.join(names)}"
        out["gmail"] = await _check(gm)
        out["calendar"] = await _check(cal)
    _integrations_cache.update(ts=time.time(), data=out)
    return out


NOTABLE = {"email_received", "approval_requested", "approval_decision", "injection_detected", "llm_failed",
           "run_result", "tool_result", "write_refused", "max_steps_reached"}


def _notable(ev: dict) -> bool:
    k = ev["event"]
    if k == "tool_result":
        return ev.get("tool") in WRITE_TOOLS | {"transmettre_a_conseiller", "creer_brouillon"}
    if k == "run_result":
        return ev.get("status") in ("done", "escalated", "llm_error", "max_steps")
    return k in NOTABLE


@router.get("/dashboard")
async def dashboard(request: Request, days: int = 14, s: Settings = Depends(settings)) -> dict:
    rt = request.app.state.runtime
    threads = all_threads(s)
    events = [e for evs in threads.values() for e in evs if e["event"] != "email_skipped"]
    runs = all_runs(s, rt.busy_threads() if rt else set())
    pending = await rt.pending_all() if rt else {}

    tz = ZoneInfo(s.timezone)
    today = datetime.now(tz).date()
    days = max(1, min(days, 60))
    series: dict[str, Counter] = defaultdict(Counter)
    for e in events:
        d = datetime.fromtimestamp(e["ts"], tz).date()
        if (today - d).days >= days:
            continue
        k = e["event"]
        key = d.isoformat()
        if k == "email_received":
            series[key]["emails"] += 1
        elif k == "llm_response":
            series[key]["llm_calls"] += 1
        elif k == "tool_call":
            series[key]["tool_calls"] += 1
        elif k == "approval_decision":
            series[key]["approvals"] += 1
        if k in ERROR_EVENTS:
            series[key]["errors"] += 1
    activity = [{"date": (today - timedelta(days=i)).isoformat(),
                 **{m: series[(today - timedelta(days=i)).isoformat()][m] for m in
                    ("emails", "llm_calls", "tool_calls", "approvals", "errors")}}
                for i in reversed(range(days))]

    writes_ok = [e for e in events if e["event"] == "tool_result" and e.get("tool") in WRITE_TOOLS
                 and isinstance(e.get("result"), dict) and e["result"].get("ok")]
    status_counts = Counter(r["status"] for r in runs)
    recent = sorted((e for e in events if _notable(e)), key=lambda e: e["ts"], reverse=True)[:14]
    subjects = {tid: next((e.get("subject") for e in evs if e["event"] == "email_received"), None)
                for tid, evs in threads.items()}
    return {
        "emails_received": sum(1 for e in events if e["event"] == "email_received"),
        "runs_total": len(runs),
        "runs_by_status": dict(status_counts),
        "emails_sent": sum(1 for e in writes_ok if e.get("tool") == "envoyer_brouillon"),
        "visits_created": sum(1 for e in writes_ok if e.get("tool") == "creer_visite"),
        "visits_moved": sum(1 for e in writes_ok if e.get("tool") == "deplacer_visite"),
        "visits_cancelled": sum(1 for e in writes_ok if e.get("tool") == "annuler_visite"),
        "escalations": status_counts.get("escalated", 0),
        "pending_approvals": sum(len(v) for v in pending.values()),
        "llm_calls": sum(1 for e in events if e["event"] == "llm_response"),
        "mcp_calls": sum(1 for e in events if e["event"] == "tool_call" and e.get("tool") in CATALOGUE_TOOLS),
        "errors": sum(1 for e in events if e["event"] in ERROR_EVENTS),
        "activity": activity,
        "recent": [{**{k: v for k, v in e.items() if k in ("ts", "thread_id", "event", "tool", "status", "approved",
                                                             "reason", "sender", "subject", "call_id")},
                    "ok": (e.get("result") or {}).get("ok") if isinstance(e.get("result"), dict) else None,
                    "thread_subject": subjects.get(e.get("thread_id"))} for e in recent],
    }
