# Sama Kër Immobilier — agent IA de traitement des demandes de location

Agent qui lit les demandes reçues dans Gmail, cherche les biens dans le catalogue (serveur MCP),
consulte les agendas Google des conseillers, prépare une réponse **validée par un conseiller avant
tout envoi**, puis inscrit la visite dans l'agenda quand le client confirme (nouvelle validation).

| Dossier | Contenu | Responsable |
|---|---|---|
| [`agent/`](agent/README.md) | agent (LangGraph), prompt, boucle d'outils, état, validation humaine, CLI, évaluation | Massamba (partie 1) |
| [`catalog/`](catalog/) | base SQLite de 30 biens fictifs + serveur MCP (FastMCP) + évaluation de la recherche | Alassane (partie 2) |
| [`google_integration/`](google_integration/README_GOOGLE.md) | outils Google Calendar (un agenda par conseiller) et Gmail (brouillons, envoi, libellés) | Baye Serigne (partie 3) |

## Architecture

```mermaid
flowchart LR
    C[Email du client] -->|libellé « à traiter »| G[(Gmail)]
    G --> A
    subgraph A[Agent — agent/]
      direction TB
      S[Détection d'injection] --> L[LLM Gemini<br/>appel d'outils natif]
      L --> P{Politique des outils}
      P -->|lecture| X[Exécution]
      P -->|écriture : envoi, visite| V[Validation du conseiller<br/>suspension persistée]
      V -->|accord lié aux paramètres| X
      X --> L
    end
    X -->|MCP stdio / HTTP| M[Serveur MCP catalog/<br/>SQLite 30 biens]
    X --> K[(Google Calendar<br/>1 agenda par conseiller)]
    X --> G
    A --> T[Traces JSONL<br/>appels, arguments, résultats, tokens]
```

* Chaque action passe par un outil ; chaque écriture (envoi d'email, création / déplacement /
  annulation de visite) suspend l'agent jusqu'à l'accord d'un conseiller. L'accord est lié à l'action,
  à ses paramètres et au texte exact du brouillon : s'ils changent, il faut un nouvel accord.
* L'état de chaque conversation est conservé par fil Gmail (checkpoint SQLite) : une réponse du client
  reprend là où on s'était arrêté, même après un redémarrage.
* Le contenu des emails est traité comme une donnée ; les demandes hors périmètre (négociation,
  réclamation, litige, injection) sont transmises à un conseiller.

## Prérequis

