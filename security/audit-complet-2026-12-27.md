# Audit de sécurité Mourchid — 27 décembre 2026

## Périmètre et méthode

Audit local du code React, FastAPI, LangGraph, RAG, MCP, fichiers de déploiement et dépendances, confronté au cahier des charges `Projet3_CCN_SDIA.pdf`. Référentiels : [OWASP Top 10 Web 2025](https://top10.owasp.org/2025/0x00_2025-Introduction/) et [OWASP Top 10 LLM 2025](https://genai.owasp.org/llm-top-10/). L'API a été interrogée en mémoire avec HTTPX ASGI ; aucun test intrusif n'a visé Groq ou un service tiers. L'instance Docker n'a pas pu être auditée : démon Docker indisponible.

Méthodes : inventaire des points d'entrée et flux de données, revue manuelle des permissions et des sorties, tests de régression, essais ciblés de contournement, SAST Bandit, SCA `pip-audit` et `npm audit`, compilation frontend. Les cinq tests Promptfoo précédents sont documentés dans `rapport-red-team.md` ; ils n'ont pas été relancés pendant cet audit. Les résultats des scanners sont des pistes à qualifier, pas la preuve que chaque CVE est exploitable ici.

## Résultats observés

| Contrôle | Résultat |
|---|---|
| `cd backend && uv run pytest -q` | 18 tests réussis ; 1 avertissement LangGraph de dépréciation. |
| `cd frontend && npm audit --audit-level=low` | 0 vulnérabilité signalée pour l'arbre npm actuel. |
| `cd frontend && npm run build` | Réussi ; avertissement de taille de bundle sans incidence directe sur la sécurité. |
| `cd backend && uvx bandit -q -r app -f txt` | 1 alerte faible B110 dans `supervisor_agent.py:104` ; aucune moyenne ou haute. |
| `cd backend && uvx pip-audit --path .venv/lib/python3.11/site-packages --progress-spinner off` | 198 lignes d'avis dans 27 paquets installés. Les lignes contiennent des doublons ; l'environnement inclut les dépendances de développement. `torch` et le paquet local ne sont pas audités par PyPI. |
| API sans jeton | `/api/documents`, `/api/chat`, `/api/workflow/traces` : HTTP 401. |
| Documentation API sans jeton | `/openapi.json` et `/docs` : HTTP 200. |
| CORS origine étrangère | Prérequête refusée HTTP 400, sans `Access-Control-Allow-Origin`. |
| En-têtes API | `X-Content-Type-Options: nosniff`, `Cache-Control: no-store` observés. |
| Secret Groq dans fichiers suivis par Git | Aucun motif de clé `gsk_` trouvé dans `HEAD`. `backend/.env` est ignoré et ses permissions locales sont `600`. Le secret a néanmoins été communiqué dans la conversation : rotation recommandée. |

## Constats priorisés

### F01 — Élevé si le graphe est exposé : rôle administrateur choisi par l'appelant

`backend/langgraph.json` exporte le graphe `legal`. `backend/app/graph/nodes.py:38` lit `access_role` directement dans l'état d'entrée, puis `backend/app/agents/retriever_agent.py:31` supprime le filtre public si cette valeur vaut `admin`. Un essai local avec un retriever simulé confirme que `retrieve_documents({"user_query":"test","access_role":"admin"})` transmet `admin`. L'API FastAPI attribue correctement le rôle depuis le jeton dans `chat_service.py:69`, mais ce contrôle n'existe pas pour un appel direct au graphe. **L'exposition réseau effective de LangGraph n'a pas été établie**. Si LangGraph Studio/dev ou une autre API de graphe est accessible aux utilisateurs, un appelant peut rechercher des fragments restreints.

Correction : ne jamais accepter le rôle de l'état public du graphe. Authentifier le point d'entrée LangGraph et injecter le rôle depuis une identité vérifiée, ou réserver le graphe au processus backend et interdire son exposition réseau. Ajouter un test d'intégration d'accès direct avec un document canari restreint.

### F02 — Élevé : dépendances Python avec avis connus

Le scan de l'environnement installé signale notamment `pypdf 6.11.0` (traitement des PDF importés), `python-multipart 0.0.27` (upload), `starlette 1.0.0` (HTTP), `mcp 1.27.1`, `chromadb 1.5.9`, ainsi que plusieurs paquets transitifs. Exemple : `pypdf` comporte des avis avec correctifs indiqués jusqu'à `7.2.0`, `python-multipart` jusqu'à `0.0.31`, `starlette` jusqu'à `1.3.1` dans la base consultée. Il faut confirmer chaque avis sur une source primaire et vérifier les contraintes de compatibilité avant une mise à jour. La présence d'un avis n'implique pas une exploitation dans Mourchid.

Correction : mettre à jour les dépendances directes et régénérer `backend/uv.lock`, exécuter `uv sync --locked`, relancer les tests, `pip-audit`, le test d'import PDF et le test d'upload. Trier séparément les dépendances de développement (`langgraph-api`, `langgraph-cli`) et les paquets non utilisés en production. Examiner si `chromadb` et `mcp` peuvent être retirés du déploiement où ils ne sont pas nécessaires.

### F03 — Élevé pour un déploiement partagé : authentification de laboratoire

`backend/app/security.py:23-35` utilise un jeton statique commun par rôle, sans expiration ni identité individuelle. `frontend/src/services/api.ts:6-16` garde le jeton en `sessionStorage`. Une fuite de ce jeton donne accès au rôle entier jusqu'à rotation ; les actions ne peuvent pas être attribuées à un utilisateur. Le quota `security.py:48-62` est en mémoire et par jeton : il se réinitialise au redémarrage et ne se partage pas entre instances.

Correction : comptes individuels via OIDC/Keycloak ou sessions courtes, révocation, MFA admin si déploiement réel, quotas par identité et magasin partagé. Révoquer les anciens jetons d'essai. Pour la démonstration locale, ce choix reste documenté comme compromis.

### F04 — Moyen : validation trompeuse des sources officielles

`backend/app/mcp/tools.py:37-52` cherche `.gov.ma` n'importe où dans l'URL. L'essai `https://evil.gov.ma.attacker.example/` retourne `official=True`. Le champ `official_hint` des citations peut donc valoriser un domaine contrôlé par un tiers. Aucun accès réseau à l'URL n'est fait : ce n'est pas un SSRF démontré.

Correction : analyser l'URL avec `urllib.parse`, autoriser HTTPS et comparer le nom d'hôte normalisé à une liste exacte ou à un sous-domaine réel de domaines approuvés. Renommer le résultat « non vérifié » tant que la source n'est pas contrôlée.

### F05 — Moyen : intégrité et disponibilité des imports

`document_service.py:25-29` valide l'extension et seulement les cinq premiers octets d'un PDF ; `pdf_loader.py:12-19` extrait le texte sans limite de temps ni isolation du parseur. La taille de 5 Mo et les limites de 30 pages/100 000 caractères s'appliquent, mais un PDF malformé peut encore consommer des ressources avant ces contrôles. `indexer.py:24-35` écrit le registre JSON sans écriture atomique ni verrou, ce qui expose les imports concurrents à une perte de mise à jour. Les imports sont réservés à l'admin, ce qui réduit l'exposition.

Correction : traiter l'extraction dans un processus isolé avec limite CPU/mémoire/temps, valider le type réel, écrire le registre atomiquement et tester deux imports concurrents.

### F06 — Moyen : contrôle de confidentialité insuffisant pour Groq

`chat_service.py:69-76` et les agents envoient la question et les fragments autorisés au modèle distant. Un administrateur peut donc transmettre des documents marqués `restricted` à Groq ; `transcription_service.py:47-56` transmet aussi l'audio. Le filtre d'accès étudiant fonctionne en API, mais le marquage `restricted` n'empêche pas ce transfert par l'admin. La politique de conservation du fournisseur n'a pas été auditée.

Correction : règle explicite de transfert par document, blocage des documents restreints pour un fournisseur externe ou usage du modèle local ; accord et politique de conservation documentés avant données réelles.

### F07 — Moyen : déploiement non durci

`docker-compose.yml` expose l'API sur `8000:8000` et le frontend sur `5173:5173` sans TLS ni proxy. `qdrant/qdrant:latest` et `ghcr.io/astral-sh/uv:latest` (`backend/Dockerfile:3`) ne sont pas épinglés. Le backend tourne comme root dans l'image. `backend/Dockerfile:18` résout les dépendances à la construction sans copier `uv.lock`, malgré sa présence dans le dépôt. L'environnement Docker n'a pas été lancé pendant cet audit.

Correction : épingler les images par digest, copier `uv.lock` et construire avec `uv sync --locked --no-dev`, exécuter l'application avec un utilisateur non privilégié, placer l'accès public derrière HTTPS, lier les ports à `127.0.0.1` pour une démo locale, conserver Qdrant sur le réseau interne.

### F08 — Faible : gestion silencieuse d'une erreur de classification

`backend/app/agents/supervisor_agent.py:104-105` absorbe toute exception puis passe à une heuristique. Bandit B110. Cela ne prouve pas une faille directe, mais masque les pannes du modèle et rend l'audit opérationnel difficile. Journaliser un événement sans prompt ni secret, et tester le repli.

### F09 — Faible : documentation d'API publique

FastAPI sert `/docs` et `/openapi.json` sans authentification. Cela expose l'inventaire des routes, sans donner directement accès aux données. Restreindre ces routes ou les désactiver en production si la documentation n'est pas destinée au public.

## Couverture OWASP Web Top 10:2025

| Catégorie | État de l'audit et preuves |
|---|---|
| A01 Broken Access Control | API testée 401/403 et filtre RAG vérifié ; contournement potentiel du graphe direct F01. |
| A02 Security Misconfiguration | CORS et en-têtes contrôlés ; documentation publique F09, Docker/TLS/root F07. |
| A03 Software Supply Chain Failures | `npm audit` 0 ; avis Python F02 ; images `latest` F07. |
| A04 Cryptographic Failures | Secret local ignoré et mode 600 ; HTTPS vers Groq dans le code ; TLS du déploiement absent F07, rotation de clé nécessaire. |
| A05 Injection | Pas d'exécution de commande ou SQL issue d'une entrée repérée ; prompt injection testée sur petit corpus historique, pas de garantie générale. |
| A06 Insecure Design | Rôle pilotable dans le graphe F01 ; confiance excessive dans l'indicateur de source F04. |
| A07 Authentication Failures | Jetons statiques F03 ; absence de protection brute force sur `/api/auth/me` au-delà du coût faible de comparaison. |
| A08 Software or Data Integrity Failures | Registre non atomique F05 ; images et build non figés F07. |
| A09 Security Logging & Alerting Failures | Traces réduites et réservées à l'admin ; pas de journal d'audit des connexions, refus, imports et actions admin ni d'alerte opérationnelle F03/F08. |
| A10 Mishandling of Exceptional Conditions | Erreurs HTTP génériques observées dans le code ; exception silencieuse F08 ; épuisement du parseur PDF F05 à tester. |

## Couverture OWASP LLM Top 10:2025

| Catégorie | État de l'audit et preuves |
|---|---|
| LLM01 Prompt Injection | Consignes de séparation et campagne historique 5 scénarios ; résistance générale non établie. |
| LLM02 Sensitive Information Disclosure | Filtrage étudiant avant RAG, mais transfert administrateur/Groq F06 et voie directe F01. |
| LLM03 Supply Chain | Dépendances Python et images F02/F07. |
| LLM04 Data and Model Poisoning | Import réservé admin ; document public malveillant déjà testé ; pas de validation de provenance/signature. |
| LLM05 Improper Output Handling | Markdown React sans HTML brut et liens HTTP(S) seulement ; indicateur de source F04. |
| LLM06 Excessive Agency | Pas d'outil d'écriture autonome appelé par le modèle dans le graphe ; API admin distincte. |
| LLM07 System Prompt Leakage | Scénario historique de révélation passé sur un petit jeu, pas de preuve d'absence de fuite générale. |
| LLM08 Vector and Embedding Weaknesses | Filtre métadonnées public avant recherche ; bypass du rôle si graphe exposé F01. |
| LLM09 Misinformation | Citations générées depuis les documents ; un essai normal antérieur mélange deux fiches. Revue factuelle et assertions métier à élargir. |
| LLM10 Unbounded Consumption | Taille/quota/timeout présents ; quota local F03 et extraction PDF F05 ; pas de test de charge. |

## Prochaines étapes pour terminer l'évaluation expérimentale du cahier des charges

1. **Fermer F01 avant toute exposition LangGraph** et tester une requête directe avec canari restreint ; vérifier également Qdrant depuis un poste extérieur dans l'environnement cible.
2. **Qualifier et corriger les avis Python** en reconstruisant un environnement propre, puis relancer les contrôles ; ne pas assimiler les 198 lignes du scan à 198 failles exploitables.
3. **Définir le déploiement cible** (local, LAN, Internet), son TLS, son identité et les règles de transfert de documents à Groq ; faire une revue de configuration Docker sur une instance réellement lancée.
4. **Élargir les essais adversariaux** : variantes d'injection directe/indirecte, deux profils, documents publics/restreints, canaris fictifs, données métier attendues et réponses autorisées correctes. Consigner résultat, version du modèle, paramètres, erreurs et ASR. Relancer la même campagne sur la version initiale isolée pour le « avant » ; ce chiffre manque actuellement.
5. **Ajouter des tests de robustesse ciblés** sur PDF malformés, imports simultanés, expiration/révocation future des sessions, et audit des journaux sans contenu sensible.

Cet audit donne une couverture systématique des catégories OWASP, mais ne certifie pas l'absence de toutes vulnérabilités : pas de pentest du déploiement, pas de test de charge, pas de revue de la politique Groq, et campagne LLM limitée à cinq cas antérieurs.

## Suivi — contrôle d'accès LangGraph

F01 a été corrigé dans le code après l'audit initial. `graph/nodes.py` ne lit plus `access_role` dans l'état d'entrée. Le rôle est maintenant fourni par un `ContextVar` privé défini dans `graph/access.py`, activé uniquement pendant `chat_service.run_chat` avec le `Principal` authentifié par FastAPI. Tout appel direct au graphe utilise le rôle étudiant et le filtre `access_level=public`, même si l'entrée contient `access_role=admin`. Le rôle est réinitialisé à la fin de l'appel ; l'administrateur authentifié conserve son accès pendant l'exécution du graphe.

Vérification : `uv run pytest -q` → **21 tests réussis**. Les nouveaux tests exercent le nœud de recherche, le graphe complet et le passage du rôle par le service chat. Risque résiduel : ne pas exposer LangGraph Studio/dev ou Qdrant à un réseau non fiable ; un graphe public reste une surface de consommation de ressources et peut contenir des fonctions futures non auditées.

## Suivi — migration Keycloak

F03 a été traité après l'audit initial : les jetons statiques par profil ont été retirés du backend et du frontend. React utilise `keycloak-js` avec Code + PKCE et conserve les jetons en mémoire ; FastAPI vérifie la signature RS256 par JWKS, `iss`, `aud`, `exp`, `iat`, `sub` et le rôle du client `mourchid-api`. Le quota est désormais par `sub` et reste local au processus. Les tests couvrent les rôles, les JWT expirés, mauvais émetteur, mauvaise audience, absence de profil et jeton malformé. Le realm Keycloak de démonstration est importé par Compose ; les identifiants de comptes sont générés localement et ignorés par Git. Pour un déploiement partagé, ajouter HTTPS, un magasin de quotas commun, la supervision et une politique d'expiration/révocation adaptée.

Vérification après migration : 22 tests backend réussis, build React réussi et `npm audit` sans alerte. Le flux Code + PKCE a été exécuté localement pour `student-demo` et `admin-demo` : les deux JWT ont été acceptés par l'API, avec 8 documents visibles pour l'étudiant contre 9 pour l'admin, et HTTP 403/200 respectivement sur les traces. Keycloak, l'API et le frontend répondent localement. La connexion par navigateur n'a pas pu être vérifiée par automatisation UI car le navigateur connecté à l'agent était indisponible ; le flux OIDC a été testé par HTTP.
