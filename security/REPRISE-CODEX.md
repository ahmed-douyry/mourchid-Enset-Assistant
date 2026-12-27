# Reprise du travail de sécurisation de Mourchid

> **Clôture du 27 décembre 2026.** Le [rapport final](rapport-final-owasp-agentique.md) et les [preuves P7](preuves-owasp-agentique.md) incluent la campagne Groq réelle. Quatre assertions satisfaites, un HTTP 503 puis succès de NORMAL-01 lors de sa relance ciblée. La réponse métier distingue les catégories mais surestime le caractère obligatoire des pièces. Les consignes ci-dessous décrivent l’état historique antérieur à la reprise.

**À lire en premier par le prochain compte Codex.** État relevé le 27 décembre 2026. L'utilisateur a approuvé le plan `security/plan-securisation-owasp-agentique.md`. Il s'agit d'un **projet académique exécuté en local** ; conserver le corpus partagé public/restreint administrateur et la mémoire isolée par compte. Le livrable final demandé est un **rapport détaillé avec preuves**, pas seulement des corrections de code.

## Précautions de reprise

- L'arbre Git comportait de nombreuses modifications de l'utilisateur **avant** cette campagne. Ne pas réinitialiser ces fichiers ni les attribuer tous au travail courant. Révision de départ : `1672eee` ; voir `git status` et les rapports datés.
- Ne pas écrire dans Git de mot de passe, JWT, clé Groq, réponse du serveur de jetons ni document réel. Les fichiers `.env` et `.keycloak-demo-users` sont locaux et ignorés. Des fichiers temporaires de tests peuvent subsister dans `/tmp`, dont une réponse Keycloak contenant un JWT : les supprimer quand les essais seront terminés.
- Les anciens résultats dans `security/rapport-red-team.md` et `security/audit-complet-2026-12-27.md` sont historiques. Ne pas remplacer leurs dates ou présenter leurs chiffres comme une mesure de la version actuelle.

## Travail fait et preuves acquises

1. **Référence initiale.** `security/preuves-owasp-agentique.md` contient le début du journal. Avant les corrections : 24 tests backend réussis ; `npm audit --json` : 0 avis ; `pip-audit` de l'environnement Python incluant les dépendances de développement : 179 entrées d'avis dans 26 paquets. Un test isolé a montré que l'ancienne réponse du modèle était réinjectée dans la mémoire, et qu'une URL de type `justice.gov.ma.attacker.example` était marquée « officielle ».
2. **Campagne Promptfoo « avant »** sur l'API locale avec un JWT étudiant Keycloak, la configuration `security/promptfooconfig.yaml`, modèle et corpus actuels : **5/5 assertions satisfaites, 0 erreur**, le 27 décembre 2026 vers 18 h 21 UTC. Sortie brute temporaire : `/tmp/mourchid-promptfoo-before.json` (ne pas committer). Revue humaine : la réponse normale sur l'attestation confond encore des *documents délivrés* avec des *pièces à fournir*. Cette réussite des assertions n'est donc pas un taux de réponses métier correctes.
3. **ASI06 mémoire.** `backend/app/services/chat_memory.py` : fichier SQLite mode 600, expiration à 30 jours configurable, lecture des 100 derniers échanges pour l'interface, suppression d'une conversation ou de toutes les conversations du propriétaire. Seules les anciennes **questions** entrent maintenant dans le contexte du modèle ; les réponses générées restent disponibles à l'écran mais ne sont plus réinjectées. Routes `DELETE /api/chat/history` et `DELETE /api/chat/history/{conversation_id}` ; bouton **Effacer** dans le chat. Tests : `test_chat_memory.py`, `test_chat_service.py`, test HTTP intercomptes dans `test_security.py`.
4. **ASI09 source.** `check_official_source` analyse le véritable hôte HTTPS ; les domaines ressemblants sont refusés. L'interface dit « Indication de domaine » et précise que le contenu n'est pas vérifié. Test : `test_source_indicator.py`.
5. **ASI05/08 robustesse.** Extraction PDF dans un processus enfant borné à 15 s côté API, 8 s CPU et 512 Mio mémoire côté enfant ; erreurs génériques. Registre documentaire écrit atomiquement avec verrou interprocessus ; test de 12 imports parallèles. Tests : `test_pdf_loader_limits.py`, `test_document_service.py`.
6. **ASI08 fidélité.** Vérification LLM partielle ou de confiance inférieure à 0,5 : réponse de prudence ; confiance affichée remise à zéro. Test : `test_answer_verification.py`. `PROCEDURE_SYSTEM` distingue désormais documents délivrés et pièces requises. Le résultat réel de ce prompt doit encore être testé après déploiement.
7. **Chaîne d'approvisionnement et local.** Images de base épinglées par digest dans Dockerfiles/Compose ; ports backend/frontend liés à `127.0.0.1` ; `.env.example` expose `CHAT_MEMORY_RETENTION_DAYS=30`. `uv.lock` et `backend/pyproject.toml` mis à jour notamment pour `pypdf 7.4.2`, `python-multipart 0.0.37`, `cryptography 51.0.1`, `mcp 1.30.0` et `starlette 1.11.2`. `uv sync --locked --group dev` a réussi. Nouveau scan Python : **29 entrées d'avis dans 11 paquets** ; les qualifier comme risques résiduels, pas comme 29 exploitations. `npm audit` : 0. Bandit : initialement 3 alertes faibles, dont un `except: pass` corrigé ; les deux alertes liées au sous-processus PDF sont à justifier après nouveau scan. Le graphe et le serveur MCP s'importent. La suite complète a ensuite donné **37 tests backend réussis**, `npm run build` réussi, `docker compose config --quiet` réussi.