* Python 3.11+ (testé en 3.12), macOS / Linux / Windows.
* Une clé API Gemini gratuite (<https://aistudio.google.com/apikey>) — ou un modèle Ollama local.
* Un **compte Google de test** réservé à l'atelier (jamais un compte personnel).

## Installation

```bash
git clone https://github.com/massamba0809/sama-ker-immobilier.git && cd sama-ker-immobilier
python3 -m venv agent/.venv && source agent/.venv/bin/activate     # Windows : agent\.venv\Scripts\activate
pip install -r agent/requirements.txt -r catalog/requirements.txt
cp agent/.env.example agent/.env                                   # puis renseigner GOOGLE_API_KEY
```

## Configuration des accès Google (une fois)

1. Sur <https://console.cloud.google.com> (connecté avec le compte de test) : créer un projet, activer
   **Gmail API** et **Google Calendar API**.
2. Écran de consentement OAuth : type « Externe », mode « Test », ajouter l'adresse du compte de test dans
   **Utilisateurs test**.
3. Identifiants → **ID client OAuth** de type **Application de bureau** → télécharger le JSON et le
   placer en `google_integration/credentials.json`.
4. Autoriser l'application (ouvre le navigateur ; crée `google_integration/token.json`) :
   ```bash
   python google_integration/auth.py
   ```
5. Créer les agendas des trois conseillers (noms fictifs) :
   ```bash
   python google_integration/setup_conseillers.py
   ```
6. Dans Gmail (compte de test) : créer le libellé **« à traiter »** et un filtre
   « À : <adresse du compte> → Appliquer le libellé : à traiter », pour que chaque nouvelle demande soit
   prise en charge automatiquement.

`credentials.json` et `token.json` sont ignorés par Git ; aucun identifiant n'est dans le dépôt.
Portées OAuth : `gmail.modify`, `gmail.compose`, `calendar`.

## Configuration de l'agent (`agent/.env`)

```ini
GOOGLE_API_KEY=...                       # clé Gemini
LLM_MODEL=gemini-3.1-flash-lite
TOOLS_MODE=integrated                    # mock (tout simulé) | hybrid | integrated (tout réel)
MCP_TRANSPORT=stdio
MCP_COMMAND=.venv/bin/python             # Python où `mcp` est installé (Windows : .venv\Scripts\python)
MCP_ARGS=-m catalog.server
GOOGLE_TOOLS_MODULE=google_integration.google_tools
```

Le détail de chaque variable est dans [`agent/.env.example`](agent/.env.example).

## Lancer

```bash
cd agent
python -m sama_agent.cli inbox --watch 30   # démo : traite chaque email « à traiter », validation au terminal
python -m sama_agent.cli inbox              # un seul passage
python -m sama_agent.cli pending            # reprendre les validations en attente (après redémarrage)
```

Pour chaque action sensible, le terminal affiche l'outil, ses paramètres et le texte exact de l'email,
puis attend `o` (oui), `n` (non) ou une consigne (refus avec consigne : l'agent propose une version
corrigée, à revalider).

Traces : `agent/traces/<fil Gmail>.jsonl` (chaque appel LLM avec ses tokens, chaque appel d'outil avec
ses arguments et son résultat, chaque demande de validation et décision).

## Interface web de supervision

Une interface React (`web/`) permet à un conseiller de superviser l'agent : tableau de bord, emails Gmail par
libellé de suivi, catalogue (via le serveur MCP), agendas Google des conseillers, **centre de validation**,
et monitoring des exécutions (timeline en 8 étapes reconstruite depuis les traces JSONL).

```bash
pip install -r agent/api/requirements.txt
cd agent && python -m api                  # API locale : http://127.0.0.1:8765 (docs : /api/docs)
cd web && npm install && npm run dev       # interface : http://127.0.0.1:5173
```

* L'API (`agent/api/`) n'est qu'une couche d'exposition : elle instancie **un** `SamaAgent` et n'appelle que
  `handle_email`, `pending` et `resume`. Approuver depuis l'interface reprend le checkpoint LangGraph du fil
  (`Command(resume=…)`), exactement comme la validation au terminal.
* Une décision n'est acceptée que si l'empreinte de la demande **telle qu'affichée** correspond toujours à celle
  en attente (sinon HTTP 409) ; une décision explicite est exigée pour chaque action en attente.
* Aucune route n'écrit dans Gmail ou Calendar : les lectures Google passent par le module `google_integration`
  (même token, lecture seule), le catalogue par les outils MCP chargés par l'agent.
* Une action n'est affichée comme réussie qu'avec le résultat réel de l'outil (identifiant de confirmation).
* Les sources non connectées (ex. `TOOLS_MODE=mock`) sont signalées comme telles : aucune donnée de remplacement.
* Sécurité : l'API écoute sur `127.0.0.1` ; jeton facultatif `SAMA_API_TOKEN` (à saisir dans Paramètres).
  Les clés (Gemini, OAuth) restent côté serveur.
* Validation par conseiller : avec `SAMA_ADVISOR_TOKENS=Awa Diop:code1,Fatou Sarr:code2,…` dans `agent/.env`,
  l'interface demande le code du conseiller ; l'API en déduit son identité (jamais un nom envoyé par l'interface).
  Une visite est attribuée au conseiller de son agenda (création : conseiller demandé ; déplacement / annulation :
  conseiller qui porte la visite), un email au conseiller qui suit déjà le client sur ce fil, sinon à la file
  commune. Valider une action attribuée à un collègue est refusé (HTTP 403) ; le jeton `SAMA_API_TOKEN` donne un
  accès en lecture seule. Chaque décision est tracée au nom du conseiller (événement `approval_actor`) et
  apparaît dans l'historique. Sans cette variable, le comportement est inchangé.
* Relevé automatique : l'API traite d'elle-même les emails « à traiter » toutes les 30 s
  (`AUTO_INBOX_SECONDS` dans `agent/.env`, `0` pour garder seulement le bouton). Comme avec le bouton,
  chaque envoi ou rendez-vous attend une décision dans le centre de validation.
* Ne pas lancer `cli inbox --watch` et l'API en même temps sur le même `agent/data/state.db`.

## Serveur MCP du catalogue

```bash
python -m catalog.server                 # transport local (stdio)
python -m catalog.server --http          # HTTP : http://127.0.0.1:8000/mcp
npx @modelcontextprotocol/inspector python -m catalog.server   # inspecteur MCP (Node.js requis)
```

| Outil / ressource | Arguments | Retour |
|---|---|---|
| `rechercher_biens` | `quartier?`, `type?`, `budget_max?` (F CFA, inclusif), `pieces?` ou `pieces_min?`/`pieces_max?`, `disponible?` (défaut `true`), `limit?` | `{ok, biens:[{id, type, quartier, loyer, pieces, adresse, disponible}], count}` ; aucun résultat ⇒ `count: 0` |
| `detail_bien` | `bien_id` (ex. `SK-013`) | `{ok, bien}` ou `{ok: false, error}` |
| `agence://sama-ker-immobilier` | — | horaires de visite, zones couvertes, conditions de location |

Exemple : `rechercher_biens(quartier="Sacré-Cœur", pieces=3, budget_max=350000)` → `SK-013`, 350 000 F,
« Sacré-Cœur 3, Dakar ». La recherche ignore la casse et les accents (« sacre coeur »).
La base est créée au premier lancement (`catalog/data/catalogue.sqlite3`, ou `CATALOG_DB_PATH`).

## Tests et évaluation

```bash
cd agent && python -m pytest                    # agent, API de supervision, module Google (faux), sans réseau
python -m evaluation.run                        # exercice 6 : 15 emails, avant/après correction (clé Gemini)
cd .. && python -m pytest catalog/tests         # catalogue (depuis la racine du dépôt)
python -m catalog.evaluation.evaluate           # recherche du catalogue sur 15 demandes
```

Résultats de l'évaluation de l'agent et analyse des échecs : [`agent/evaluation/resultats.md`](agent/evaluation/resultats.md).
Traces de traitements complets réels : [`agent/docs/traces_reelles/`](agent/docs/traces_reelles/).

## Sécurité

* Aucun email ne part et aucune visite n'est créée, déplacée ou annulée sans l'accord explicite d'un
  conseiller ; une écriture n'est considérée comme faite que si l'outil renvoie son identifiant.
* L'agent ne répond qu'à partir des outils (catalogue, agenda) ; il ne cite aucun bien, prix ou créneau
  qui n'y figure pas.
* Secrets hors du dépôt (`.env`, `credentials.json`, `token.json` dans `.gitignore`).
* Couche de sécurité contre les injections de prompt (emails, résultats MCP, Google) et politique
  déterministe des outils (destinataires limités à l'expéditeur du fil, identifiants liés au fil, accord
  lié à l'action exacte et expirant, mode dégradé fermé) :
  [architecture](agent/docs/SECURITY_ARCHITECTURE.md) · [modèle de menaces](agent/docs/SECURITY_THREAT_MODEL.md) ·
  [tests](agent/docs/SECURITY_TESTING.md) · [résultats](agent/docs/SECURITY_RESULTS.md).
  Campagne adversariale : `cd agent && python -m redteam.run` (ou Promptfoo, `agent/redteam/promptfooconfig.yaml`).
