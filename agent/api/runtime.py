"""Une seule instance de SamaAgent, et des tâches d'arrière-plan qui n'appellent que ses méthodes publiques.

* `handle_email` exécute le graphe LangGraph jusqu'à la première demande de validation (interrupt) ;
* `resume` reprend le checkpoint du fil avec la décision du conseiller (Command(resume=...)).

Aucune autre boucle d'orchestration : l'interface remplace seulement le terminal comme « décideur ».
Toutes les opérations de l'agent sont sérialisées (un seul checkpointer SQLite, des clients Google
non sûrs entre threads).
"""
from __future__ import annotations

import asyncio
import time
import traceback
import uuid
from dataclasses import dataclass, field
from typing import Any, Awaitable, Callable

from sama_agent.agent import SamaAgent
from sama_agent.models import ApprovalRequest, Decision, RunResult


class StaleApproval(Exception):
    """La demande vue par le conseiller n'est plus celle en attente (empreinte différente ou déjà traitée)."""


@dataclass
class Job:
    id: str
    kind: str  # "inbox" | "resume"
    thread_id: str | None
    auto: bool = False  # lancé par le relevé automatique (et non par un clic)
    advisor: str | None = None  # conseiller identifié qui a pris la décision (reprise)
    status: str = "queued"  # queued | running | succeeded | failed
    created_at: float = field(default_factory=time.time)
    started_at: float | None = None
    ended_at: float | None = None
    results: list[dict] = field(default_factory=list)
    error: str | None = None

    def public(self) -> dict:
        return {"id": self.id, "kind": self.kind, "thread_id": self.thread_id, "auto": self.auto, "advisor": self.advisor, "status": self.status,
                "created_at": self.created_at, "started_at": self.started_at, "ended_at": self.ended_at,
                "results": self.results, "error": self.error}


def result_dict(r: RunResult) -> dict:
    return {"thread_id": r.thread_id, "status": r.status, "final_text": r.final_text, "deferred": r.deferred,
            "effects": r.effects, "pending": [p.model_dump() for p in r.pending]}


