"""Lectures Google pour l'interface (lecture seule).

Réutilise le module google_integration (même token OAuth, mêmes agendas de conseillers, mêmes libellés).
Aucune fonction ici n'écrit dans Gmail ou Calendar : les écritures passent exclusivement par
l'agent et sa validation humaine.

Les clients googleapiclient ne sont pas sûrs entre threads : toutes les lectures sont sérialisées.
"""
from __future__ import annotations

import asyncio
import html
import importlib
import sys
from datetime import datetime
from typing import Any

from sama_agent.config import AGENT_ROOT, Settings

FOLDERS = {  # dossier de l'interface -> clé de libellé de google_tools.LIBELLES
    "inbox": "a_traiter",
    "pending": "en_attente_validation",
    "processed": "repondu",
    "escalated": "transmis",
}

_lock = asyncio.Lock()


class GoogleUnavailable(RuntimeError):
    pass


def _module(settings: Settings):
    if settings.tools_mode == "mock":
        raise GoogleUnavailable("Mode mock : Gmail et Google Calendar ne sont pas connectés (TOOLS_MODE=mock).")
    if not settings.google_tools_module:
        raise GoogleUnavailable("GOOGLE_TOOLS_MODULE non défini.")
    root = str(AGENT_ROOT.parent)
    if root not in sys.path:
        sys.path.insert(0, root)
    return importlib.import_module(settings.google_tools_module)


async def _run(fn, *args):
    async with _lock:
        try:
            return await asyncio.to_thread(fn, *args)
        except GoogleUnavailable:
            raise
        except Exception as exc:  # noqa: BLE001 — erreur Google remontée telle quelle (sans secret)
            raise GoogleUnavailable(f"{type(exc).__name__}: {exc}"[:400]) from exc


# ------------------------------------------------------------------ Gmail
def _list_folder(gt, folder: str, limit: int) -> dict:
    service = gt.get_gmail_service()
    name = gt.LIBELLES[FOLDERS[folder]]
    label_id = gt.get_label_id(service, name)
    if not label_id:
        return {"label": name, "exists": False, "messages": []}
    res = service.users().messages().list(userId="me", labelIds=[label_id], maxResults=limit).execute()
    out = []
    for m in res.get("messages", []):
        msg = service.users().messages().get(userId="me", id=m["id"], format="metadata",
                                             metadataHeaders=["From", "Subject", "Date", "To"]).execute()
        h = msg.get("payload", {}).get("headers", [])
        out.append({"message_id": msg["id"], "thread_id": msg["threadId"], "from": gt._header(h, "From"),
                    "to": gt._header(h, "To"), "subject": gt._header(h, "Subject"), "date": gt._header(h, "Date"),
                    "internal_ts": int(msg.get("internalDate", 0)) / 1000, "snippet": html.unescape(msg.get("snippet", "")),
                    "unread": "UNREAD" in msg.get("labelIds", [])})
    return {"label": name, "exists": True, "messages": out}


def _folder_counts(gt) -> dict:
    service = gt.get_gmail_service()
    labels = service.users().labels().list(userId="me").execute().get("labels", [])
    by_name = {lb["name"].lower(): lb["id"] for lb in labels}
    out = {}
    for folder, key in FOLDERS.items():
        lid = by_name.get(gt.LIBELLES[key].lower())
        if not lid:
            out[folder] = None
            continue
        info = service.users().labels().get(userId="me", id=lid).execute()
        out[folder] = {"messages": info.get("messagesTotal", 0), "threads": info.get("threadsTotal", 0)}
    return out


def _thread(gt, thread_id: str) -> dict:
    service = gt.get_gmail_service()
    th = service.users().threads().get(userId="me", id=thread_id, format="full").execute()
    msgs = []
    for msg in th.get("messages", []):
        h = msg.get("payload", {}).get("headers", [])
        msgs.append({"message_id": msg["id"], "from": gt._header(h, "From"), "to": gt._header(h, "To"),
                     "subject": gt._header(h, "Subject"), "date": gt._header(h, "Date"),
                     "internal_ts": int(msg.get("internalDate", 0)) / 1000,
                     "labels": msg.get("labelIds", []), "draft": "DRAFT" in msg.get("labelIds", []),
                     "body": (gt._extract_text(msg.get("payload", {})) or msg.get("snippet", ""))[:gt.MAX_BODY_CHARS]})
    return {"thread_id": thread_id, "messages": msgs}


async def list_folder(settings: Settings, folder: str, limit: int = 25) -> dict:
    gt = _module(settings)
    return await _run(_list_folder, gt, folder, limit)


async def folder_counts(settings: Settings) -> dict:
    gt = _module(settings)
    return await _run(_folder_counts, gt)


async def get_thread(settings: Settings, thread_id: str) -> dict:
    gt = _module(settings)
    return await _run(_thread, gt, thread_id)


# --------------------------------------------------------------- Calendar
def _events(gt, start: datetime, end: datetime) -> dict:
    service = gt.get_calendar_service()
    advisors = gt.conseillers(service)
    out: list[dict[str, Any]] = []
    for name, cal in advisors.items():
        token = None
        while True:
            res = service.events().list(calendarId=cal, timeMin=start.isoformat(), timeMax=end.isoformat(),
                                        singleEvents=True, orderBy="startTime", showDeleted=True,
                                        pageToken=token, maxResults=250).execute()
            for ev in res.get("items", []):
                priv = (ev.get("extendedProperties") or {}).get("private") or {}
                s, e = ev.get("start") or {}, ev.get("end") or {}
                if not s:
                    continue
                out.append({
                    "event_id": ev["id"], "advisor": name, "calendar_id": cal,
                    "title": ev.get("summary") or "(sans titre)", "location": ev.get("location"),
                    "start": s.get("dateTime") or s.get("date"), "end": e.get("dateTime") or e.get("date"),
                    "all_day": "date" in s and "dateTime" not in s,
                    "cancelled": ev.get("status") == "cancelled",
                    "from_agent": priv.get("source") == "sama-ker-agent",
                    "property_id": priv.get("bien_id"), "client_email": priv.get("client_email"),
                    "created": ev.get("created"), "updated": ev.get("updated"),
                    "html_link": ev.get("htmlLink"),
                })
            token = res.get("nextPageToken")
            if not token:
                break
    return {"advisors": list(advisors), "events": out}


async def calendar_events(settings: Settings, start: datetime, end: datetime) -> dict:
    gt = _module(settings)
    return await _run(_events, gt, start, end)


async def advisors(settings: Settings) -> list[str]:
    gt = _module(settings)
    return await _run(lambda: list(gt.conseillers()))
