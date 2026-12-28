# Captures du laboratoire local avant Azure

Captures réalisées le 27 décembre 2026 avec Playwright CLI, dans un navigateur de 1440 × 900 pixels. Les sessions étudiant et administrateur utilisaient deux contextes séparés. Les mots de passe et les jetons ne figurent dans aucune capture. Le corpus et les comptes sont ceux de la démonstration locale.

| Fichier | Vue observée | Ce que montre la capture |
| --- | --- | --- |
| [01 — Connexion Keycloak](../output/playwright/01-connexion-keycloak.png) | Formulaire avant saisie | Page de connexion du realm Mourchid, sans identifiants affichés |
| [02 — Accueil étudiant](../output/playwright/02-accueil-etudiant.png) | Accueil | Interface disponible après authentification étudiant |
| [03 — Chat étudiant](../output/playwright/03-chat-etudiant.png) | Nouvelle conversation | Saisie et niveaux de réponse, sans historique personnel |
| [04 — Documents étudiant](../output/playwright/04-documents-etudiant.png) | Bibliothèque | Sept documents publics visibles ; aucun outil d'import ou de suppression |
| [05 — Tableau de bord](../output/playwright/05-tableau-de-bord.png) | Statistiques | Indicateurs et état technique rendus par l'interface |
| [06 — Quiz](../output/playwright/06-quiz.png) | Choix d'une filière | Formulaire avant génération ; aucun appel au modèle |
| [07 — Résumé](../output/playwright/07-resume-documents.png) | Formulaire | Zone de texte avant génération ; aucun document sensible transmis |
| [08 — Documents administrateur](../output/playwright/08-documents-admin.png) | Gestion du corpus | Import, visibilité public/restreint, réindexation et liste de quinze documents |
| [09 — Workflow administrateur](../output/playwright/09-workflow-admin.png) | Liste des traces | Accès admin à la supervision sans contenu des conversations |
| [10 — API FastAPI](../output/playwright/10-api-fastapi.png) | Swagger UI | Backend démarré et routes API publiées |

La différence entre les captures 04 et 08 illustre les droits visibles dans l'interface. Elle ne remplace pas les tests d'autorisation côté API décrits dans le [rapport OWASP agentique](rapport-final-owasp-agentique.md). Les captures de formulaires ne prouvent pas que les générations par modèle réussissent. Les résultats des scans et tests sont consignés séparément dans le [suivi DevSecOps](devsecops.md).

Aucune capture de GitHub Actions n'est présentée comme une exécution réussie : le workflow est encore local dans l'arbre de travail et doit être publié sur GitHub pour produire une exécution et ses artefacts. Aucune capture Azure n'existe, puisque le déploiement est reporté.
