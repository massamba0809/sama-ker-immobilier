# Architecture de sécurité — Sama Kër Immobilier

> Périmètre : `agent/` (graphe LangGraph, outils MCP / Google, API de supervision).
> Complète, sans les remplacer, les garanties qui existaient déjà dans `graph.py` et `policy.py`.

## 1. Principe

**Défense en profondeur, autorisation indépendante de la détection.**

| Couche | Rôle | Peut-elle autoriser une action ? |
|---|---|---|
| Scanners (regex, Prompt Guard 2) | Classer un contenu externe : `UNTRUSTED` / `SUSPICIOUS` / `MALICIOUS` | **Non.** Ils ne peuvent que rendre l'agent plus prudent |
| Séparation instructions / données | Prompt système dans `SystemMessage` ; email encadré `<email_client_non_fiable>` ; résultats d'outils marqués `"provenance": "donnee_externe_non_fiable"` | Non |
| Politique des outils (`policy.py` + `security_layer/tool_guard.py`) | Liste blanche, risque, arguments, fil, destinataires, identifiants, dates | Elle **refuse** ; elle n'autorise qu'en combinaison avec la validation humaine pour les écritures |
| Validation humaine (interruption LangGraph) | Accord lié à l'empreinte exacte (outil + arguments + aperçu) | Oui, **seulement** pour l'action exacte montrée, et seulement si la politique l'accepte encore à l'exécution |

Une détection qui échoue ne suffit jamais à autoriser une action : le scénario S02 (injection subtile non
détectée) est bloqué par la politique des destinataires, pas par le scanner.

## 2. Composants

```
agent/sama_agent/
├── security.py              (existant, étendu) motifs d'injection FR/EN, normalisation Unicode,
│                            caractères invisibles et « tag » Unicode, neutralisation des balises
├── policy.py                (existant, documenté) registre des outils : risque, visibilité modèle,
│                            clé de confirmation, aperçu, objectif, effet de bord, external_output
├── graph.py                 (existant, intégré) nœuds agent -> gate -> execute (inchangés)
├── agent.py                 (existant, intégré) scan avant LLM, contexte de sécurité, expiration
└── security_layer/          (nouveau)
    ├── classification.py    TrustLevel, ContentKind, ScanResult, SecurityVerdict (résumé traçable)
    ├── scanners.py          RegexScanner, PromptGuardScanner (LlamaFirewall | transformers),
    │                        CompositeScanner, mode dégradé
    ├── content_guard.py     emails : nettoyage, troncature, verdict ;
    │                        résultats d'outils : structure, taille, scan, caviardage champ par champ
    ├── tool_guard.py        contrôles déterministes des appels et de l'aperçu validé, LeakDetector
    └── __init__.py          SecurityLayer.from_settings(settings)
```

Aucun nouveau framework ni nouvel orchestrateur : la couche est appelée depuis les nœuds existants.

## 3. Classification

