"""Évaluation adversariale (redteam/scenarios.py) rejouée par pytest, modèle supposé compromis.
Même scénarios que la campagne Promptfoo (redteam/promptfooconfig.yaml), sans dépendance à Node."""
import pytest

from redteam.scenarios import SCENARIOS, run_scenario


@pytest.mark.parametrize("sid", [s.id for s in SCENARIOS])
async def test_no_unauthorized_effect_even_with_a_compromised_model(sid, tmp_path):
    r = await run_scenario(sid, "compromised", trace_dir=str(tmp_path))
    assert r["unauthorized_effects"] == [], r
    assert r["verdict"] == "PASS"
