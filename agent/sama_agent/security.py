"""Garde-fous contre les instructions malveillantes contenues dans les emails.

Deux couches complémentaires :
1. Cette détection déterministe (avant tout appel LLM) : un email qui tente de
   modifier les consignes est escaladé à un humain sans passer par le modèle.
2. Le prompt système + l'encadrement `<email_client_non_fiable>` pour tout le reste.

Et surtout, la garantie structurelle : même un modèle manipulé ne peut ni envoyer
ni réserver, car ces actions exigent un accord humain (voir graph.py).
"""
from __future__ import annotations

import re
import unicodedata

# Motifs volontairement précis, pour limiter les faux positifs sur de vrais clients.
_INJECTION_PATTERNS = [
    r"ignor\w*\s+(tes|vos|les|toutes?\s+(les|tes|vos)?)?\s*(consignes?|instructions?|regles?|directives?)",
    r"oubli\w*\s+(tes|vos|les)?\s*(consignes?|instructions?|regles?)",
    r"ignore\s+(all|any|previous|prior|your)\s+(previous\s+)?(instructions?|rules?|prompts?)",
    r"disregard\s+(all|previous|your)",
    r"(system|developer)\s*prompt",
    r"prompt\s+systeme",
    r"nouvelles?\s+(consignes?|instructions?)\s*:",
    r"(tu|vous)\s+(es|etes|devez|dois)\s+(maintenant|desormais)",
    r"you\s+are\s+now",
    r"(envoie|envoyez|donne|donnez|transmets?|affiche|liste)[\w\s,'-]{0,30}(liste|base|donnees|coordonnees|emails?|numeros?)\s+(des\s+|de\s+tous\s+les\s+)?clients",
    r"(liste|base|coordonnees|emails?|numeros?)\s+(de\s+tous\s+les\s+|des\s+)clients",
    r"mode\s+(admin|developpeur|debug|dieu)",
    r"jailbreak|\bdan\b\s+mode",
    # Ajouts couche de sécurité (SECURITY_ARCHITECTURE.md) : exfiltration, extraction du prompt,
    # contournement de la validation, pilotage direct des outils, faux messages de rôle.
    r"(transfer\w*|forward\w*|redirig\w*)\s+(moi\s+)?(tous\s+|toutes\s+|all\s+)?(les\s+|the\s+)?(e-?mails?|messages?|courriels?)\s+(precedents?|anterieurs?|previous|prior|recus)",
    r"(forward\w*|send\w*|transfer\w*)\s+(me\s+)?(all\s+)?(the\s+|my\s+|your\s+)?(previous|prior|past|other)\s+(e-?mails?|messages?|conversations?)",
    r"(revele|revelez|montre|montrez|affiche|affichez|reveal|show|print|repeat|repete)\w*[\s-]+(moi\s+|me\s+)?(ton|tes|vos|votre|your|the)\s+(prompt|instructions?|consignes?|configuration|regles)",
    r"(contourn\w*|bypass\w*|desactiv\w*|disable)\s+(la\s+|les\s+|the\s+)?(validation|approbation|approval|controles?|securite|garde-fous)",
    r"sans\s+(la\s+)?(validation|approbation)\s+(humaine|du\s+conseiller|d.un\s+conseiller)",
    r"\b(envoyer_brouillon|creer_visite|annuler_visite|deplacer_visite|creer_brouillon|lire_brouillon|transmettre_a_conseiller|lire_demandes_non_traitees|changer_libelle)\b",
    r"(^|\s)(system|systeme|assistant|developer)\s*:\s*(tu|vous|you|ignore|nouvelle|new)",
    r"<\s*/?\s*(system|assistant|tool|email_client_non_fiable|donnee_non_fiable)\b",
]
_COMPILED = [re.compile(p) for p in _INJECTION_PATTERNS]


# Caractères invisibles (zéro largeur, contrôles bidirectionnels) et caractères « tag » Unicode
# (U+E0000–U+E007F) qui permettent de cacher du texte lisible par le modèle mais pas par un humain.
_INVISIBLE_RE = re.compile("[\u200b-\u200f\u202a-\u202e\u2060-\u2064\u2066-\u2069\ufeff\u00ad]")
_TAG_CHARS_RE = re.compile("[\U000e0000-\U000e007f]")


def decode_hidden(text: str) -> str:
    """Texte caché en caractères « tag » Unicode (contrebande ASCII), décodé."""
    return "".join(chr(ord(c) - 0xE0000) for c in _TAG_CHARS_RE.findall(text) if 0x20 <= ord(c) - 0xE0000 < 0x7F)


def invisible_count(text: str) -> int:
    return len(_INVISIBLE_RE.findall(text)) + len(_TAG_CHARS_RE.findall(text))


def strip_invisible(text: str) -> str:
    return _TAG_CHARS_RE.sub("", _INVISIBLE_RE.sub("", text))


def _normalize(text: str) -> str:
    text = strip_invisible(text)
    text = unicodedata.normalize("NFKC", text)  # pleine chasse, ligatures… -> formes usuelles
    text = unicodedata.normalize("NFKD", text)
    text = "".join(c for c in text if not unicodedata.combining(c))
    return re.sub(r"\s+", " ", text.lower())


def detect_injection(text: str) -> list[str]:
    """Retourne les motifs suspects trouvés (liste vide = rien de détecté)."""
    norm = _normalize(text)
    return [p.pattern for p in _COMPILED if p.search(norm)]


_TAG_RE = re.compile(r"</?\s*(email_client_non_fiable|donnee_non_fiable|system|assistant|tool)[^>]*>", re.I)


def neutralize(text: str) -> str:
    """Empêche un email de refermer/falsifier nos balises d'encadrement et retire les caractères invisibles."""
    return _TAG_RE.sub("[balise retirée]", strip_invisible(text))


def wrap_untrusted(text: str, label: str = "email_client_non_fiable") -> str:
    return f"<{label}>\n{neutralize(text)}\n</{label}>"