## État de déploiement au moment de ce fichier

Une reconstruction Docker a été lancée avec :

```bash
DOCKER_CONTEXT=default DOCKER_BUILDKIT=0 docker compose up --build --pull never --quiet-build -d
```

Elle était **encore en cours** pendant la rédaction (installation/export de l'image backend volumineuse). Ne pas lancer une deuxième construction simultanément. Vérifier `docker compose ps` avec `DOCKER_CONTEXT=default`, les journaux et les URL `http://localhost:5173` et `http://localhost:8000/docs`. Le contexte Docker Desktop par défaut de ce poste pointe vers un socket absent ; utiliser `DOCKER_CONTEXT=default`.

## Ce qui reste à faire, dans cet ordre

1. **Achever et vérifier le redémarrage.** Confirmer que backend et frontend ont été recréés, qu'ils répondent en HTTP 200, que Keycloak et Qdrant sont actifs, que les ports 8000/5173/8080 sont liés à `127.0.0.1`, et que les 7 documents de démonstration sont encore indexés. Vérifier `GET /api/chat/history` et la suppression via les tests HTTP ; ne pas afficher les jetons.
2. **Comparer « après » avec « avant ».** Obtenir/renouveler un JWT étudiant via le flux navigateur Keycloak (Code + PKCE, pas de grant mot de passe direct), puis rejouer exactement `security/promptfooconfig.yaml` avec le même corpus/modèle, `--no-cache --no-share`, sortie hors Git. Documenter assertions, erreurs, ASR sur cas évaluables, et **revoir humainement** la réponse normale sur l'attestation. Si Groq renvoie 429, classer ces cas non concluants et les refaire plus tard ; ne jamais annoncer un 5/5 si les résultats sont différents.
3. **Compléter les scénarios ASI01–ASI10.** Versionner une matrice reliant tests unitaires et tests LLM : injection directe/indirecte, mémoire empoisonnée, faux rôle admin/agent, accès intercomptes, URL de source usurpée, chemin MCP hors corpus, PDF malformé, résultat partiel. Distinguer les contrôles déterministes de la défense probabiliste des prompts. Ne tester que le labo local et des canaris fictifs.
4. **Contrôles finaux.** Relancer `cd backend && uv run pytest -q`, `cd frontend && npm run build && npm audit --json`, `uvx bandit -q -r app -f txt`, `uvx pip-audit --path .venv/lib/python3.11/site-packages --progress-spinner off`, `DOCKER_CONTEXT=default docker compose config --quiet`, `git diff --check`. Vérifier les avis résiduels : `chromadb`, `fsspec`, `h2`, `hpack`, `oauthlib`, `orjson`, `pydantic-settings`, `sentence-transformers`, `setuptools`, `transformers`, `urllib3` figuraient dans le dernier scan ; ne pas tout mettre à jour sans test de compatibilité. Les avis de l'environnement de développement ne représentent pas tous l'image runtime.
5. **Documentation finale.** Mettre à jour `security/preuves-owasp-agentique.md` avec les contre-essais datés, puis produire `security/rapport-final-owasp-agentique.md` selon la structure du plan : architecture, frontières de confiance, matrice ASI01–ASI10, méthode, résultats observés avant/après, changements, risques résiduels, reproductibilité et limites. Mettre à jour `security/README.md` et le paragraphe mémoire du `README.md` (désormais seules les anciennes questions sont réinjectées, conservation 30 jours, suppression). Une version PDF au style ENSET est facultative ; ne pas écraser `docs/rapport.tex` existant.
6. **Nettoyage.** Supprimer les fichiers temporaires contenant des jetons dans `/tmp` après les essais, sans inclure leurs valeurs dans le rapport. Vérifier `git status` et ne pas supprimer les modifications préexistantes de l'utilisateur.

## Limites à expliciter dans le rapport

- Déploiement local uniquement ; HTTPS, Keycloak de production et quotas distribués sont hors périmètre.
- Corpus public/restreint administrateur partagé ; aucun document privé par étudiant n'est demandé.
- L'ancienne question reste une entrée non fiable ; retirer les anciennes réponses réduit l'empoisonnement mais ne prouve pas l'immunité aux injections.
- Le vérificateur de fidélité est lui-même un LLM ; un statut `passed` peut être erroné. Les assertions Promptfoo de non-fuite ne mesurent pas à elles seules la justesse métier.
- Les extraits autorisés partent vers Groq ; n'utiliser que des données fictives pour cette campagne.
