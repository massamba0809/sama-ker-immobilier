"""Accès partagés des routes : runtime de l'agent, réglages, traces."""
from __future__ import annotations

from pathlib import Path

from fastapi import HTTPException, Request

from sama_agent.config import Settings

from .runtime import Runtime
from .traces import TraceCache, split_runs, summarize_run

_traces = TraceCache()


def runtime(request: Request) -> Runtime:
    rt = request.app.state.runtime
    if rt is None:
        raise HTTPException(503, f"Agent non démarré : {request.app.state.startup_error or 'initialisation en cours'}")
    return rt


def settings(request: Request) -> Settings:
    return request.app.state.settings


def trace_files(s: Settings) -> list[Path]:
    return sorted(s.trace_path.glob("*.jsonl"), key=lambda p: p.stat().st_mtime, reverse=True)


def thread_events(s: Settings, thread_id: str, rt: Runtime | None = None) -> list[dict]:
    path = rt.agent.tracer.path_for(thread_id) if rt else s.trace_path / f"{thread_id}.jsonl"
    return _traces.events(path)


def all_threads(s: Settings) -> dict[str, list[dict]]:
    out: dict[str, list[dict]] = {}
    for p in trace_files(s):
        evs = _traces.events(p)
        if evs:
            out[str(evs[0].get("thread_id") or p.stem)] = evs
    return out


def all_runs(s: Settings, busy: set[str]) -> list[dict]:
    runs: list[dict] = []
    for thread_id, evs in all_threads(s).items():
        parts = split_runs(evs)
        for i, run in enumerate(parts):
            runs.append(summarize_run(thread_id, i, run, active=thread_id in busy and i == len(parts) - 1))
    runs.sort(key=lambda r: r["ended_at"], reverse=True)
    return runs
