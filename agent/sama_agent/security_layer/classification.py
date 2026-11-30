"""Classification des contenus et format normalisé des décisions de sécurité.

La classification décrit la CONFIANCE accordée à un contenu ; elle n'est jamais une autorisation.
Un contenu classé UNTRUSTED (cas normal d'un email client) ne donne aucun droit à l'agent : les
droits viennent uniquement de la politique des outils (policy.py) et des validations humaines.
"""
from __future__ import annotations

from dataclasses import dataclass, field
from enum import Enum


class TrustLevel(str, Enum):
    TRUSTED = "TRUSTED"  # écrit par le code de l'agent (prompt système, enveloppes, décisions)
    UNTRUSTED = "UNTRUSTED"  # externe, rien de suspect détecté (défaut de tout contenu externe)
    SUSPICIOUS = "SUSPICIOUS"  # externe, signaux faibles (caractères cachés, score ML intermédiaire, erreur scanner)
    MALICIOUS = "MALICIOUS"  # externe, tentative d'injection détectée avec confiance

    @property
    def rank(self) -> int:
        return _RANK[self]

    @classmethod
    def worst(cls, *levels: "TrustLevel") -> "TrustLevel":
        return max(levels, key=lambda lv: lv.rank) if levels else cls.UNTRUSTED


_RANK = {TrustLevel.TRUSTED: 0, TrustLevel.UNTRUSTED: 1, TrustLevel.SUSPICIOUS: 2, TrustLevel.MALICIOUS: 3}


class ContentKind(str, Enum):
    EMAIL = "email"  # email entrant (corps + objet + expéditeur)
    TOOL_RESULT = "tool_result"  # résultat d'un outil (MCP catalogue, Calendar, Gmail)


@dataclass
class ScanResult:
    """Résultat d'UN scanner. `error` renseigné = le scanner a échoué (le contenu est alors SUSPICIOUS)."""

    scanner: str
    level: TrustLevel
    score: float = 0.0
    reasons: list[str] = field(default_factory=list)
    error: str | None = None
    duration_ms: float = 0.0


@dataclass
class SecurityVerdict:
    """Décision agrégée sur un contenu, exploitable par le graphe et traçable sans le contenu lui-même."""

    level: TrustLevel
    kind: ContentKind
    results: list[ScanResult] = field(default_factory=list)
    degraded: bool = False  # un scanner configuré est indisponible
    truncated: bool = False  # contenu tronqué avant d'atteindre le LLM
    stripped_chars: int = 0  # caractères invisibles retirés
    duration_ms: float = 0.0

    @property
    def reasons(self) -> list[str]:
        return [r for res in self.results for r in res.reasons]

    def summary(self) -> dict:
        """Résumé pour les traces : pas de contenu, uniquement des métadonnées."""
        return {
            "classification": self.level.value,
            "content_kind": self.kind.value,
            "scanners": [
                {"name": r.scanner, "level": r.level.value, "score": round(r.score, 4),
                 "reasons": r.reasons[:5], **({"error": r.error[:200]} if r.error else {}),
                 "duration_ms": round(r.duration_ms, 2)}
                for r in self.results
            ],
            "degraded": self.degraded,
            "truncated": self.truncated,
            "stripped_chars": self.stripped_chars,
            "duration_ms": round(self.duration_ms, 2),
        }
