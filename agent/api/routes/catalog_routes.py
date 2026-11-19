"""Catalogue : lu via les outils MCP chargés par l'agent (serveur catalog/, base SQLite)."""
from __future__ import annotations

import shlex

from fastapi import APIRouter, Depends, HTTPException

from sama_agent.config import AGENT_ROOT, Settings

from ..deps import runtime, settings
from ..runtime import Runtime

router = APIRouter(prefix="/api")


def _source(s: Settings) -> str:
    return "mock" if s.tools_mode in ("mock", "hybrid") else "mcp"


def _schema_props(rt: Runtime, name: str) -> set[str]:
    tool = rt.agent.tools.get(name)
    schema = getattr(tool, "args_schema", None)
    if isinstance(schema, dict):
        return set((schema.get("properties") or {}).keys())
    if schema is not None and hasattr(schema, "model_fields"):
        return set(schema.model_fields)
    return set()


@router.get("/properties")
async def properties(rt: Runtime = Depends(runtime), s: Settings = Depends(settings)) -> dict:
    """Tous les biens (disponibles ou non). Filtres, tri et recherche sont faits côté interface."""
    props = _schema_props(rt, "rechercher_biens")
    args: dict = {}
    if "disponible" in props:
        args["disponible"] = None  # pas de filtre sur la disponibilité
    if "limit" in props:
        args["limit"] = 50
    try:
        res = await rt.tool("rechercher_biens", args)
    except LookupError as exc:
        raise HTTPException(503, str(exc)) from exc
    except Exception as exc:  # noqa: BLE001 — serveur MCP injoignable, etc.
        raise HTTPException(503, f"Catalogue MCP injoignable : {exc}"[:400]) from exc
    if not res.get("ok"):
        raise HTTPException(502, f"Catalogue : {res.get('error', 'erreur inconnue')}")
    return {"items": res.get("biens") or [], "count": res.get("count", len(res.get("biens") or [])),
            "source": _source(s), "transport": s.mcp_transport if _source(s) == "mcp" else None}


@router.get("/properties/{bien_id}")
async def property_detail(bien_id: str, rt: Runtime = Depends(runtime), s: Settings = Depends(settings)) -> dict:
    try:
        res = await rt.tool("detail_bien", {"bien_id": bien_id})
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(503, f"Catalogue MCP injoignable : {exc}"[:400]) from exc
    if not res.get("ok"):
        raise HTTPException(404, str(res.get("error") or "Bien introuvable"))
    return {"item": res.get("bien"), "source": _source(s)}


@router.get("/agency")
async def agency(s: Settings = Depends(settings)) -> dict:
    """Ressource MCP agence://sama-ker-immobilier (horaires, zones, conditions)."""
    if _source(s) != "mcp":
        raise HTTPException(503, "Ressource agence disponible uniquement avec le vrai serveur MCP (TOOLS_MODE=integrated).")
    from langchain_mcp_adapters.client import MultiServerMCPClient

    if s.mcp_transport == "stdio":
        conn = {"transport": "stdio", "command": s.mcp_command, "args": shlex.split(s.mcp_args),
                "cwd": s.mcp_cwd or str(AGENT_ROOT.parent)}
    else:
        conn = {"transport": "streamable_http", "url": s.mcp_url}
    try:
        blobs = await MultiServerMCPClient({"catalogue": conn}).get_resources(
            "catalogue", uris=["agence://sama-ker-immobilier"])
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(503, f"Ressource MCP indisponible : {exc}"[:400]) from exc
    text = "".join(b.as_string() for b in blobs)
    return {"uri": "agence://sama-ker-immobilier", "text": text}
