"""API de supervision : la validation depuis l'interface reprend le graphe LangGraph, sans contournement."""
from __future__ import annotations

import time
from datetime import datetime
from zoneinfo import ZoneInfo

import pytest
from fastapi.testclient import TestClient

from api.app import create_app
from api.traces import build_stages, split_runs
from sama_agent.agent import SamaAgent
from sama_agent.tools.local import build_local_tools
from sama_agent.tools.mocks import build_mock_tools

from .fakes import ScriptedLLM, say, tool_call

DRAFT = {"thread_id": "t1", "destinataire": "client@example.com", "objet": "Re: F3", "corps": "Bonjour, voici SK-013."}


@pytest.fixture
def world_and_client(settings):
    tools, world = build_mock_tools()
    tools = tools + build_local_tools(settings.data_path)
    world.inbox[:] = [{"thread_id": "t1", "message_id": "m1", "expediteur": "client@example.com",
                        "objet": "Recherche F3", "corps": "Bonjour, je cherche un F3 à Mermoz."}]
    llm = ScriptedLLM(script=[
        tool_call("rechercher_biens", {"quartier": "Mermoz"}, "c0"),
        tool_call("creer_brouillon", DRAFT, "c1"),
        tool_call("envoyer_brouillon", {"draft_id": "MOCK-DRAFT-1"}, "c2"),
        say("Réponse envoyée."),
    ], seen=[])

    async def factory(s):
        now = lambda: datetime(2026, 11, 16, 10, 0, tzinfo=ZoneInfo("Africa/Dakar"))
        return await SamaAgent.create(s, llm=llm, tools=tools, persistent=False, now_fn=now)

    with TestClient(create_app(settings, factory, api_token="", auto_inbox=0)) as client:
        yield world, client


def wait_job(client, job_id, timeout=10.0):
    t0 = time.time()
    while time.time() - t0 < timeout:
        j = client.get(f"/api/jobs/{job_id}").json()
        if j["status"] in ("succeeded", "failed"):
            return j
        time.sleep(0.05)
    raise AssertionError("tâche non terminée")


def test_inbox_then_approval_resumes_graph(world_and_client):
    world, client = world_and_client
    job = client.post("/api/inbox/process").json()["job"]
    j = wait_job(client, job["id"])
    assert j["status"] == "succeeded" and j["results"][0]["status"] == "pending_approval"
    assert world.sent == []  # rien n'est parti avant la décision

    items = client.get("/api/approvals").json()["items"]
    (req,) = items
    assert req["tool"] == "envoyer_brouillon" and req["preview"]["body"] == DRAFT["corps"]
    assert req["created_at"] is not None and req["subject"] == "Recherche F3"

    # empreinte différente de celle affichée : refusé, rien n'est exécuté
    bad = client.post("/api/approvals/t1/decide", json={"decisions": {req["call_id"]: {"approved": True, "fingerprint": "x"}}})
    assert bad.status_code == 409 and world.sent == []
    # décision manquante pour une action en attente : refusé
    assert client.post("/api/approvals/t1/decide", json={"decisions": {}}).status_code == 422 and world.sent == []

    ok = client.post("/api/approvals/t1/decide",
                     json={"decisions": {req["call_id"]: {"approved": True, "fingerprint": req["fingerprint"]}}})
    assert ok.status_code == 202
    j = wait_job(client, ok.json()["job"]["id"])
    assert j["status"] == "succeeded" and j["results"][0]["status"] == "done"
    assert len(world.sent) == 1 and j["results"][0]["effects"][0]["result"]["message_id"]
    assert client.get("/api/approvals").json()["count"] == 0

    (h,) = client.get("/api/approvals/history").json()["items"]
    assert h["approved"] and h["outcome"]["executed"] and h["outcome"]["result"]["message_id"]

    runs = client.get("/api/runs").json()["items"]
    assert runs[0]["thread_id"] == "t1" and runs[0]["status"] == "done"
    assert runs[0]["approvals_approved"] == 1 and "rechercher_biens" in runs[0]["mcp_tools_used"]
    detail = client.get("/api/runs/t1/0").json()
    stages = {s["key"]: s["status"] for s in detail["stages"]}
    assert stages == {"received": "completed", "analysis": "completed", "catalogue": "completed",
                      "calendar": "skipped", "response": "completed", "approval": "completed",
                      "execution": "completed", "done": "completed"}


