# Travaux à terminer avant Azure

État du 28 décembre 2026. Périmètre : application académique exécutée avec Docker Compose en local. Ce plan n'entraîne aucun déploiement Azure. Les mesures et captures sont dans [DevSecOps](devsecops.md) et le [catalogue des captures](captures-avant-azure.md).

## Priorité 1 — Valider l'arbre de travail actuel

- [x] Relancer `uv sync --locked --group dev` puis `pytest` après la mise à jour de `backend/uv.lock`. Résultat final : 45 tests réussis.
- [x] Relancer `uv sync --locked --no-dev` et `pip-audit` sur l'environnement de production. Résultat final : 0 avis connu ; la progression depuis 29 entrées dans 11 paquets est détaillée dans le rapport DevSecOps.
- [x] Reconstruire les images backend et frontend à partir des Dockerfiles actuels. `/docs`, `/` et `/dashboard` répondent en 200 ; UID 10001 et 101 ; écriture backend vérifiée dans les trois volumes. Imports `torch`, `sentence_transformers` et `qdrant_client` réussis. `chromadb` est maintenant un extra facultatif absent de l'image de production.
- [x] Relancer Trivy et les SBOM sur **ces images finales**. Backend : 55 avis hauts, 0 critique, 220 composants ; frontend `alpine-slim` : 9 avis hauts, 0 critique, 22 composants.
- [ ] Relancer `docker compose config --quiet`, puis recréer les services localement sans supprimer les volumes. Vérifier l'authentification, le chat, les documents, le quiz, le résumé et les autorisations étudiant/admin. Un accès HTTP 200 seul ne prouve pas ces parcours.

**Critère de sortie :** résultats datés et reproductibles pour les sources actuelles, absence de régression fonctionnelle majeure, échecs expliqués et corrigés.

## Priorité 2 — Traiter les vulnérabilités et les contrôles agentiques

- [ ] Trier les 55 avis hauts backend et 9 avis hauts frontend restants : CVE, paquet, version, correctif disponible, présence dans l'image d'exécution, chemin exploitable et décision. Les quatre entrées critiques de l'ancienne image backend ont disparu de l'image finale. Ne pas assimiler le nombre d'entrées à un nombre d'exploitations.
- [x] Tester les mises à jour compatibles de `sentence-transformers`, `setuptools` et `transformers` et retirer `chromadb`/`orjson` de l'installation de production. `pip-audit` ne remonte plus d'avis ; les 45 tests et les scans finaux ont été rejoués. Réexaminer les nouvelles versions et les avis restants lors du tri continu.
- [ ] Rejouer les scénarios Promptfoo et les tests d'autorisation API du [rapport OWASP agentique](rapport-final-owasp-agentique.md) : injection dans les documents RAG, fuite entre utilisateurs, appels d'outils, accès aux traces et documents restreints. Enregistrer entrées, sorties expurgées, résultat et correctifs.
- [ ] Vérifier la rétention et la suppression de la mémoire, des traces et des documents par utilisateur. Confirmer les droits côté backend avec deux comptes distincts ; les captures d'interface servent d'illustration uniquement.

**Critère de sortie :** aucun avis critique exploitable connu sans décision explicite ; tests d'isolation et scénarios agentiques documentés pour la version candidate.

## Priorité 3 — Établir une preuve CI

- [ ] Après publication des changements sur GitHub, lancer le workflow `DevOps et DevSecOps` et archiver son URL, sa date, son commit, ses statuts et ses artefacts. Vérifier que le job Docker termine dans le temps et l'espace disque du runner.
- [ ] Examiner les rapports JSON et SBOM produits par la CI. Une étape informative verte pour `pip-audit` ou Trivy ne signifie pas zéro vulnérabilité.
- [ ] Ajouter au rapport une capture d'écran du workflow exécuté et de son résumé, après une exécution réelle. Ne pas présenter les captures locales comme preuves de CI.

**Critère de sortie :** un commit identifié avec CI réussie ou écarts consignés et résolus.

## Préparation du futur déploiement Azure

Ces choix seront nécessaires lorsque le déploiement sera demandé ; ils ne sont pas configurés ici.

- Choisir l'hébergement et un point d'entrée HTTPS unique. Définir les URL publiques et les paramètres OIDC avant de construire le frontend, car les variables `VITE_*` sont intégrées aux fichiers statiques.
- Passer Keycloak en mode de production avec base persistante, configuration de nom d'hôte, HTTPS, sauvegardes et comptes administrateurs adaptés. Retirer `start-dev` de l'environnement exposé.
- Garder Qdrant, les volumes et les services internes hors d'Internet. Définir stockage durable, sauvegarde et restauration testée pour Keycloak, Qdrant, documents et traces.
- Stocker les secrets hors du dépôt et des images ; prévoir leur rotation. Limiter les identités de service et les accès réseau. Configurer précisément CORS, redirections Keycloak, émetteur et audience des jetons pour les domaines choisis.
- Prévoir des limites partagées si plusieurs instances backend sont déployées : le quota actuellement en mémoire est par processus. Fixer une politique de journaux sans jetons ni contenus sensibles, de rétention, de surveillance et de coûts.
- Vérifier la politique de transfert vers Groq : questions, extraits autorisés et audio de dictée peuvent quitter l'environnement local. Informer les utilisateurs et adapter le corpus de démonstration.

Le rapport final devra distinguer les résultats observés localement, les contrôles prouvés par la CI et les choix Azure encore projetés.