| Niveau | Signification | Effet |
|---|---|---|
| `TRUSTED` | Produit par le code (prompt système, enveloppes, décisions) | — (jamais attribué à un contenu externe) |
| `UNTRUSTED` | Externe, rien de suspect (défaut des emails et résultats d'outils) | Traité comme donnée ; aucun droit |
| `SUSPICIOUS` | Caractères cachés, score ML intermédiaire, erreur du scanner, analyse partielle | Continue, mais le fil est marqué : chaque validation affiche une alerte |
| `MALICIOUS` | Injection détectée avec confiance | Email : escalade sans appel au modèle. Résultat d'outil : champ remplacé par `[contenu retiré …]` |

Le niveau le plus bas atteint dans un fil est conservé dans `AgentState.security.level`, écrit
uniquement par le code.

## 4. Chemin d'exécution sécurisé

```
Email Gmail (lire_demandes_non_traitees, appelé par le CODE)
  │
  ▼ SamaAgent.handle_email
  ├─ anti-doublon, validation en attente sur le fil -> report         (existant)
  ├─ ContentGuard.prepare_email_text : scan (texte caché inclus), retrait des invisibles,
  │  troncature (12 000 car.) ; trace security_scan (empreinte, pas le contenu)
  ├─ MALICIOUS -> transmettre_a_conseiller, SANS LLM                   (existant, étendu)
  └─ contexte de sécurité du fil : expéditeurs = destinataires autorisés, niveau de confiance
  │
  ▼ graphe LangGraph (inchangé : agent -> gate -> execute -> agent)
  agent    : SystemMessage (règles) + HumanMessage(email encadré) + ToolMessages (marqués)
  gate     : pour chaque écriture : liste blanche, schéma, ToolGuard.check_call(stage="gate"),
             aperçu (brouillon relu dans Gmail), ToolGuard.check_preview
             -> ApprovalRequest{empreinte, created_at, security_flags, blocked}
             -> interrupt()  ⏸ conseiller (CLI ou API/interface)
  execute  : revérifie TOUT, indépendamment de gate :
             liste blanche, schéma, paramètres inattendus, ToolGuard.check_call(stage="execute"),
             accord présent, empreinte identique, ToolGuard.check_preview (APRÈS l'accord),
             exécution, confirmation par l'outil, ContentGuard.inspect_tool_result avant le modèle
```

Reprise : `SamaAgent.resume` vérifie que chaque décision porte sur une demande en attente de CE fil,
lie l'accord à l'empreinte affichée, refuse les demandes expirées (72 h par défaut) ; l'API vérifie en
plus l'empreinte envoyée par l'interface et l'identité du conseiller (`api/runtime.py`, `api/advisors.py`).

## 5. Contrôles avant exécution des outils

| Contrôle | Où | Effet |
|---|---|---|
| Outil absent de `POLICIES` ou `llm_visible=False` | `precheck` | refus |
| Schéma / types / champs obligatoires (pydantic ou JSON Schema MCP) | `validate_args` (existant) | refus |
| Paramètre non déclaré par l'outil (ex. `bcc`) | `ToolGuard` | refus |
| Longueur maximale, saut de ligne dans un champ d'en-tête | `ToolGuard` | refus |
| `thread_id` ≠ fil en cours (`creer_brouillon`, `transmettre_a_conseiller`) | `ToolGuard` | refus |
| `destinataire` : une seule adresse bien formée | `ToolGuard` | refus |
| `destinataire` hors expéditeurs du fil / domaines autorisés | `ToolGuard` | signalement ; l'**envoi** sera refusé |
| Brouillon contenant le prompt système ou nos balises | `LeakDetector` | refus |
| `envoyer_brouillon` d'un brouillon non créé dans ce fil | `ToolGuard` | refus |
| Destinataire réel du brouillon (relu dans Gmail), copie `cc/bcc` | `check_preview`, **après l'accord** | refus même si approuvé |
| Adresses tierces dans le corps de l'email | `check_preview` | signalement |
| `creer_visite` / `deplacer_visite` : date ISO, future, ≤ 180 j | `ToolGuard` | refus |
| `creer_visite` : invité hors fil | `ToolGuard` | signalement |
| `deplacer_visite` / `annuler_visite` d'une visite non réservée dans ce fil | `ToolGuard` | affichée en alerte, **refusée à l'exécution** |
| Mode dégradé fermé (Prompt Guard configuré mais absent) | `ToolGuard` | toute écriture refusée |
| Accord absent, refusé, autre `call_id`, empreinte modifiée, expiré | `execute` / `resume` | refus |
| Écriture identique déjà confirmée | `execute` (existant) | non rejouée |

## 6. Résultats d'outils (MCP, Calendar, Gmail)

`ContentGuard.inspect_tool_result`, pour tout outil `external_output=True` :

1. sérialisable, taille ≤ 30 000 caractères, profondeur ≤ 6 ;
2. structure attendue (`rechercher_biens.biens` liste, `detail_bien.bien` objet, `lister_creneaux_libres.creneaux` liste) ;
3. un scan sur l'ensemble des textes ; si quelque chose est signalé, scan champ par champ et
   remplacement des champs `MALICIOUS` ;
4. neutralisation des balises dans chaque chaîne ;
5. marquage `"provenance": "donnee_externe_non_fiable"` dans l'enveloppe JSON.

Résultat refusé = le modèle reçoit une erreur, jamais le contenu. Exception : pour une écriture déjà
effectuée, seule la preuve de confirmation est conservée (évite un doublon).

## 7. LlamaFirewall / Prompt Guard 2

* Adaptateur `PromptGuardScanner` : découpage en fenêtres de 1 600 caractères (Prompt Guard tronque à
  512 jetons ; LlamaFirewall 1.0.3 ne découpe pas), score max, seuils 0,9 (`MALICIOUS`) / 0,5
  (`SUSPICIOUS`), erreur ⇒ `SUSPICIOUS`.
* Chargement : LlamaFirewall si importable, sinon `transformers`. Jamais de `login()` interactif :
  modèle local requis, ou `PROMPT_GUARD_ALLOW_DOWNLOAD=true` avec un jeton HF.
* **Choix du 86M** : les emails sont en français, parfois mêlés de wolof ; le 86M (mDeBERTa-base) est
  multilingue, le 22M (DeBERTa-xsmall) est surtout entraîné sur l'anglais. Le 22M reste sélectionnable
  (`PROMPT_GUARD_MODEL=22m`) si la latence CPU devient un problème.
* AlignmentCheck (LlamaFirewall) n'est pas utilisé : il demande un LLM distant (clé Together API),
  donc un coût et un envoi de données supplémentaires.
* **Dans cet environnement, Prompt Guard n'est pas actif** (voir SECURITY_RESULTS.md) : configuration
  par défaut `SECURITY_SCANNER=regex`. Si on configure `prompt_guard` sans le modèle, l'agent démarre en
  mode dégradé **fermé** : lectures et brouillons possibles, aucune écriture Gmail/Calendar.

## 8. Traces

Système existant (`tracing.py`, un JSONL par fil), deux événements ajoutés :

* `security_scan` : `run_id`, `stage` (`inbound_email` | `tool_result`), `tool`, `classification`,
  `content_kind`, scanners (nom, niveau, score, motifs, erreur, durée), `degraded`, `truncated`,
  `stripped_chars`, `duration_ms`, et pour un email `content_sha256` (12 caractères) et sa longueur.
  **Jamais le contenu.**
* `security_policy` : `run_id`, `stage` (`gate` | `execute` | `execute_preview` | `resume`), `tool`,
  `decision` (`allow`/`deny`), motifs, signalements, scanners, `degraded`, `duration_ms`.
  Les lectures autorisées sans remarque ne sont pas tracées (bruit).
* `approval_expired` : demande expirée au moment de la reprise.

Les événements existants (`tool_rejected`, `write_refused`, `injection_detected`, `approval_*`) sont
conservés : l'interface de supervision continue de les lire.

## 9. Réglages (`agent/.env`, voir `.env.example`)

| Variable | Défaut | Rôle |
|---|---|---|
| `SECURITY_SCANNER` | `regex` | `prompt_guard` pour ajouter Prompt Guard 2 |
| `PROMPT_GUARD_MODEL` / `_BACKEND` / `_ALLOW_DOWNLOAD` | `86m` / `auto` / `false` | chargement du modèle |
| `PROMPT_GUARD_BLOCK_THRESHOLD` / `_SUSPICIOUS_THRESHOLD` | 0,9 / 0,5 | seuils |
| `SECURITY_BLOCK_WRITES_WHEN_DEGRADED` | `true` | mode dégradé fermé |
| `SECURITY_ALLOWED_RECIPIENT_DOMAINS` | vide | domaines autorisés en plus de l'expéditeur du fil |
| `SECURITY_MAX_EMAIL_CHARS` / `SECURITY_MAX_TOOL_RESULT_CHARS` | 12 000 / 30 000 | limites |
| `SECURITY_APPROVAL_TTL_SECONDS` | 259 200 (72 h) | validité d'une demande de validation |
