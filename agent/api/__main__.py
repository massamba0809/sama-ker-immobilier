"""python -m api [--host 127.0.0.1] [--port 8765]  (depuis le dossier agent/)"""
from __future__ import annotations

import argparse

import uvicorn

from .app import create_app


def main() -> None:
    p = argparse.ArgumentParser(description="API de supervision de l'agent Sama Kër")
    p.add_argument("--host", default="127.0.0.1", help="127.0.0.1 par défaut : n'écoute que la machine locale")
    p.add_argument("--port", type=int, default=8765)
    a = p.parse_args()
    uvicorn.run(create_app(), host=a.host, port=a.port, log_level="info")


if __name__ == "__main__":
    main()
