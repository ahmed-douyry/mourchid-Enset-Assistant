# Déploiement Azure de démonstration

État au 28 décembre 2026. Mourchid tourne sur `vm-ebank-demo` derrière le Caddy et le Keycloak partagés avec eBank.

## Services

- Interface : <https://mourchid.172-160-251-3.sslip.io>
- Keycloak : <https://auth.172-160-251-3.sslip.io/realms/mourchid>
- API : <https://api.mourchid.172-160-251-3.sslip.io>
- Version : commit `6d47e1fae8de5752ab496e49477465200ea9c18a`

La stack utilise le réseau Docker `ebank_app` pour Caddy, Keycloak et le backend. Qdrant et ses volumes de données restent propres à Mourchid. Aucun port Mourchid n'est publié directement sur Internet. Caddy masque `/docs`, `/redoc`, `/openapi.json` et les routes MCP.

## Configuration distante

Le répertoire de déploiement sur la VM est `/opt/ebank/mourchid`. Le fichier `.env` y contient uniquement `GROQ_API_KEY` et doit rester en mode `600`. `.keycloak-demo-users` contient les comptes admin et étudiant en mode `600`. Ces deux fichiers ne doivent pas être ajoutés à Git.

Le realm Azure est produit depuis [`../../keycloak/mourchid-realm.json`](../../keycloak/mourchid-realm.json) par [`prepare_realm.py`](prepare_realm.py). Le script remplace les URL de redirection locales par l'origine publique et conserve le thème de connexion Mourchid.

Le thème `keycloak/themes/mourchid` est copié dans `/opt/ebank/mourchid/themes/mourchid` sur la VM. Le service `keycloak` de `/opt/ebank/compose.yaml` le monte en lecture seule dans `/opt/keycloak/themes/mourchid`. Après la recréation du seul conteneur Keycloak, le realm `mourchid` utilise `loginTheme=mourchid`; le realm eBank conserve son propre thème.

## Contrôles observés

- La connexion navigateur par Authorization Code + PKCE S256 a affiché directement la plateforme.
- Les jetons des deux comptes ont été acceptés par `/api/auth/me` avec leurs rôles attendus.
- L'API a renvoyé 404 sur `/docs` sans authentification.
- Les sept documents publics fournis sont indexés dans le Qdrant isolé de Mourchid.
- Les certificats TLS des trois noms publics sont valides.

## Mise à jour

1. Construire `mourchid-azure-backend:<commit>` depuis le commit ciblé.
2. Construire `mourchid-azure-frontend:<commit>` avec les valeurs `VITE_API_BASE_URL`, `VITE_KEYCLOAK_URL`, `VITE_KEYCLOAK_REALM` et `VITE_KEYCLOAK_CLIENT_ID` d'Azure. Vérifier les URL dans les fichiers générés avant transfert.
3. Transférer les images par `docker save`/`docker load`, puis transférer `compose.yaml` et les fichiers realm adaptés vers `/opt/ebank/mourchid`.
4. Vérifier `docker compose -f compose.yaml config --quiet`, puis lancer `docker compose -f compose.yaml up -d` dans ce répertoire.
5. Pour modifier les routes Caddy, sauvegarder `/opt/ebank/infra/caddy/Caddyfile`, ajouter [`Caddyfile.snippet`](Caddyfile.snippet), valider la configuration puis redémarrer le seul conteneur Caddy afin qu'il lise le fichier monté actualisé.
6. Vérifier les trois URL, les rôles Keycloak et les journaux des conteneurs après chaque mise à jour.

La VM partage ses ressources avec eBank. Les limites actuelles sont 3 Gio pour le backend, 768 Mio pour Qdrant et 128 Mio pour le frontend. Garder un œil sur la mémoire et l'espace disque avant d'augmenter ces limites.
