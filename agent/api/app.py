"""API HTTP de supervision de l'agent (couche d'exposition uniquement).

    cd agent && python -m api            # http://127.0.0.1:8765  (interface : web/, npm run dev)

Principes :
* l'agent (LangGraph) n'est pas modifié : l'API appelle SamaAgent.handle_email / pending / resume ;
* aucune route n'écrit dans Gmail ou Calendar directement ; une écriture n'arrive que par la reprise
  du graphe après une décision explicite, liée à l'empreinte de la demande affichée ;
* tout ce qui est affiché vient des outils (MCP, Google) ou des traces JSONL ; si une source n'est
  pas connectée, la réponse le dit (HTTP 503 + message) au lieu d'inventer des données.
"""
from __future__ import annotations

import asyncio
import hmac
import os
import time
from contextlib import asynccontextmanager
from typing import Awaitable, Callable

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

from sama_agent.agent import SamaAgent
from sama_agent.config import Settings

from .google_read import GoogleUnavailable
from .routes import register_routes
from .runtime import Runtime, StaleApproval

AgentFactory = Callable[[Settings], Awaitable[SamaAgent]]


async def _default_factory(settings: Settings) -> SamaAgent:
    return await SamaAgent.create(settings)


def create_app(settings: Settings | None = None, agent_factory: AgentFactory | None = None,
               api_token: str | None = None, auto_inbox: float | None = None) -> FastAPI:
    settings = settings or Settings()
    # Relevé automatique de la boîte (secondes, 0 = désactivé) : AUTO_INBOX_SECONDS dans agent/.env
    auto_inbox = settings.auto_inbox_seconds if auto_inbox is None else auto_inbox
    factory = agent_factory or _default_factory
    token = api_token if api_token is not None else os.environ.get("SAMA_API_TOKEN", "")

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        app.state.settings = settings
        app.state.runtime = None
        app.state.startup_error = None
        app.state.started_at = time.time()
        app.state.auto_inbox = 0
        poller = None
        try:
            app.state.runtime = Runtime(await factory(settings))
        except Exception as exc:  # noqa: BLE001 — l'API démarre quand même et expose l'erreur
            app.state.startup_error = f"{type(exc).__name__}: {exc}"[:600]
        if app.state.runtime and auto_inbox > 0:
            app.state.auto_inbox = auto_inbox
            poller = asyncio.create_task(app.state.runtime.auto_inbox(auto_inbox))
        yield
        if poller:
            poller.cancel()
        if app.state.runtime:
            await app.state.runtime.aclose()

    app = FastAPI(title="Sama Kër — API de supervision", version="1.0", lifespan=lifespan,
                  docs_url="/api/docs", openapi_url="/api/openapi.json")

    @app.middleware("http")
    async def auth(request: Request, call_next):
        # Jeton facultatif (SAMA_API_TOKEN) : l'API écoute par défaut sur 127.0.0.1 seulement.
        if token and request.url.path.startswith("/api/") and request.url.path not in ("/api/health",):
            sent = request.headers.get("authorization", "").removeprefix("Bearer ").strip()
            if not hmac.compare_digest(sent.encode(), token.encode()):
                return JSONResponse({"detail": "Jeton d'accès manquant ou invalide (SAMA_API_TOKEN)."}, status_code=401)
        return await call_next(request)

    @app.exception_handler(GoogleUnavailable)
    async def google_down(_: Request, exc: GoogleUnavailable):
        return JSONResponse({"detail": str(exc), "source": "google"}, status_code=503)

    @app.exception_handler(StaleApproval)
    async def stale(_: Request, exc: StaleApproval):
        return JSONResponse({"detail": str(exc)}, status_code=409)

    register_routes(app)
    app.state.auth_required = bool(token)
    return app