def test_second_decision_on_same_request_is_stale(world_and_client):
    world, client = world_and_client
    wait_job(client, client.post("/api/inbox/process").json()["job"]["id"])
    req = client.get("/api/approvals").json()["items"][0]
    body = {"decisions": {req["call_id"]: {"approved": False, "reason": "", "fingerprint": req["fingerprint"]}}}
    wait_job(client, client.post("/api/approvals/t1/decide", json=body).json()["job"]["id"])
    assert world.sent == []
    assert client.post("/api/approvals/t1/decide", json=body).status_code == 409


def test_google_routes_report_unavailable_in_mock_mode(world_and_client):
    _, client = world_and_client
    r = client.get("/api/emails?folder=inbox")
    assert r.status_code == 503 and "mock" in r.json()["detail"].lower()


def test_catalogue_comes_from_tools(world_and_client):
    _, client = world_and_client
    r = client.get("/api/properties").json()
    assert r["source"] == "mock" and r["count"] == len(r["items"]) > 0


def test_token_is_enforced(settings):
    async def factory(s):
        tools, _ = build_mock_tools()
        return await SamaAgent.create(s, llm=ScriptedLLM(script=[], seen=[]), tools=tools, persistent=False)

    with TestClient(create_app(settings, factory, api_token="secret", auto_inbox=0)) as client:
        assert client.get("/api/health").status_code == 200
        assert client.get("/api/approvals").status_code == 401
        assert client.get("/api/approvals", headers={"Authorization": "Bearer secret"}).status_code == 200


def test_stages_waiting_while_pending():
    run = [{"ts": 1, "event": "email_received", "subject": "x"},
           {"ts": 2, "event": "llm_response", "tokens": {}},
           {"ts": 3, "event": "approval_requested", "call_id": "c"},
           {"ts": 3, "event": "run_result", "status": "pending_approval"}]
    st = {s["key"]: s["status"] for s in build_stages(split_runs(run)[0], active=False)}
    assert st["approval"] == "waiting" and st["execution"] == "pending" and st["done"] == "pending"


def test_auto_inbox_processes_without_click(settings):
    """Relevé automatique : un email « à traiter » est pris en charge sans appel à /inbox/process,
    et s'arrête à la validation (rien n'est envoyé)."""
    tools, world = build_mock_tools()
    tools = tools + build_local_tools(settings.data_path)
    world.inbox[:] = [{"thread_id": "t1", "message_id": "m1", "expediteur": "client@example.com",
                        "objet": "Recherche F3", "corps": "Bonjour, je cherche un F3 à Mermoz."}]
    llm = ScriptedLLM(script=[
        tool_call("rechercher_biens", {"quartier": "Mermoz"}, "c0"),
        tool_call("creer_brouillon", DRAFT, "c1"),
        tool_call("envoyer_brouillon", {"draft_id": "MOCK-DRAFT-1"}, "c2"),
        say("Réponse envoyée."),
    ], seen=[])

    async def factory(s):
        now = lambda: datetime(2026, 11, 16, 10, 0, tzinfo=ZoneInfo("Africa/Dakar"))
        return await SamaAgent.create(s, llm=llm, tools=tools, persistent=False, now_fn=now)

    with TestClient(create_app(settings, factory, api_token="", auto_inbox=0.05)) as client:
        assert client.get("/api/health").json()["auto_inbox_seconds"] == 0.05
        t0 = time.time()
        while not client.get("/api/approvals").json()["items"]:
            assert time.time() - t0 < 10, "le relevé automatique n'a pas traité l'email"
            time.sleep(0.05)
        jobs = client.get("/api/jobs").json()["items"]
        assert any(j["auto"] and j["results"] for j in jobs)
        assert world.sent == []
