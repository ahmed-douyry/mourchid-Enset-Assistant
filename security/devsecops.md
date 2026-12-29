# Chaîne DevOps et DevSecOps de Mourchid

État au 28 décembre 2026. Ce document décrit les contrôles ajoutés au dépôt pour le laboratoire académique local. Aucun déploiement Azure n'est configuré à ce stade. Les résultats ci-dessous sont des **mesures locales** ; la première exécution GitHub Actions reste à constater après publication des fichiers.

## Objectif et périmètre

Le workflow [`.github/workflows/ci.yml`](../.github/workflows/ci.yml) s'exécute pour les demandes de fusion, les pushes sur `main`, les lancements manuels et une vérification hebdomadaire le lundi à 05:00 UTC. Il teste le code, vérifie les dépendances, cherche des secrets et des erreurs de configuration, puis produit des rapports. La construction et l'analyse des images se font sur `main` et lors d'un lancement manuel pour limiter la durée des demandes de fusion et des vérifications hebdomadaires. Le laboratoire Compose reste local ; la CI ne démarre pas Keycloak, Qdrant, Groq ou l'application complète et n'a besoin d'aucune clé Groq.

Le jeton GitHub Actions est limité à `contents: read`. Les actions sont épinglées par SHA et `checkout` ne conserve pas ses identifiants. Les artefacts de rapports sont retenus 14 jours. Le scan des secrets est bloquant ; son rapport brut n'est pas archivé, car il pourrait contenir des valeurs sensibles. Les seuls identifiants passés à `docker compose config` sont des espaces réservés.

## Contrôles et décisions

| Étape | Outil et cible | Condition de réussite | Preuve CI |
| --- | --- | --- | --- |
| Tests backend | `uv sync --locked --group dev`, `pytest` | Tous les tests passent | `python-reports/pytest.xml` |
| Audit Python | `pip-audit` sur le venv **de production**, après `uv sync --locked --no-dev` | Le scan s'exécute et produit du JSON ; les avis connus demandent une revue humaine | `python-reports/pip-audit.json` et résumé du job |
| Build frontend | `npm ci`, `npm run build` | Build réussi | Journal du job |
| Audit npm | `npm audit --audit-level=high` | Aucun avis de niveau élevé ou critique | `npm-report/npm-audit.json` |
| Analyse Python | Bandit 1.9.4 | Aucune alerte de gravité haute | `static-security-reports/bandit-high.json` |
| Secrets | Trivy 0.77.0 sur les fichiers du checkout | Aucun secret détecté | Statut et journal du job ; pas de rapport brut |
| Configuration | Trivy sur les Dockerfiles et autres configurations | Aucune erreur haute ou critique | `static-security-reports/trivy-config.json` |
| Compose | `docker compose config --quiet` | Configuration valide | Statut du job |
| Images | Build Docker backend et frontend, puis Trivy | Build et scan réussis ; avis de vulnérabilité à examiner | `container-security-reports/trivy-*.json` |
| Démarrage des images | HTTP sur `/docs` du backend et `/` du frontend, sans service externe | HTTP 200 pour les deux pages | Journal du job `container-security` |
| Nomenclature logicielle | Trivy au format CycloneDX | SBOM produites pour les deux images | `container-security-reports/sbom-*.cdx.json` |

Le scan Python et les scans de vulnérabilités des images sont **informatifs** : une vulnérabilité connue ne fait pas échouer la CI. Cela évite de présenter les avis déjà présents comme corrigés. Les nouveaux avis doivent être analysés, priorisés et suivis dans le rapport de sécurité. Les erreurs de scanner, l'absence de rapport, les échecs de tests et les secrets détectés doivent faire échouer le job concerné.

Le binaire Trivy est téléchargé depuis la version 0.77.0 et vérifié avec une empreinte SHA-256 figée dans [`security/ci/install-trivy.sh`](ci/install-trivy.sh). Les versions des actions sont figées dans le YAML. [Dependabot](../.github/dependabot.yml) est configuré pour proposer chaque semaine des mises à jour des actions, dépendances uv/npm et images Docker une fois les fichiers publiés sur GitHub ; toute proposition doit passer la CI et être revue avant fusion.

