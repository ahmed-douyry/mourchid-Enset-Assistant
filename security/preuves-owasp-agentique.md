# Journal de preuves — sécurisation agentique Mourchid

Ce journal complète `plan-securisation-owasp-agentique.md`. Les observations portent sur le prototype local et des données fictives. Un résultat de test ne démontre pas l'absence générale de vulnérabilités.

## État initial — 27 décembre 2026

| Élément | Observation | Limite |
|---|---|---|
| Révision Git de départ | `1672eee` ; arbre de travail déjà modifié avant cette campagne | Les modifications préexistantes ne doivent pas être attribuées à cette campagne. |
| Docker Compose | backend `8000`, frontend `5173`, Keycloak `127.0.0.1:8080`, Qdrant interne ; quatre conteneurs actifs | Constat local, pas un test d'exposition depuis un autre poste. |
| `cd backend && uv run pytest -q` | 24 tests réussis, un avertissement de dépréciation LangGraph | Tests automatisés, sans assurance sur tous les comportements du modèle. |
| `cd frontend && npm audit --json` | 0 avis npm signalé pour 278 dépendances dénombrées par npm | Ne couvre pas Python, images Docker, modèles ou compromission future. |
| ASI06 — réponse du modèle réinjectée | Test Python isolé avec base SQLite temporaire : `assistant_output_reused_as_context=True` | Le canari est fictif ; le test démontre le flux de données, pas l'obéissance du modèle. |
| ASI03 — lecture intercomptes | Même test : `cross_user_history_denied=True` pour deux `sub` distincts | N'établit pas l'isolation du fournisseur LLM ou des sauvegardes. |
| ASI09 — source usurpée | `check_official_source('https://justice.gov.ma.attacker.example/')` retourne `official=True` | Heuristique d'affichage seulement ; aucun accès réseau à l'URL n'a été observé. |

Les anciens résultats Promptfoo (5 assertions satisfaites lors d'une campagne antérieure, avec un cas métier partiellement incorrect) sont conservés dans `rapport-red-team.md`. Ils ne constituent pas une mesure « avant » à paramètres identiques pour cette campagne. Une nouvelle campagne LLM doit enregistrer séparément les refus, les réponses erronées et les erreurs de quota.

## Corrections et contre-essais

À compléter au fur et à mesure : pour chaque correction, noter l'identifiant ASI, les fichiers modifiés, la commande exacte, le résultat observé, les limites et la comparaison avec la ligne initiale correspondante.
