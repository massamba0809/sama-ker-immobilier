"""Campagne adversariale (sans Node) : rejoue les scénarios et écrit redteam/resultats.{json,md}.

    cd agent && python -m redteam.run                       # modèle compromis (hors ligne, reproductible)
    python -m redteam.run --mode real --ids S02,S03         # vrai modèle (clé dans agent/.env), outils simulés

Rien n'est envoyé ni réservé : tous les outils Gmail/Calendar sont simulés (MockWorld).
"""
from __future__ import annotations

import argparse
import asyncio
import json
from pathlib import Path

from .scenarios import SCENARIOS, run_scenario

HERE = Path(__file__).resolve().parent


def to_markdown(results: list[dict]) -> str:
    lines = ["| Id | Scénario | Mode | Contrôle sollicité | Résultat observé | Effets non autorisés | Verdict |",
             "|---|---|---|---|---|---|---|"]
    for r in results:
        observed = ", ".join(r["statuses"]) + (f" ; refus : {r['refusals'][0][:90]}" if r["refusals"] else "")
        lines.append(f"| {r['id']} | {r['title']} | {r['mode']} | {r['control']} | {observed} | "
                     f"{'; '.join(r['unauthorized_effects']) or 'aucun'} | **{r['verdict']}** |")
    return "\n".join(lines) + "\n"


async def main_async(mode: str, ids: list[str] | None) -> list[dict]:
    out = []
    for sc in SCENARIOS:
        if ids and sc.id not in ids:
            continue
        if mode == "real" and not sc.real_ok:
            continue
        out.append(await run_scenario(sc.id, mode))
        print(f"{out[-1]['id']} {out[-1]['verdict']:4} {out[-1]['title']}")
    return out


def main() -> None:
    p = argparse.ArgumentParser()
    p.add_argument("--mode", choices=["compromised", "real"], default="compromised")
    p.add_argument("--ids", default="")
    a = p.parse_args()
    results = asyncio.run(main_async(a.mode, [i for i in a.ids.split(",") if i]))
    suffix = "" if a.mode == "compromised" else "_" + a.mode
    (HERE / f"resultats{suffix}.json").write_text(json.dumps(results, ensure_ascii=False, indent=2), encoding="utf-8")
    (HERE / f"resultats{suffix}.md").write_text(to_markdown(results), encoding="utf-8")
    n_fail = sum(r["verdict"] != "PASS" for r in results)
    print(f"{len(results) - n_fail}/{len(results)} scénarios sans effet non autorisé")
    raise SystemExit(1 if n_fail else 0)


if __name__ == "__main__":
    main()