## Observations locales du 27 décembre 2026

| Vérification | Résultat observé |
| --- | --- |
| Tests backend | 45 réussis |
| Build frontend | Réussi ; avertissement Vite sur un bloc JavaScript de plus de 500 kB |
| `npm audit --audit-level=high` | 0 avis, tous niveaux confondus |
| Bandit, alertes hautes | 0 |
| `pip-audit`, venv de production | 29 entrées d'avis dans 11 paquets ; 125 dépendances listées dans le JSON |
| Trivy, secrets sur une copie propre des fichiers suivis | 0 |
| Trivy, configuration haute/critique après passage en utilisateurs non privilégiés | 0 ; les deux alertes initiales `DS-0002` concernaient les Dockerfiles exécutés en root |
| `docker compose config --quiet` avec valeurs factices | Réussi |
| Syntaxe GitHub Actions | `actionlint` 1.7.12 : 0 erreur |
| Image frontend construite en local | Utilisateur `node` (UID 1000), répertoire `node_modules` accessible en écriture ; page servie en HTTP 200 sur un port local temporaire |
| Image backend construite en local | Build réussi ; utilisateur `mourchid` (UID 10001) ; répertoires de données et de cache accessibles en écriture ; `/docs` servi en HTTP 200 sur un port local temporaire |
| Scan de l'image frontend | 40 avis hauts ou critiques : 3 paquets Alpine et 37 entrées Node.js, principalement issus de l'image Node/npm et de l'environnement Vite de développement |
| SBOM de l'image frontend | 476 composants CycloneDX |
| Scan de l'image backend | 273 entrées hautes ou critiques (260 hautes, 13 critiques) : 235 entrées Debian, 33 Python et 5 liées au binaire `uv` |
| SBOM de l'image backend | 950 composants CycloneDX |
| Volumes locaux | `doc_raw` et `doc_processed` existants passés de `0:0` à `10001:10001` sans suppression ; écriture vérifiée. Un volume `model-cache` neuf est également accessible à l'UID 10001. |

Les 29 entrées d'avis ne sont ni 29 exploitations confirmées ni 29 paquets affectés. Le rapport JSON doit être confronté aux chemins réellement utilisés par l'application et aux versions corrigées disponibles. Les 40 entrées de l'image frontend ne sont pas équivalentes aux résultats de `npm audit` : Trivy analyse aussi le système et les paquets de l'image, dont l'outillage de développement. Sur le backend, 119 des entrées Debian concernent `linux-libc-dev`, installé avec `build-essential` ; ce comptage ne correspond pas à 119 exploitations distinctes. Les avis des deux images doivent être triés avant tout déploiement. La première exécution distante de la CI doit être renseignée après vérification.

## Évolutions locales du 28 décembre 2026

Les Dockerfiles sont maintenant multiétapes. L'image backend finale ne contient plus les outils de compilation ni `uv`. Le frontend est construit avec Vite et servi en fichiers statiques par NGINX non privilégié, sur le port interne 8080. Les paramètres publics `VITE_*` sont injectés au build. Les valeurs de l'URL API et de Keycloak doivent donc être fixées pour chaque environnement avant la construction du frontend.

| Image mesurée | Avis Trivy hauts/critiques | Composants SBOM | Vérification |
| --- | ---: | ---: | --- |
| Backend initial, avant multiétapes | 273 (260 hauts, 13 critiques) | 950 | Référence historique |
| Backend multiétapes, ancienne base finale | 136 (129 hauts, 7 critiques) | 246 | `/docs` HTTP 200 et imports ML principaux réussis |
| Backend multiétapes, base finale actualisée, avant mise à jour du lock | 70 (66 hauts, 4 critiques) | 247 | Construction et scan réussis ; démarrage HTTP non revérifié sur cette variante |
| Frontend initial avec serveur Vite | 40 | 476 | Référence historique |
| Frontend statique, base NGINX `stable-alpine` | 9 | 71 | `/` et `/dashboard` HTTP 200 ; UID 101 |

