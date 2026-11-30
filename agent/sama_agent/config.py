"""Configuration centralisée. Toutes les valeurs viennent de l'environnement / .env."""
from __future__ import annotations

from pathlib import Path
from typing import Literal

from pydantic_settings import BaseSettings, SettingsConfigDict

AGENT_ROOT = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=AGENT_ROOT / ".env", extra="ignore")

    # Modèle
    llm_provider: Literal["gemini", "ollama"] = "gemini"
    llm_model: str = "gemini-2.5-flash"
    google_api_key: str = ""
    ollama_base_url: str = "http://localhost:11434"

    # Boucle
    max_steps: int = 8
    max_tool_calls_per_turn: int = 4
    llm_retries: int = 3
    repeat_call_limit: int = 3
    llm_backoff_seconds: float = 1.0
    # Quota dépassé (429) sans délai indiqué : attente avant de rappeler le modèle (fenêtre d'une minute)
    llm_rate_limit_wait_seconds: float = 20.0
    llm_timeout_seconds: float = 60.0

    # Outils
    tools_mode: Literal["mock", "hybrid", "integrated"] = "mock"
    mcp_transport: Literal["stdio", "streamable_http"] = "streamable_http"
    mcp_url: str = "http://localhost:8000/mcp"
    mcp_command: str = "python"
    mcp_args: str = ""
    # Dossier depuis lequel le serveur MCP stdio est lancé (défaut : racine du dépôt, où se trouve catalog/)
    mcp_cwd: str = ""
    google_tools_module: str = ""

    # Correctifs issus de l'analyse des échecs (evaluation/analyse_echecs.md). False = comportement
    # d'avant correction, utilisé uniquement par l'évaluation pour produire le tableau avant/après.
    correctifs: bool = True

    # API de supervision : relevé automatique des emails « à traiter » (secondes ; 0 = bouton seulement)
    auto_inbox_seconds: float = 30.0
    # Codes personnels des conseillers : « Awa Diop:code1,Fatou Sarr:code2 » (vide = pas d'identification)
    sama_advisor_tokens: str = ""

    # Couche de sécurité (SECURITY_ARCHITECTURE.md). Le scanner regex est toujours actif.
    # prompt_guard : ajoute Prompt Guard 2 (LlamaFirewall ou transformers) ; s'il ne se charge pas,
    # l'agent fonctionne en MODE DÉGRADÉ, signalé, et (par défaut) sans aucune écriture externe.
    security_scanner: Literal["regex", "prompt_guard"] = "regex"
    prompt_guard_model: Literal["86m", "22m"] = "86m"
    prompt_guard_backend: Literal["auto", "llamafirewall", "transformers"] = "auto"
    prompt_guard_block_threshold: float = 0.9
    prompt_guard_suspicious_threshold: float = 0.5
    prompt_guard_allow_download: bool = False
    security_block_writes_when_degraded: bool = True
    # Domaines autorisés comme destinataires en plus des expéditeurs du fil (ex. « samakeer.sn »)
    security_allowed_recipient_domains: str = ""
    security_max_email_chars: int = 12000
    security_max_tool_result_chars: int = 30000
    # Durée de validité d'une demande de validation (secondes) ; au-delà, l'accord est refusé
    security_approval_ttl_seconds: float = 72 * 3600

    # Divers
    data_dir: str = "data"
    trace_dir: str = "traces"
    timezone: str = "Africa/Dakar"

    def path(self, name: str) -> Path:
        p = Path(name)
        return p if p.is_absolute() else AGENT_ROOT / p

    @property
    def data_path(self) -> Path:
        d = self.path(self.data_dir)
        d.mkdir(parents=True, exist_ok=True)
        return d

    @property
    def trace_path(self) -> Path:
        d = self.path(self.trace_dir)
        d.mkdir(parents=True, exist_ok=True)
        return d
