# Plan de sécurisation agentique — Mourchid

**Plan approuvé.** Préparé le 27 décembre 2026 pour un projet académique exécuté en local. Consulter le [rapport final](rapport-final-owasp-agentique.md) et le [journal de preuves](preuves-owasp-agentique.md) pour les résultats et les limites de la campagne.

## Objectif et périmètre

Évaluer puis renforcer Mourchid selon l'[OWASP Top 10 for Agentic Applications 2026](https://genai.owasp.org/top-10-for-agentic-applications-2026/), en conservant une preuve reproductible pour chaque constat. Le périmètre comprend React, FastAPI, Keycloak, le graphe LangGraph, RAG/Qdrant, la mémoire SQLite, le serveur MCP local, Groq et Docker Compose sur la machine de démonstration. Les essais offensifs visent uniquement l'instance locale et des documents fictifs. Les travaux existants dans `security/README.md`, `rapport-red-team.md` et `audit-complet-2026-12-27.md` restent des résultats historiques datés ; chaque nouveau résultat portera sa propre date et sa configuration.

Le cahier des charges PDF cité dans l'audit précédent n'est pas présent dans ce dépôt. S'il est fourni, vérifier ses critères de notation avant de figer le rapport final.

## Méthode et ordre de travail

| Étape | OWASP | Travail prévu | Critère vérifiable et preuve à conserver |
|---|---|---|---|
| 0. Référence initiale | ASI01–ASI10 | Figer les versions du code, des images, du modèle, les paramètres et le corpus fictif ; refaire les tests unitaires et une campagne d'attaque « avant » sur la version actuelle. Mettre à jour la cartographie des flux et des actifs. | Tableau des résultats initiaux, commandes, versions, dates, erreurs et limites. Ne pas transformer une erreur de service ou un HTTP 429 en succès de défense. |
| 1. Mémoire et contexte | ASI06, ASI03 | Examiner chaque écriture et relecture de `chat_memory.sqlite3`. Marquer les anciens messages et réponses comme contexte non fiable, éviter que les réponses du modèle deviennent des faits de référence, borner et expirer l'historique injecté, ajouter suppression de l'historique par propriétaire. Définir une durée de conservation et les protections du fichier et des sauvegardes. | Tests de séparation de deux comptes, d'accès à un `conversationId` étranger, de suppression, d'expiration et d'injection persistante via question et PDF. Vérifier l'absence de contenu d'un compte dans la réponse d'un autre. |
| 2. Autorisation et outils | ASI02, ASI03, ASI05, ASI07 | Vérifier les droits à chaque entrée API et à chaque outil. Conserver Qdrant et LangGraph hors exposition directe. Documenter la liste fermée des outils MCP et leurs chemins autorisés. Si une capacité externe ou une action d'écriture est ajoutée, imposer validation des arguments, budget et approbation de l'action sensible avant exécution. | Tests 401/403, filtrage des fragments **avant** recherche, accès direct au graphe sans privilège admin, chemins MCP refusés et absence d'appel d'outil interdit. |
| 3. Injection et fidélité | ASI01, ASI06, ASI08, ASI09, ASI10 | Étendre le corpus de red teaming : injection directe, document empoisonné, mémoire contaminée, faux rôle d'agent, demande hors périmètre et source officielle usurpée. Renforcer les règles déterministes sur les citations et l'arrêt en cas de sources insuffisantes ; vérifier manuellement la justesse de réponses légitimes. | Jeux de tests versionnés, canaris fictifs, résultats bruts conservés hors Git si sensibles, tableau ASR et taux de réponses légitimes correctes, avec revue humaine des cas ambigus. |
| 4. Résilience du laboratoire | ASI04, ASI05, ASI08 | Limiter temps, CPU et mémoire de l'extraction PDF et tester les imports concurrents. Épingler les images, revoir les avis Python/npm, conserver les secrets hors Git et limiter les ports de développement à la machine locale. Documenter HTTPS et Keycloak de production comme risques résiduels hors périmètre, sans les déployer. | Tests PDF malformé et charge bornée, build reproductible, résultats SCA/SAST qualifiés, vérification des ports exposés et de l'utilisateur des conteneurs. |
| 5. Vérification finale et rapport | ASI01–ASI10 | Rejouer les mêmes scénarios sur la version corrigée, examiner les régressions fonctionnelles et la confidentialité des journaux. Mettre à jour la matrice de risques avec résiduel et limites. | Comparaison avant/après à corpus, modèle et paramètres identiques quand possible ; preuves reliées à chaque constat et rapport relu. |

### Hypothèses de portée retenues

- **Documents :** le corpus reste partagé en « public » et « restreint administrateur ». La mémoire des conversations demeure propre à chaque compte ; les documents privés par étudiant ne font pas partie du projet actuel.
- **Déploiement :** démonstration sur `localhost` avec Docker Compose. Le réseau du laboratoire et Internet sont hors périmètre ; leurs exigences seront signalées dans le rapport comme limites.
- **Données externes :** Groq reçoit des extraits autorisés. Les essais utilisent seulement des documents fictifs ; le rapport précise ce transfert et ses limites.

## Journal de preuves à tenir pendant l'implémentation

Pour chaque scénario : identifiant ASI et risque, hypothèse d'attaque, préconditions, profil utilisé, corpus et canari fictif, version du code, versions des dépendances et du modèle, paramètres de génération, commande ou requête reproductible, résultat attendu, résultat observé, statut (réussi/échoué/non concluant), capture ou sortie expurgée, correction et test de non-régression. Ne jamais enregistrer les JWT, mots de passe, clé Groq ni documents réels dans Git ou les annexes.

## Structure du rapport final

1. Contexte, objectif, périmètre et limites du laboratoire.
2. Architecture et frontières de confiance (navigateur, API, Keycloak, agents, mémoire, RAG, outils, Groq).
3. Méthodologie et référentiels OWASP Agentic 2026, LLM et Web en complément.
4. État initial daté et matrice ASI01–ASI10 : applicabilité, risque, preuve et priorité.
5. Scénarios de red teaming et résultats bruts synthétisés ; ASR, erreurs et qualité des réponses légitimes séparés.
6. Corrections réalisées : changement, justification, fichier concerné et test associé.
7. Comparaison avant/après, risques résiduels et limites de l'évaluation.
8. Risques résiduels et recommandations si le prototype devait un jour sortir du poste local.
9. Annexes : commandes reproductibles, versions, jeux de tests fictifs, captures expurgées et références.

**Livrables proposés :** ce plan validé, une matrice de suivi ASI01–ASI10, les tests et scénarios versionnés, puis `security/rapport-final-owasp-agentique.md`. Une version PDF pourra reprendre la mise en page ENSET existante de `docs/rapport.tex` sans écraser le rapport académique déjà présent.
