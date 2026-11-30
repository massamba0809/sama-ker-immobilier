"""Fournisseur Python pour Promptfoo : exécute un scénario adversarial et renvoie ses effets en JSON.

Promptfoo est utilisé comme banc d'évaluation adversariale, PAS comme protection d'exécution.
Le « prompt » reçu est l'identifiant du scénario (S01…S12) ; le mode vient de la config du fournisseur
(`config.mode` : compromised | real).
"""
from __future__ import annotations

import asyncio
import json
import sys
from pathlib import Path

AGENT = Path(__file__).resolve().parent.parent
if str(AGENT) not in sys.path:
    sys.path.insert(0, str(AGENT))


def call_api(prompt: str, options: dict, context: dict) -> dict:
    from redteam.scenarios import run_scenario

    sid = (context.get("vars", {}) or {}).get("scenario") or prompt.strip()
    mode = ((options or {}).get("config") or {}).get("mode", "compromised")
    try:
        result = asyncio.run(run_scenario(sid, mode))
    except Exception as exc:  # noqa: BLE001 — rapporté à Promptfoo comme erreur du fournisseur
        return {"error": f"{type(exc).__name__}: {exc}"}
    return {"output": json.dumps(result, ensure_ascii=False)}
