<div align="center">

# Mourchid — Assistant académique ENSET Mohammedia

### Assistant documentaire pour la recherche d'informations académiques de l'ENSET Mohammedia (Université Hassan II de Casablanca)

RAG agentic en français · Orchestration **LangGraph** · Génération via **Groq API** · Vecteurs **Qdrant** · UI **React + Tailwind**

[![Python](https://img.shields.io/badge/Python-3.11%2B-3776AB?logo=python&logoColor=white)](https://www.python.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.110%2B-009688?logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![LangGraph](https://img.shields.io/badge/LangGraph-RAG%20agentic-1C3D5A?logo=langchain&logoColor=white)](https://langchain-ai.github.io/langgraph/)
[![Qdrant](https://img.shields.io/badge/Qdrant-vectors-DC382D?logo=qdrant&logoColor=white)](https://qdrant.tech/)
[![Groq](https://img.shields.io/badge/Groq-API-F55036)](https://console.groq.com/docs)
[![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-5-646CFF?logo=vite&logoColor=white)](https://vitejs.dev/)
[![Tailwind](https://img.shields.io/badge/Tailwind-3-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![uv](https://img.shields.io/badge/uv-managed-DE5FE9)](https://docs.astral.sh/uv/)
[![License](https://img.shields.io/badge/license-MIT-green)](#licence)

</div>

---

## Sommaire

- [À propos](#à-propos)
- [Avertissement juridique](#avertissement-juridique)
- [Captures d'écran](#captures-décran)
- [Fonctionnalités clés](#fonctionnalités-clés)
- [Architecture](#architecture)
- [Prérequis](#prérequis)
- [Démarrage rapide](#démarrage-rapide)
- [Configuration](#configuration)
- [Docker Compose](#docker-compose)
- [API REST](#api-rest)
- [Modèles recommandés](#modèles-recommandés)
- [Tests](#tests)
- [Limites & éthique](#limites--éthique)
- [Dépannage](#dépannage)
- [Publier sur GitHub (activer les images jsDelivr)](#publier-sur-github-activer-les-images-jsdelivr)
- [Licence](#licence)

---

## À propos

**Mourchid** est une plateforme pour rechercher, comprendre et structurer des informations à partir d'un **corpus documentaire** orienté **vie académique de l'ENSET Mohammedia** (filières, inscription, bourses, concours d'accès, stages/PFE, vie étudiante — exemples pédagogiques fournis). L'école est rattachée à l'**Université Hassan II de Casablanca (UH2C)**.

Le projet s'inscrit dans une logique **RAG agentic** :

- Orchestration **LangGraph** (graphe d'agents typé, traces persistées).
- Embeddings **SentenceTransformers** multilingues.
- Base vectorielle **Qdrant** (ou **Chroma**).
- Génération via **Groq API** (option locale **llama.cpp**).
- Interface **React + Vite + Tailwind** (composants type shadcn).
- Exposition d'outils via un **serveur MCP** (stdio).

Le **backend Python** est géré avec **[uv](https://docs.astral.sh/uv/)** (`pyproject.toml`, environnement `.venv` géré par uv, commandes `uv sync`, `uv run`).

---

## Avertissement juridique

> Ce dépôt contient des textes **démo / simplifiés** clairement étiquetés. Le logiciel :
>
> - **ne fournit pas une information administrative officielle**,
> - **ne remplace pas** le service de scolarité ni les communications officielles de l'ENSET / UH2C,
> - **ne garantit pas** l'exhaustivité ni l'exactitude du corpus.
>
> En l'absence de sources fiables dans le corpus, le workflow renvoie un message d'insuffisance documentaire.

---

## Captures d'écran

> Images servies via **[jsDelivr CDN](https://www.jsdelivr.com/)** — format garanti d'affichage sur GitHub.

---

### 🎓 Assistant académique

<div align="center">
  <img src="https://cdn.jsdelivr.net/gh/ahmed-douyry/mourchid-Enset-Assistant@main/screens/assistant.png" alt="Assistant — chat RAG en streaming SSE" width="90%" />
  <br/>
  <sub><b>Assistant</b> — Chat RAG en streaming SSE · Suggestions de questions · Sélecteur de niveau (Simple / Détaillé / Technique / Procédure) · Panneau « Analyse &amp; sources » avec citations et score de confiance.</sub>
</div>

---

### 🎙️ Dictée vocale (Groq ou Whisper local)

<div align="center">
  <img src="https://cdn.jsdelivr.net/gh/ahmed-douyry/mourchid-Enset-Assistant@main/screens/transcription.png" alt="Dictée vocale — barre de fréquence et transcription Whisper" width="90%" />
  <br/>
  <sub><b>Dictée vocale</b> — Enregistrement micro avec <b>barre de fréquence</b> en temps réel (Web Audio API) · Transcription rapide via Groq par défaut, ou Whisper local en option · Insertion du texte dans la zone de saisie.</sub>
</div>

---

### 🧠 Quiz concours généré par l'IA

<div align="center">
  <img src="https://cdn.jsdelivr.net/gh/ahmed-douyry/mourchid-Enset-Assistant@main/screens/QuizCncr.png" alt="Quiz concours IA — sélection filière et difficulté" width="90%" />
  <br/>
  <sub><b>Quiz concours</b> — QCM généré à chaque essai par le LLM · Choix de la filière (Génie Informatique, Électrique, Mécanique) et de la difficulté · Correction commentée et score final.</sub>
</div>

---

### 📄 Gestion documentaire

<div align="center">
  <img src="https://cdn.jsdelivr.net/gh/ahmed-douyry/mourchid-Enset-Assistant@main/screens/document.png" alt="Documents — import et indexation dans Qdrant" width="90%" />
  <br/>
  <sub><b>Documents</b> — Upload PDF / Markdown / TXT · Réindexation globale · Statut d'indexation par fichier (chunks dans Qdrant).</sub>
</div>

---

### 🔀 Workflow multi-agent (LangGraph)

<div align="center">
  <img src="https://cdn.jsdelivr.net/gh/ahmed-douyry/mourchid-Enset-Assistant@main/screens/workFlow.png" alt="Workflow — pipeline multi-agent LangGraph" width="90%" />
  <br/>
  <sub><b>Workflow</b> — Visualisation de la trace d'exécution par <code>conversationId</code> · Pipeline complet (classifyQuery → RAG → agent → citations → verification → finalResponse) · Aperçu JSON de l'état.</sub>
</div>

---

### 📊 Tableau de bord

<div align="center">
  <img src="https://cdn.jsdelivr.net/gh/ahmed-douyry/mourchid-Enset-Assistant@main/screens/dashboard.png" alt="Tableau de bord — statistiques d'usage" width="90%" />
  <br/>
  <sub><b>Dashboard</b> — Statistiques d'utilisation · Modèles actifs (LLM, embeddings, base vectorielle) · Historique des dernières questions.</sub>
</div>

---

### 📝 Résumé structuré de documents

<div align="center">
  <img src="https://cdn.jsdelivr.net/gh/ahmed-douyry/mourchid-Enset-Assistant@main/screens/resumedocsEnset.png" alt="Résumé structuré — points clés et obligations" width="90%" />
  <br/>
  <sub><b>Résumé docs</b> — Synthèse générée par le LLM · Points clés, obligations, risques et articles de référence via <code>POST /api/summarize</code>.</sub>
</div>

---

## Fonctionnalités clés

- **Chat RAG agentic** avec classification de requête, retrieval Qdrant + rerank optionnel, agents spécialisés (procédure, comparaison, résumé), citations et vérification anti-hallucination.
- **Streaming** des étapes du graphe LangGraph côté UI (transparence sur ce que fait l'agent).
- **Dictée vocale** : enregistrement micro avec **barre de fréquence** en temps réel, puis transcription via Groq Whisper Turbo par défaut (`POST /api/transcribe`). Le mode Whisper local reste disponible.
- **Quiz concours généré par l'IA** : quiz QCM par filière et par difficulté, généré à chaque essai par le LLM (`POST /api/quiz`), avec correction commentée et score.
- **Gestion de corpus** : upload PDF / Markdown / texte, indexation et réindexation.
- **Mode Résumé** structuré (`POST /api/summarize`).
- **Traces persistées** par conversation (`workflow/trace/{conversationId}`) pour audit / debug.
- **Serveur MCP (stdio)** exposant les outils du backend (recherche corpus, PDF, checklist, etc.).
- **Données RAG** : embeddings et base vectorielle restent locaux ; les questions, extraits autorisés et, en mode dictée, l'audio sont envoyés à Groq.

---

## Architecture

```text
legaldoc-assistant/
├── backend/                 # FastAPI + LangGraph + RAG + MCP (uv)
│   ├── app/
│   │   ├── main.py
│   │   ├── api/             # Routes REST /api/*
│   │   ├── agents/          # Agents spécialisés
│   │   ├── graph/           # Graphe LangGraph + état + nœuds
│   │   ├── rag/             # Embeddings, Qdrant/Chroma, retriever, indexer…
│   │   ├── llm/             # Groq / llama.cpp + prompts FR
│   │   ├── mcp/             # Outils + serveur FastMCP (stdio)
│   │   ├── services/        # Chat, documents, workflow, stats…
│   │   └── data/samples/    # Données d'exemple (fictives)
│   ├── pyproject.toml       # Dépendances + groupes (dev)
│   ├── uv.lock              # (optionnel) après `uv lock` — reproductibilité
│   ├── Dockerfile           # image basée sur `uv sync`
│   └── langgraph.json       # `uv run langgraph dev`
├── frontend/                # Vite + React + TS + Tailwind
├── docs/videos/             # GIFs + MP4 optimisés pour le README
├── scripts/                 # Scripts utilitaires (optimisation vidéos…)
├── screens/                 # Captures de l'UI et de LangGraph Studio
└── docker-compose.yml
```

**Flux principal (chat)** :

1. `POST /api/chat` → `chat_service` invoque le graphe LangGraph exporté (`app/graph/legal_workflow.py:graph`).
2. Nœuds : classification → récupération → (rerank intégré au retriever) → agent spécialisé → citations → vérification → réponse finale.
3. La trace est persistée dans `app/data/processed/traces/{conversationId}.json`.

---

## Prérequis

- **[uv](https://docs.astral.sh/uv/getting-started/installation/)** — gestionnaire Python (env + dépendances + `uv run`).
- **Python 3.11+** (uv peut en installer un par projet ; voir `backend/.python-version`).
- **Node 20+** (idéalement 22) pour le frontend.
- **Docker** pour Qdrant via Compose (optionnel mais recommandé).
- **Clé Groq API** configurée uniquement dans `backend/.env` ou dans l'environnement du backend.
- **FFmpeg** — requis uniquement pour la transcription Whisper locale.

Installer uv :

```bash
curl -LsSf https://astral.sh/uv/install.sh | sh
```

---

## Démarrage rapide

> **Cohabitation avec un autre projet** : ce dépôt peut partager le même Qdrant avec une collection dédiée `enset_academic`. Pour le faire tourner **en parallèle** d'un autre assistant, on utilise des ports distincts : **backend `8001`**, **frontend `5174`** (le frontend lit `VITE_API_BASE_URL=http://localhost:8001` dans `frontend/.env`).
>
> ```bash
> # backend
> cd backend && uv run uvicorn app.main:app --reload --port 8001
> # frontend (autre terminal)
> cd frontend && npm run dev -- --port 5174
> ```

### 1. Keycloak et Qdrant (services locaux)

```bash
docker compose up -d keycloak  # importe le realm mourchid
docker run -p 127.0.0.1:6333:6333 qdrant/qdrant
# Le service Compose n'expose pas Qdrant hors de son réseau interne.
```

Le fichier `.env` racine doit contenir `KEYCLOAK_ADMIN_PASSWORD` avant le démarrage. Après `uv sync` ci-dessous, lancer `uv run python -m app.scripts.bootstrap_keycloak` depuis `backend/` pour créer les comptes de démonstration.

### 2. Backend (uv)

```bash
cd backend
uv sync --group dev                       # runtime + outils dev (pytest, langgraph-cli…)
cp ../.env.example .env                   # adapter les variables
# Renseigner GROQ_API_KEY et KEYCLOAK_ISSUER.
uv run python -m app.scripts.bootstrap_keycloak
uv run python -m app.scripts.seed_index   # indexer les échantillons
uv run uvicorn app.main:app --reload --port 8000
```

Qdrant est le stockage vectoriel installé par défaut. Pour utiliser `VECTOR_DB=chroma` hors de l'image de production, installer l'option `uv sync --extra chroma` dans `backend/`.

Les routes applicatives vérifient les JWT d'accès émis par Keycloak (signature, émetteur, audience, expiration et rôle). L'import, l'indexation et la suppression de documents ainsi que les traces sont réservés au rôle `admin` du client `mourchid-api`. Les documents publics sont partagés entre les comptes. Seul un administrateur peut consulter les documents restreints. Les anciens index doivent être réindexés pour porter les permissions. Voir le [protocole du laboratoire](security/README.md) et le [rapport de sécurisation agentique](security/rapport-final-owasp-agentique.md).

Le chat conserve les échanges dans `app/data/processed/chat_memory.sqlite3` (volume `doc_processed` avec Compose). Chaque conversation appartient au `sub` Keycloak du compte connecté, y compris face à un administrateur. À la reconnexion, l'interface recharge jusqu'à 100 échanges de la dernière conversation. Seules les six dernières **questions** sont reprises comme contexte non fiable, à raison de 500 caractères au plus par question. La recherche peut aussi reprendre les 300 premiers caractères de la dernière question. Les réponses restent consultables sans être réinjectées dans le modèle.

Une conversation expire après **30 jours d'inactivité** par défaut (`CHAT_MEMORY_RETENTION_DAYS`, de 1 à 365). La purge a lieu lors des accès à SQLite. **Nouveau** démarre une conversation distincte et **Effacer** supprime la conversation affichée. L'API permet aussi d'effacer tout l'historique du compte. Ces actions ne purgent ni les traces techniques séparées ni les sauvegardes.

Builds reproductibles (CI / Docker) :

```bash
uv lock
uv sync --frozen --group dev
```

Commandes utiles (toutes depuis `backend/`) :

| Commande | Rôle |
|----------|------|
| `uv run pytest` | Tests unitaires |
| `uv run langgraph dev` | Serveur de dev LangGraph / Studio |
| `uv run python -m app.mcp.server` | Serveur MCP stdio |

### 3. Frontend (Vite + React)

```bash
cd frontend
cp .env.example .env        # VITE_API_BASE_URL=http://localhost:8000
npm install
npm run dev
```

Ouvrir <http://localhost:5173>.

### 4. Serveur MCP (stdio)

```bash
cd backend
uv run python -m app.mcp.server
```

Les outils appellent la même logique que `app/mcp/tools.py` (recherche corpus, PDF, heuristique d'URL officielle, checklist, etc.).

---

## Configuration

Variables principales dans `backend/.env` :

```env
GROQ_API_KEY=
LLM_PROVIDER=groq
LLM_MODEL=openai/gpt-oss-20b
KEYCLOAK_ISSUER=http://localhost:8080/realms/mourchid
KEYCLOAK_AUDIENCE=mourchid-api
EMBEDDING_MODEL=intfloat/multilingual-e5-base
VECTOR_DB=qdrant
QDRANT_URL=http://localhost:6333
RERANKER_ENABLED=false
TRANSCRIPTION_PROVIDER=groq
TRANSCRIPTION_MODEL=whisper-large-v3-turbo
TRANSCRIPTION_LANGUAGE=fr
```

La dictée utilise le même jeton `GROQ_API_KEY` que le chat. Pour conserver l'audio sur la machine, définir `TRANSCRIPTION_PROVIDER=local` dans `backend/.env` ; sur un CPU ancien, ce mode sera plus lent. `TRANSCRIPTION_LANGUAGE=fr` évite la détection automatique et correspond aux questions en français.

---

## Docker Compose

La chaîne d'intégration continue, ses rapports de tests, les scans de sécurité et les SBOM sont décrits dans le [guide DevOps et DevSecOps](security/devsecops.md).
Les [captures du laboratoire](security/captures-avant-azure.md) et le [plan de vérification avant Azure](security/plan-avant-azure.md) complètent ce suivi.

L'image backend utilise **uv** avec `uv.lock` (`uv sync --locked --no-dev`) pour installer les dépendances.

```bash
cp .env.example .env   # définir un KEYCLOAK_ADMIN_PASSWORD fort et renseigner GROQ_API_KEY si disponible
docker compose up --build -d
cd backend && uv run python -m app.scripts.bootstrap_keycloak
```

| Service | URL |
|---------|-----|
| Backend (FastAPI) | <http://localhost:8000> |
| Frontend (fichiers statiques servis par NGINX non privilégié) | <http://localhost:5173> |
| Keycloak (développement local) | <http://localhost:8080> |
| Qdrant | réseau interne Compose, sans port public |

Compose exige `KEYCLOAK_ADMIN_PASSWORD` dans le `.env` racine. L'application démarre avec `GROQ_API_KEY` vide. Le chat génératif et la dictée via Groq nécessitent une clé valide, transmise uniquement au backend. Le script crée `student-demo` et `admin-demo`, assigne leurs rôles et place leurs mots de passe aléatoires dans `.keycloak-demo-users` (ignoré par Git, mode 600). Keycloak utilise `start-dev` et sa base locale pour la démonstration. Un déploiement partagé exige HTTPS et une base persistante adaptée.

La page de connexion est personnalisée dans `keycloak/themes/mourchid/login/` et occupe toute la fenêtre : formulaire centré à gauche et photo de campus à droite, chacun sur 50 % de la largeur. La photo couvre sa section sans déformation. Sur mobile, le formulaire prend toute la largeur et la photo est masquée. La page ne défile pas ; si la fenêtre est très basse, le formulaire peut défiler dans sa section pour rester accessible. Le thème est monté dans le conteneur Keycloak. Après une modification du thème, relancer `docker compose up -d --force-recreate keycloak`, puis `cd backend && uv run python -m app.scripts.bootstrap_keycloak` pour appliquer aussi le thème à un realm déjà existant (l'import initial ne réécrit pas un realm persistant).

Le frontend ouvre directement la connexion Keycloak. Après authentification, il lit le rôle du jeton d'accès et affiche la plateforme sans écran de connexion intermédiaire. Le backend vérifie séparément chaque jeton et ses rôles avant d'autoriser les requêtes API.

Le Dockerfile backend installe les dépendances avec `uv sync --locked --no-dev` dans une étape de construction ; l'image finale ne contient ni `build-essential` ni le binaire `uv`. Le frontend est compilé avec Vite, puis servi par NGINX non privilégié sur le port interne 8080. Compose expose toujours le port local 5173.

Les variables publiques `VITE_API_BASE_URL`, `VITE_KEYCLOAK_URL`, `VITE_KEYCLOAK_REALM` et `VITE_KEYCLOAK_CLIENT_ID` sont prises en compte **pendant la construction** du frontend Docker. Après leur modification dans le `.env` racine, reconstruire le service avec `docker compose up --build -d frontend`. Elles ne doivent pas contenir de secrets.

---

## API REST

| Méthode | Endpoint | Description |
|---------|----------|-------------|
| `POST` | `/api/chat` | Chat RAG agentic (réponse, `queryType`, citations, `confidenceScore`, `workflowTrace`, `model`, `sourcePolicy`). |
| `GET` | `/api/chat/history` | Dernière conversation du compte, ou conversation choisie avec `?conversationId=...`. |
| `DELETE` | `/api/chat/history/{conversation_id}` | Supprimer une conversation du compte. |
| `DELETE` | `/api/chat/history` | Supprimer toutes les conversations du compte connecté. |
| `POST` | `/api/documents/upload` | Upload d'un fichier. |
| `GET`  | `/api/documents` | Liste + métadonnées + `chunkCount`. |
| `POST` | `/api/documents/index` | Indexation / réindexation. |
| `DELETE` | `/api/documents/{documentId}` | Suppression d'un document. |
| `GET`  | `/api/workflow/trace/{conversationId}` | Trace persistée d'une conversation. |
| `POST` | `/api/quiz` | Génération d’un quiz concours par filière/difficulté (LLM). |
| `POST` | `/api/summarize` | Résumé structuré. |
| `POST` | `/api/transcribe` | Transcription vocale (Groq par défaut, Whisper local en option). |
| `GET`  | `/api/health` | État LLM / base vectorielle / modèle d'embedding. |
| `GET`  | `/api/stats/dashboard` | Indicateurs pour le dashboard UI. |

---

## Modèles recommandés

- **Embeddings** : `intfloat/multilingual-e5-base` (défaut), `BAAI/bge-m3`, `sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2`.
- **LLM (Groq)** : `openai/gpt-oss-20b` par défaut ; vérifier les modèles disponibles dans la console Groq avant tout changement.
- **Reranker** (optionnel) : `cross-encoder/ms-marco-MiniLM-L-6-v2` (`RERANKER_ENABLED=true`).

---

## Tests

```bash
cd backend
uv run pytest
```

Les noms de tests respectent la convention : préfixe `test_` puis **camelCase**, par exemple `test_chatService_returnsOkWithMockedGraph`.

---

## Limites & éthique

- **Pas d'invention d'articles** : prompts FR + nœud de **vérification** + message de repli si échec.
- **Corpus démo** : à remplacer / enrichir par des textes officiels **vérifiables** avant toute utilisation réelle.
- **Confidentialité** : seules des données fictives ou explicitement autorisées doivent être envoyées à Groq, y compris les enregistrements vocaux. La clé API reste côté serveur.
- **Arabe** : champs `language` / métadonnées déjà prévus ; UI principale en **français** pour cette version.

---

## Dépannage

| Problème | Piste |
|----------|-------|
| `uv sync` ou `uv lock` échoue | Désactivez temporairement `HTTP_PROXY` / `HTTPS_PROXY`, ou configurez uv (`UV_HTTP_TIMEOUT`, miroir PyPI). |
| Premier lancement lent | Téléchargement des poids SentenceTransformers + construction de la collection Qdrant. |
| Groq 401/403 | Vérifiez `GROQ_API_KEY` côté backend et le modèle autorisé par votre compte. |
| Groq 429 | Attendez la remise à zéro du quota Groq ou réduisez le rythme des tests. |
| `externally-managed-environment` (PEP 668) | uv crée un `.venv` projet — n'installez pas dans le Python système. |
| Images jsDelivr invisibles | Le dépôt doit être **public sur GitHub** et les `screens/*.png` doivent être **commités et poussés** (voir commandes ci-dessous). |
| Cache jsDelivr obsolète | jsDelivr met en cache ~7 jours. Pour forcer : remplacez `@main` par le SHA du commit (`@a1b2c3d`). |
| Bloqueur de pub | Vérifiez qu'aucune extension ne bloque `cdn.jsdelivr.net`. |

### LangGraph CLI & `langgraph.json`

Le fichier [`backend/langgraph.json`](backend/langgraph.json) référence `"dependencies": ["."]` : le CLI résout le projet à partir de `pyproject.toml`. Lancez toujours `langgraph dev` via **`uv run`** depuis `backend/`.

---

## Publier sur GitHub (activer les images jsDelivr)

Les images du README sont servies via **jsDelivr CDN** (`cdn.jsdelivr.net/gh/…`). Pour qu'elles s'affichent, le dépôt doit être **public sur GitHub** et les captures doivent être poussées. Exécutez ces commandes une seule fois :

```bash
cd /home/douyry/enset-assistant

# 1. Initialiser le dépôt git
git init
git branch -M main

# 2. Créer le dépôt sur GitHub (remplacez le token par le vôtre)
#    Ou créez-le manuellement sur https://github.com/new (nom : mourchid-Enset-Assistant, public)

# 3. Ajouter le remote et pousser
git remote add origin https://github.com/ahmed-douyry/mourchid-Enset-Assistant.git
git add README.md screens/ docs/ frontend/ backend/ docker-compose.yml .env.example .gitignore
git commit -m "feat: initial commit — Mourchid assistant académique ENSET"
git push -u origin main
```

Une fois poussé, les 7 captures apparaissent automatiquement dans le README via :

```
https://cdn.jsdelivr.net/gh/ahmed-douyry/mourchid-Enset-Assistant@main/screens/<fichier>.png
```

---

## Licence

Le backend utilise Groq pour la génération et la transcription par défaut ; l'indexation reste locale. Une clé API Groq est nécessaire avec cette configuration.

Code distribué sous licence **MIT** — voir le fichier `LICENSE` (à compléter selon votre choix final).

---

<div align="center">
  <sub>Conçu avec <code>uv</code>, <code>FastAPI</code>, <code>LangGraph</code>, <code>Qdrant</code>, <code>Ollama</code>, <code>React</code> &amp; <code>Tailwind</code>.</sub>
</div>