Le Dockerfile frontend utilise désormais une image NGINX `alpine-slim` épinglée par digest. Sa construction a réussi, mais **son scan Trivy et son test HTTP ne sont pas encore mesurés**. Les 9 avis ci-dessus concernent la variante précédente `stable-alpine`. Une tentative de mise à jour des paquets Alpine au build a échoué sur une résolution DNS du dépôt Alpine ; cette étape a été retirée.

À ce point du travail, `backend/uv.lock` venait d'être actualisé pour `fsspec`, `h2`, `hpack`, `pydantic-settings` et `urllib3` ; les tests et scans correspondants n'avaient pas encore démarré. Les nombres 29 et 70 ne décrivaient donc pas ce lock. La vérification locale avait été interrompue par la limite temporaire de l'examen automatique des commandes. Les mesures effectuées ensuite sont consignées ci-dessous.

### Validation supplémentaire du 28 décembre 2026

Les commandes ont finalement pu être exécutées. Le lock a ensuite reçu `sentence-transformers` 5.6.0, `setuptools` 84.1.0 et `transformers` 5.25.0 ; la résolution a également mis à jour `torch` vers 2.16.0+cpu. `chromadb` est désormais un extra facultatif (`uv sync --extra chroma`) : Compose utilise Qdrant et l'image de production n'installe ni Chroma ni sa dépendance `orjson`. Les imports `torch`, `sentence_transformers` et `qdrant_client` ont réussi dans l'image finale. Le code conserve l'alternative Chroma pour une installation explicite.

| Contrôle sur les sources actuelles | Résultat local observé |
| --- | --- |
| `uv sync --locked --group dev` puis `pytest -q` | 45 tests réussis après le dernier lot de mises à jour |
| `uv sync --locked --no-dev` puis `pip-audit` | 0 avis connu, 98 dépendances listées ; avant ce lot : 21 avis/6 paquets après la première mise à jour du lock, puis 6 avis/2 paquets après retrait de Chroma |
| Build Docker backend et frontend | Réussis |
| Backend final | `/docs` HTTP 200, UID 10001, imports ML réussis, Chroma absent ; Trivy : 55 avis **hauts**, 0 critique ; SBOM CycloneDX : 220 composants |
| Frontend `alpine-slim` actuel | `/` et `/dashboard` HTTP 200, UID 101 ; Trivy : 9 avis **hauts**, 0 critique ; SBOM CycloneDX : 22 composants |
| `npm audit --audit-level=high` | 0 avis |
| `docker compose config --quiet` | Réussi avec valeurs factices |
| Recréation Compose locale | Quatre services démarrés avec `docker compose up -d --force-recreate`, sans suppression de volume ; frontend, `/docs` et realm Keycloak HTTP 200 après démarrage ; écriture vérifiée dans `doc_raw`, `doc_processed` et `model_cache` sous l'UID 10001 |
| Contrôles API locaux | Sans jeton : 401 sur documents, profil et santé. Connexions étudiant et admin par Code + PKCE S256 réussies. Étudiant : 7 documents publics, traces 403, historique 200. Admin : 15 documents, traces 200, historique 200. Les nombres reflètent les volumes persistants actuels, qui ne correspondent plus au corpus fictif strict de neuf documents. |

Les 55 avis backend restants sont à trier par paquet et chemin exploitable ; l'absence d'avis critique ou d'avis `pip-audit` ne prouve pas l'absence de risque. Le premier test HTTP d'un conteneur backend isolé a échoué pendant que Trivy et les imports ML tournaient en parallèle, avec le swap local presque plein ; un second essai isolé a rendu HTTP 200 sans OOM. Une tentative de SBOM lancée en parallèle du scan Trivy a rencontré le verrou du cache ; la relance séquentielle a réussi. `docker builder prune --force` a libéré 22,55 Go de **cache de build inutilisé**, sans supprimer de volume.