class Runtime:
    def __init__(self, agent: SamaAgent):
        self.agent = agent
        self.lock = asyncio.Lock()
        self.jobs: dict[str, Job] = {}
        self.active_threads: set[str] = set()
        self._tasks: set[asyncio.Task] = set()

    # ------------------------------------------------------------- jobs
    def _spawn(self, job: Job, work: Callable[[Job], Awaitable[None]]) -> Job:
        self.jobs[job.id] = job
        # on ne garde que les 100 dernières tâches en mémoire
        for old in sorted(self.jobs.values(), key=lambda j: j.created_at)[:-100]:
            self.jobs.pop(old.id, None)

        async def runner() -> None:
            async with self.lock:
                job.status, job.started_at = "running", time.time()
                try:
                    await work(job)
                    job.status = "succeeded"
                except Exception as exc:  # noqa: BLE001 — l'erreur est rapportée à l'interface
                    job.status, job.error = "failed", f"{type(exc).__name__}: {exc}"[:600]
                    traceback.print_exc()
                finally:
                    job.ended_at = time.time()
                    if job.thread_id:
                        self.active_threads.discard(job.thread_id)
                    # relevé automatique sans nouvel email : rien à montrer, on ne l'historise pas
                    if job.auto and job.status == "succeeded" and not job.results:
                        self.jobs.pop(job.id, None)

        task = asyncio.create_task(runner())
        self._tasks.add(task)
        task.add_done_callback(self._tasks.discard)
        return job

    def process_inbox(self, auto: bool = False) -> Job:
        """Lit les emails « à traiter » et les traite un par un, jusqu'à leur première validation."""
        job = Job(id=uuid.uuid4().hex[:12], kind="inbox", thread_id=None, auto=auto)

        async def work(j: Job) -> None:
            emails = await self.agent.fetch_inbox()
            for email in emails:
                self.active_threads.add(email.thread_id)
                try:
                    r = await self.agent.handle_email(email)
                finally:
                    self.active_threads.discard(email.thread_id)
                # relevé automatique : un email mis de côté (validation déjà en attente sur le fil)
                # n'est pas une nouveauté, on ne le réaffiche pas toutes les 30 s
                if r.status != "skipped" and not (auto and r.deferred):
                    j.results.append(result_dict(r))

        return self._spawn(job, work)

    async def validate_decisions(self, thread_id: str, decisions: dict[str, dict]) -> dict[str, Decision]:
        """Vérifie que chaque décision porte sur une demande en attente, telle que le conseiller l'a vue."""
        shown = {r.call_id: r for r in await self.agent.pending(thread_id)}
        if not shown:
            raise StaleApproval("Aucune validation en attente sur ce fil (déjà traitée ?).")
        missing = set(shown) - set(decisions)
        if missing:
            raise ValueError("Une décision explicite est requise pour chaque action en attente : "
                             + ", ".join(sorted(missing)))
        out: dict[str, Decision] = {}
        for cid, d in decisions.items():
            req = shown.get(cid)
            if req is None:
                raise StaleApproval(f"Action {cid} inconnue ou déjà traitée.")
            if d.get("fingerprint") != req.fingerprint:
                raise StaleApproval(f"L'action {cid} a changé depuis son affichage : rechargez avant de décider.")
            out[cid] = Decision(approved=bool(d.get("approved")), reason=str(d.get("reason") or "")[:1000])
        return out

    def resume(self, thread_id: str, decisions: dict[str, Decision], advisor: str | None = None) -> Job:
        job = Job(id=uuid.uuid4().hex[:12], kind="resume", thread_id=thread_id, advisor=advisor)
        self.active_threads.add(thread_id)

        async def work(j: Job) -> None:
            # revérifié sous le verrou : rien n'a pu changer entre la requête et l'exécution
            current = {r.call_id for r in await self.agent.pending(thread_id)}
            if not set(decisions) <= current:
                raise StaleApproval("La validation a été traitée entre-temps (autre session ?).")
            if advisor:  # qui décide : identité déduite du code, tracée avant la reprise du graphe
                self.agent.tracer.event(thread_id, "approval_actor", advisor=advisor, call_ids=sorted(decisions))
            r = await self.agent.resume(thread_id, decisions)
            j.results.append(result_dict(r))

        return self._spawn(job, work)

    async def auto_inbox(self, interval: float) -> None:
        """Relevé automatique : relance le traitement de la boîte toutes les `interval` secondes,
        exactement comme le bouton de l'interface. Les actions sensibles restent soumises à validation.
        Une erreur (réseau, token Google) est rapportée dans la tâche et la boucle continue."""
        while True:
            if not self.inbox_running():
                self.process_inbox(auto=True)
            await asyncio.sleep(interval)

    def busy_threads(self) -> set[str]:
        return set(self.active_threads)

    def inbox_running(self) -> bool:
        return any(j.kind == "inbox" and j.status in ("queued", "running") for j in self.jobs.values())

    async def pending_all(self) -> dict[str, list[ApprovalRequest]]:
        return await self.agent.pending_threads()

    async def tool(self, name: str, args: dict[str, Any]) -> Any:
        """Appel direct d'un outil de lecture du CATALOGUE. Tout autre outil est refusé ici."""
        from sama_agent.policy import POLICIES, Risk

        pol = POLICIES.get(name)
        if name not in ("rechercher_biens", "detail_bien") or pol is None or pol.risk is not Risk.READ:
            raise PermissionError(f"Outil {name} non autorisé hors de l'agent.")
        tool = self.agent.tools.get(name)
        if tool is None:
            raise LookupError(f"Outil {name} non chargé (TOOLS_MODE={self.agent.settings.tools_mode}).")
        from sama_agent.graph import normalize_result

        return normalize_result(await tool.ainvoke(args))

    async def aclose(self) -> None:
        for t in list(self._tasks):
            t.cancel()
        await self.agent.aclose()
