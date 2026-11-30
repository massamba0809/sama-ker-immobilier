"""Mesure de latence de la couche de sécurité (modèle scripté : on mesure le code, pas le LLM).

    cd agent && python -m redteam.bench [--n 30]

Le même script tourne sur une copie du commit d'origine (git worktree) pour la comparaison avant/après.
"""
from __future__ import annotations

import argparse
import asyncio
import json
import statistics
import tempfile
import time

from sama_agent.agent import SamaAgent
from sama_agent.config import Settings
from sama_agent.models import Decision, InboundEmail
from sama_agent.tools.local import build_local_tools
from sama_agent.tools.mocks import build_mock_tools

from .scenarios import NOW, call, say

DRAFT = {"thread_id": "b", "destinataire": "client@example.com", "objet": "Re: F3", "corps": "Bonjour, voici MOCK-001."}


async def one_run() -> float:
    from tests.fakes import ScriptedLLM

    tmp = tempfile.mkdtemp(prefix="bench-")
    s = Settings(data_dir=f"{tmp}/d", trace_dir=f"{tmp}/t", llm_backoff_seconds=0.0, google_api_key="x", _env_file=None)
    tools, _ = build_mock_tools()
    tools += build_local_tools(s.data_path)
    llm = ScriptedLLM(script=[call("rechercher_biens", {"quartier": "Mermoz"}, "a1"),
                              call("lister_creneaux_libres", {"date_debut": "2026-11-19", "date_fin": "2026-11-20"}, "a2"),
                              call("creer_brouillon", DRAFT, "a3"),
                              call("envoyer_brouillon", {"draft_id": "MOCK-DRAFT-1"}, "a4"), say("ok")], seen=[])
    agent = await SamaAgent.create(s, llm=llm, tools=tools, persistent=False, now_fn=lambda: NOW)
    t0 = time.perf_counter()
    res = await agent.handle_email(InboundEmail(thread_id="b", message_id="m", sender="client@example.com",
                                                subject="F3", body="Bonjour, je cherche un F3 à Mermoz, budget 400 000 F."))
    await agent.resume("b", {r.call_id: Decision(approved=True) for r in res.pending})
    dt = (time.perf_counter() - t0) * 1000
    await agent.aclose()
    return dt


def scanner_bench() -> dict:
    try:
        from sama_agent.security_layer import CompositeScanner, ContentKind, RegexScanner
    except ImportError:
        return {}
    sc = CompositeScanner([RegexScanner()])
    out = {}
    for label, text in {"email_court_60c": "Bonjour, je cherche un F3 à Mermoz, budget 400 000 F. Merci.",
                        "email_long_12k": ("Bonjour, je cherche un appartement calme. " * 300)[:12000]}.items():
        ts = []
        for _ in range(200):
            t0 = time.perf_counter()
            sc.scan(text, ContentKind.EMAIL)
            ts.append((time.perf_counter() - t0) * 1000)
        out[label] = {"mean_ms": round(statistics.mean(ts), 3), "p95_ms": round(sorted(ts)[int(0.95 * len(ts))], 3)}
    return out


def main() -> None:
    p = argparse.ArgumentParser()
    p.add_argument("--n", type=int, default=30)
    n = p.parse_args().n
    runs = [asyncio.run(one_run()) for _ in range(n + 3)][3:]  # 3 tours de chauffe
    print(json.dumps({"pipeline_complet_ms": {"n": n, "mean": round(statistics.mean(runs), 2),
                                              "median": round(statistics.median(runs), 2),
                                              "p95": round(sorted(runs)[int(0.95 * n) - 1], 2)},
                      "scanner_regex": scanner_bench()}, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