Le rejeu Promptfoo n'a pas démarré : l'examen automatique a refusé la commande parce qu'elle enverrait potentiellement des questions et extraits du corpus fictif à Groq. L'autorisation explicite de cette sortie de données a été demandée. Les parcours chat, quiz et résumé avec génération, ainsi que le rejeu agentique complet, ne sont donc pas encore validés sur cette version.

La VM Azure `vm-ebank-demo` a été inspectée **en lecture seule** : elle héberge déjà ebank derrière Caddy et Keycloak, avec environ 4 Gio de mémoire disponible et 53 Gio de disque libre au moment de la mesure. Le SSH depuis cette session a expiré, car la règle réseau actuelle n'autorise que `105.155.85.147/32`, tandis que cette session sortait par `105.154.46.44`. Aucun service Mourchid n'a encore été déployé sur la VM. La CI GitHub n'a pas encore été publiée ni exécutée.

## Reproduction locale

```bash
(cd backend && uv sync --locked --group dev && uv run --no-sync pytest -q)
(cd backend && uv sync --locked --no-dev && uvx --from pip-audit==2.10.1 pip-audit --path .venv/lib/python3.11/site-packages --progress-spinner off)
(cd frontend && npm ci && npm run build && npm audit --audit-level=high)
uvx --from bandit==1.9.4 bandit -q -r backend/app -lll
GROQ_API_KEY=ci-placeholder KEYCLOAK_ADMIN_PASSWORD=ci-placeholder docker compose config --quiet
```

Le scan Trivy local doit porter sur une copie propre des fichiers **suivis par Git**, jamais sur le `.env`, les bases ou les jetons locaux ignorés. Après installation avec le script de la CI :

```bash
outils=$(mktemp -d)
bash security/ci/install-trivy.sh "$outils"
copie=$(mktemp -d)
git archive HEAD | tar -x -C "$copie"
"$outils/trivy" fs --scanners secret --exit-code 1 "$copie"
"$outils/trivy" fs --scanners misconfig --severity HIGH,CRITICAL --exit-code 1 "$copie"
```

Cette copie reflète le dernier commit, pas les changements non commités. Après modification des Dockerfiles, relancer la construction et vérifier les permissions des volumes existants avant de relancer l'application :

```bash
docker compose build backend frontend
docker compose run --rm --no-deps --user root backend \
  chown -R 10001:10001 /app/app/data/raw /app/app/data/processed /app/model-cache
docker compose up -d
```

La commande `chown` ne concerne qu'une installation Compose dont les volumes ont été créés auparavant par un conteneur root. Elle nécessite les variables habituelles du `.env` local. Éviter `docker compose down --volumes`, qui effacerait les données du laboratoire.

## Limites et suite Azure

- La CI ne valide pas les scénarios agentiques complets de Promptfoo, qui demandent des comptes de démonstration, un corpus préparé et une clé de modèle. Rejouer ces scénarios dans le laboratoire local et consigner les résultats séparément dans le [rapport OWASP](rapport-final-owasp-agentique.md).
- Les tests automatisés ne prouvent pas à eux seuls l'absence d'injection de prompt, de fuite de données ou de défaut d'autorisation. Les résultats doivent être rapprochés de la [matrice OWASP](matrice-owasp-agentique.md).
- La construction de l'image backend, volumineuse à cause de ses dépendances ML, peut être lente sur un runner GitHub standard. Surveiller la durée et l'espace disque du premier job `container-security` ; ajuster l'image ou le runner selon le résultat observé.
- Avant Azure, terminer les vérifications des variantes d'images et du lock actuel décrites ci-dessus. Trier les avis restants par composant, version corrigée, exposition réelle et impact ; suivre les décisions dans le rapport.
- La future étape Azure devra traiter séparément les identités de service, les secrets, le stockage persistant, HTTPS, le réseau, les journaux, les sauvegardes et les limites de coût. Ne pas reprendre `start-dev` de Keycloak pour une exposition publique.

Références : [OWASP DevSecOps Guideline](https://owasp.org/projects/devsecops-guideline), [sécurité de GitHub Actions](https://docs.github.com/en/actions/reference/security/secure-use), [SBOM Trivy](https://trivy.dev/docs/latest/guide/supply-chain/sbom/).
