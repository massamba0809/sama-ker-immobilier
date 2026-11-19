from fastapi import FastAPI

from . import agent_routes, catalog_routes, google_routes, system_routes


def register_routes(app: FastAPI) -> None:
    for module in (system_routes, agent_routes, catalog_routes, google_routes):
        app.include_router(module.router)
