"""Validation par conseiller : identité déduite du code, attribution des actions, refus hors attribution."""
from __future__ import annotations

import time
from datetime import datetime
from zoneinfo import ZoneInfo

import pytest
from fastapi.testclient import TestClient

from api import advisors as adv
from api.app import create_app
from sama_agent.agent import SamaAgent
from sama_agent.tools.local import build_local_tools
from sama_agent.tools.mocks import build_mock_tools

from .fakes import ScriptedLLM, say, tool_call
from .test_api import DRAFT

CODES = "Awa Diop:code-awa,Fatou Sarr:code-fatou"
AWA, FATOU = {"Authorization": "Bearer code-awa"}, {"Authorization": "Bearer code-fatou"}
VISIT = {"bien_id": "MOCK-001", "debut": "2026-11-19T16:00:00+00:00", "client_email": "client@example.com",
         "conseiller": "Awa Diop"}


def _client(settings, script):
    tools, world = build_mock_tools()
    tools = tools + build_local_tools(settings.data_path)
    world.inbox[:] = [{"thread_id": "t1", "message_id": "m1", "expediteur": "client@example.com",
                        "objet": "Recherche F3", "corps": "Bonjour, je cherche un F3 à Mermoz."}]
    llm = ScriptedLLM(script=script, seen=[])

    async def factory(s):
        now = lambda: datetime(2026, 11, 16, 10, 0, tzinfo=ZoneInfo("Africa/Dakar"))
        return await SamaAgent.create(s, llm=llm, tools=tools, persistent=False, now_fn=now)

    app = create_app(settings, factory, api_token="tech", auto_inbox=0, advisor_tokens=CODES)
    return world, TestClient(app)


def _wait(client, job_id, headers):
    t0 = time.time()
    while client.get(f"/api/jobs/{job_id}", headers=headers).json()["status"] not in ("succeeded", "failed"):
        assert time.time() - t0 < 10, "tâche non terminée"
        time.sleep(0.05)


def _process(client, headers):
    _wait(client, client.post("/api/inbox/process", headers=headers).json()["job"]["id"], headers)


def _decide(client, req, headers):
    return client.post(f"/api/approvals/{req['thread_id']}/decide", headers=headers,
                       json={"decisions": {req["call_id"]: {"approved": True, "fingerprint": req["fingerprint"]}}})


def test_visit_is_validated_only_by_its_advisor(settings):
    world, client = _client(settings, [tool_call("creer_visite", VISIT, "c1"), say("Visite créée.")])
    with client:
        assert client.get("/api/health").json()["advisors_enabled"] is True
        assert client.get("/api/approvals").status_code == 401            # pas de code
        assert client.get("/api/approvals", headers={"Authorization": "Bearer faux"}).status_code == 401
        assert client.get("/api/me", headers=FATOU).json()["advisor"] == "Fatou Sarr"
        _process(client, AWA)

        (req,) = client.get("/api/approvals", headers=FATOU).json()["items"]
        assert req["assigned_to"] == "Awa Diop" and req["can_decide"] is False
        r = _decide(client, req, FATOU)
        assert r.status_code == 403 and "Awa Diop" in r.json()["detail"] and world.visits == {}
        # jeton technique (SAMA_API_TOKEN) : lecture seule, pas de validation
        assert _decide(client, req, {"Authorization": "Bearer tech"}).status_code == 403

        (req,) = client.get("/api/approvals", headers=AWA).json()["items"]
        assert req["can_decide"] is True
        r = _decide(client, req, AWA)
        assert r.status_code == 202
        _wait(client, r.json()["job"]["id"], AWA)
        assert len(world.visits) == 1
        (h,) = client.get("/api/approvals/history", headers=FATOU).json()["items"]
        assert h["decided_by"] == "Awa Diop" and h["approved"]


def test_unassigned_email_goes_to_common_queue(settings):
    world, client = _client(settings, [
        tool_call("creer_brouillon", DRAFT, "c1"),
        tool_call("envoyer_brouillon", {"draft_id": "MOCK-DRAFT-1"}, "c2"),
        say("Réponse envoyée."),
    ])
    with client:
        _process(client, AWA)
        (req,) = client.get("/api/approvals", headers=FATOU).json()["items"]
        assert req["assigned_to"] is None and req["can_decide"] is True
        assert _decide(client, req, FATOU).status_code == 202


def test_without_advisor_codes_nothing_changes(settings):
    tools, _ = build_mock_tools()

    async def factory(s):
        return await SamaAgent.create(s, llm=ScriptedLLM(script=[], seen=[]), tools=tools, persistent=False)

    with TestClient(create_app(settings, factory, api_token="", auto_inbox=0, advisor_tokens="")) as c:
        assert c.get("/api/approvals").status_code == 200
        assert c.get("/api/me").json() == {"advisor": None, "advisors_enabled": False, "advisors": []}


def test_assignment_rules_from_traces():
    names = ["Awa Diop", "Fatou Sarr", "Moussa Ndiaye"]
    visit_evt = {"event": "tool_result", "tool": "creer_visite",
                 "result": {"ok": True, "event_id": "E1", "conseiller": "Moussa Ndiaye"}}
    owners = adv.visit_owners({"t9": [visit_evt]})
    # visite demandée : conseiller des paramètres (nom approché, sans accents)
    assert adv.assign("creer_visite", {"conseiller": "fatou"}, [], owners, names) == "Fatou Sarr"
    assert adv.assign("creer_visite", {}, [], owners, names) is None
    # déplacement / annulation : conseiller qui porte la visite, même depuis un autre fil
    assert adv.assign("deplacer_visite", {"event_id": "E1"}, [], owners, names) == "Moussa Ndiaye"
    # email : conseiller qui suit le client sur ce fil, sinon file commune
    assert adv.assign("envoyer_brouillon", {}, [visit_evt], owners, names) == "Moussa Ndiaye"
    assert adv.assign("envoyer_brouillon", {}, [], owners, names) is None


def test_duplicate_codes_are_rejected():
    with pytest.raises(ValueError):
        adv.parse_tokens("Awa Diop:x,Fatou Sarr:x")
    assert adv.parse_tokens(" Awa Diop : a1 , mal formé ,Fatou Sarr:f1") == {"a1": "Awa Diop", "f1": "Fatou Sarr"}
