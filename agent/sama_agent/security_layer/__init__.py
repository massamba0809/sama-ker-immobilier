"""Couche de sécurité de l'agent (voir SECURITY_ARCHITECTURE.md à la racine du dépôt).

    SecurityLayer.from_settings(settings)
        .content  : ContentGuard  (emails et résultats d'outils, avant le LLM)
        .tools    : ToolGuard     (arguments, fil, destinataires, identifiants, aperçu validé)
        .status() : scanners actifs, mode dégradé

S'ajoute aux garanties existantes de graph.py / policy.py (liste blanche, validation humaine liée
à l'empreinte, confirmation des écritures) sans les remplacer.
"""
from __future__ import annotations

import hashlib
from dataclasses import dataclass

from .classification import ContentKind, ScanResult, SecurityVerdict, TrustLevel
from .content_guard import REDACTED, ContentGuard
from .scanners import CompositeScanner, PromptGuardConfig, RegexScanner, build_scanner
from .tool_guard import LeakDetector, ToolCheck, ToolGuard, parse_address

__all__ = ["ContentGuard", "ContentKind", "CompositeScanner", "LeakDetector", "PromptGuardConfig", "REDACTED",
           "RegexScanner", "ScanResult", "SecurityLayer", "SecurityVerdict", "ToolCheck", "ToolGuard", "TrustLevel",
           "digest", "parse_address"]


def digest(text: str) -> str:
    """Empreinte courte d'un contenu, pour les traces (jamais le contenu lui-même)."""
    return hashlib.sha256((text or "").encode("utf-8", "ignore")).hexdigest()[:12]


@dataclass
class SecurityLayer:
    scanner: CompositeScanner
    content: ContentGuard
    tools: ToolGuard

    @classmethod
    def from_settings(cls, settings, scanner: CompositeScanner | None = None) -> "SecurityLayer":
        from ..prompts import SYSTEM_PROMPT, CORRECTIFS_PROMPT

        if scanner is None:
            scanner = build_scanner(settings.security_scanner, PromptGuardConfig(
                model=settings.prompt_guard_model, backend=settings.prompt_guard_backend,
                block_threshold=settings.prompt_guard_block_threshold,
                suspicious_threshold=settings.prompt_guard_suspicious_threshold,
                allow_download=settings.prompt_guard_allow_download))
        domains = tuple(d.strip() for d in settings.security_allowed_recipient_domains.split(",") if d.strip())
        block = scanner.degraded and settings.security_block_writes_when_degraded
        return cls(
            scanner=scanner,
            content=ContentGuard(scanner, max_chars=settings.security_max_email_chars,
                                 max_result_chars=settings.security_max_tool_result_chars),
            tools=ToolGuard(LeakDetector(SYSTEM_PROMPT + CORRECTIFS_PROMPT), domains, block_writes=block,
                            block_reason=scanner.degraded_reason),
        )

    def status(self) -> dict:
        return {**self.scanner.status(), "writes_blocked": self.tools.block_writes}
