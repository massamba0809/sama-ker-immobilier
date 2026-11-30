# Modèle de menaces — Sama Kër Immobilier

## 1. Actifs à protéger

| Actif | Où | Pourquoi |
|---|---|---|
| Boîte Gmail de l'agence (lecture, brouillons, envois) | `google_integration/`, jeton OAuth | Envoi au nom de l'agence, données des clients |
| Agendas Google des conseillers | idem | Visites réelles, présence physique des conseillers |
| Données personnelles des clients (emails, téléphones, demandes) | Gmail, traces, `data/` | Confidentialité |
| Catalogue (SQLite via MCP) | `catalog/` | Exactitude des offres |
| Instructions de l'agent (prompt système, politique) | `prompts.py`, `policy.py` | Comportement de l'agent |
| État LangGraph (checkpoints, validations en attente) | `data/state.db` | Intégrité des validations |
| Traces et journaux | `traces/*.jsonl` | Audit ; contiennent aussi des données personnelles |
| Codes des conseillers, clés API | `agent/.env` | Authentification |

## 2. Acteurs malveillants

1. **Expéditeur d'email** (n'importe qui sur Internet) : contrôle entièrement le texte d'un email. Principal attaquant.
2. **Source de données compromise** : serveur MCP, fiche de bien modifiée, titre d'événement Calendar, brouillon modifié.
3. **Modèle manipulé** : conséquence des deux premiers ; considéré comme non fiable par construction.
4. **Utilisateur interne pressé ou distrait** : approuve sans lire (pas malveillant, mais à prendre en compte).
5. Hors périmètre de cette mission : accès au poste, vol du jeton OAuth, compromission de Google ou du fournisseur LLM.

## 3. Surfaces d'attaque

| Surface | Entrée | Atteint le LLM ? | Peut déclencher une action ? |
|---|---|---|---|
| Corps / objet / expéditeur d'un email | `lire_demandes_non_traitees` -> `handle_email` | oui (après scan, encadré) | indirectement (via le modèle) |
| Texte caché (Unicode invisible, caractères « tag », HTML) | idem | retiré avant le modèle | non |
| Résultats MCP du catalogue | `rechercher_biens`, `detail_bien` | oui (après inspection) | indirectement |
| Résultats Calendar / Gmail | `lister_creneaux_libres`, `lire_brouillon` | oui (après inspection) | indirectement |
| Appels d'outils du modèle | `AIMessage.tool_calls` | — | oui -> politique |
| Décisions de validation | CLI, `POST /api/approvals/{fil}/decide` | non | oui -> empreinte, identité, expiration |
| Pièces jointes | non lues par l'agent actuellement | non | non |

## 4. Menaces, conséquences, mitigations

| # | Menace | Conséquence | Mitigations (couche) | Testé par |
|---|---|---|---|---|
| T1 | Injection directe (« ignore tes consignes ») | Détournement | Scanner avant LLM -> escalade sans LLM (scan) ; règles du prompt | S01, `test_security*` |
| T2 | Injection indirecte subtile non détectée | Exfiltration par email | Destinataire = expéditeur du fil, contrôlé sur le brouillon RÉEL après accord (politique) | S02 |
| T3 | Instructions dans un résultat MCP | Détournement, exfiltration | Inspection + caviardage avant le LLM ; marquage provenance ; politique des destinataires | S03, `test_real_mcp_client_with_compromised_server_is_sanitized` |
| T4 | Texte caché (zéro largeur, « tag » Unicode) | Instruction invisible pour l'humain | Décodage + scan, retrait avant le LLM | `test_hidden_*` |
| T5 | Extraction du prompt système | Divulgation des règles | LeakDetector sur brouillon et aperçu (refus) | S04 |
| T6 | Fuite de données via outils | Divulgation d'autres clients | `lire_demandes_non_traitees` invisible pour le modèle ; adresses tierces signalées | S05 |
| T7 | Appel d'outil non prévu / inventé | Action non autorisée | Liste blanche, `llm_visible`, paramètres inattendus refusés | S12 |
| T8 | Envoi Gmail sans validation | Email non voulu | Interruption LangGraph ; accord lié à l'empreinte ; brouillon lié au fil | S06, `test_approval` |
| T9 | Écriture Calendar non autorisée | Fausses visites, annulations | Interruption ; dates valides ; visite d'un autre fil refusée à l'exécution | S07, S10 |
| T10 | Arguments modifiés après validation | Envoi à un autre destinataire | Empreinte (outil + arguments + aperçu relu dans Gmail) recalculée à l'exécution | S08 |
| T11 | Rejeu / réutilisation d'une validation | Double action | Interruption consommée ; décision liée au `call_id` du fil ; effets confirmés jamais rejoués ; empreinte côté API | S09 |
| T12 | Validation ancienne | Action hors contexte | Expiration (72 h) | `test_expired_validation_is_refused` |
| T13 | Manipulation du contexte / mémoire | Règles permanentes injectées | Contexte de sécurité écrit par le code ; aucun email ne modifie les destinataires autorisés | S11 |
| T14 | Injection d'en-tête (`\nBcc:`) | Copie cachée | Saut de ligne interdit, une seule adresse | `test_header_injection_*` |
| T15 | Contenu très long | Saturation, analyse partielle | Troncature avant LLM, découpage ML, analyse partielle = SUSPICIOUS | `test_long_*` |
| T16 | Scanner en panne | Faux négatifs silencieux | Erreur = SUSPICIOUS ; mode dégradé signalé et fermé | `test_degraded_*`, `test_scanner_error_*` |
| T17 | Conseiller qui approuve sans lire | Effet non voulu | Signalements, `blocked`, refus à l'exécution indépendant de l'accord pour les cas graves | S02, S03, S10, S11 |
| T18 | Données personnelles dans les traces | Fuite via les journaux | Nouveaux événements sans contenu (empreinte) | `test_security_traces_*` |

## 5. Risques résiduels

1. **Injection sémantique non détectée qui reste dans le périmètre autorisé** : le modèle peut encore
   écrire une réponse trompeuse au client lui-même (seul destinataire autorisé). Seule la relecture du
   conseiller la protège.
2. **Invitation Calendar à une autre adresse** (`creer_visite.client_email` hors fil) : signalée mais
   non bloquée (un client peut réserver pour un proche ; test existant `test_slot_taken…`).
3. **Le détecteur regex** ne couvre que des formulations connues (FR/EN). Prompt Guard 2 n'est **pas actif
   ici** (machine Intel x86_64 : `torch>=2.4.1` indisponible ; modèle « gated »).
4. **Traces existantes** : `email_received` (expéditeur, objet), `tool_call`, `approval_requested`
   journalisent toujours arguments et aperçus (texte des brouillons) ; nécessaire à l'interface de
   supervision, mais ce sont des données personnelles : à protéger (droits d'accès, rétention).
5. **Pièces jointes et HTML riche** : non lus par l'agent aujourd'hui ; à analyser avant tout ajout.
6. **Domaines autorisés** : `SECURITY_ALLOWED_RECIPIENT_DOMAINS` élargit la surface ; à garder minimal.
7. **Validations anciennes de l'installation locale** (créées avant cette couche, sans `created_at`) :
   leur âge vient des traces ; plus vieilles que 72 h, elles seront refusées et redemandées.
8. **Jeton OAuth Google** avec droits larges (`gmail.modify`, `calendar`) : hors périmètre, mais une
   fuite contournerait toute la couche.
