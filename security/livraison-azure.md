# Qualité et livraison de Mourchid

## SonarQube

Le serveur de laboratoire écoute sur 127.0.0.1:9000. Exécuter depuis la racine du dépôt avec Docker Compose et Python 3.

```bash
docker compose -f compose.sonar.yaml up -d
python3 security/ci/sonar.py
```

Le script analyse les fichiers de l’index Git. Il initialise un projet privé et conserve le nouveau mot de passe admin dans ~/.config/mourchid/sonar-admin (600). Il crée puis révoque un jeton d’analyse pour chaque exécution. Le serveur CI est éphémère, avec la base H2 destinée aux essais. Un serveur neuf exige un fichier d’identifiants distinct de celui du serveur précédent. Le profil de qualité par défaut sur une installation neuve ne compare pas les régressions entre deux versions. Le seuil de couverture ne peut être interprété sans import du rapport de couverture.

## Chaîne de livraison

Le workflow ci.yml vérifie les dépendances Python, npm, Bandit, les secrets et la configuration, puis analyse les images avec Trivy. Les avis critiques et les avis élevés disposant d’une version corrigée bloquent la publication des images. Les autres avis élevés restent à examiner. Les images utilisent le SHA complet dans GHCR. Leur archive Docker est également disponible deux jours dans les artefacts du push sur main. Le relais utilise cette archive pour éviter un jeton GitHub permanent sur la VM.

Le relais sur le poste autorisé utilise gh, ssh, Python requests et flock. Il interroge la branche principale, exige une exécution push réussie pour ce commit et fait vérifier le condensat de l’archive sur la VM avant son chargement. Il revérifie la branche avant de remplacer les deux services applicatifs. Une session utilisateur active, le trousseau GitHub accessible et une adresse IP autorisée pour SSH sont nécessaires. La machine Azure doit être allumée. Une archive expirée exige une nouvelle livraison.

Les copies exécutées sont dans ~/.local/lib/mourchid. Pour appliquer une modification des scripts après revue, recopier release.sh et relay.sh depuis deploy/azure. Le service ne recharge pas automatiquement les scripts du dépôt.

```bash
systemctl --user status mourchid-cd.timer
journalctl --user -u mourchid-cd.service -n 25
systemctl --user start mourchid-cd.service
systemctl --user disable --now mourchid-cd.timer
```

La dernière commande désactive les livraisons. Le script distant conserve compose.yaml.previous, ne change que les images frontend et backend et teste le HTML, le refus anonyme de l’API, la découverte OIDC et Qdrant. En cas d’échec, il restaure le fichier précédent et relance les deux services. Cette procédure ne restaure pas les données et ne modifie pas le Keycloak partagé. Les migrations et modifications réseau nécessitent une procédure distincte. Une éviction Spot reste possible.

Installer fetch-images.sh sur la VM dans /opt/ebank/mourchid. Le relais transmet uniquement le lien temporaire de téléchargement par entrée standard SSH. Le programme de la VM vérifie le SHA-256 fourni par GitHub avant docker load.

## Résultats du 28 décembre 2026

La [CI de 48bbf3c](https://github.com/ahmed-douyry/mourchid-Enset-Assistant/actions/runs/52311121572) a réussi ses cinq tâches. Les 47 tests Python passent. La campagne locale sur le corpus fictif de neuf fichiers a donné cinq assertions satisfaites sur cinq réponses HTTP 200. Elle a utilisé le laboratoire existant. Les tests des deux changements de visibilité sont distincts de cette campagne.

| Image | Avis élevés avant | Avis élevés après | Critiques après |
| --- | ---: | ---: | ---: |
| Backend | 55 | 53 | 0 |
| Frontend | 9 | 0 | 0 |

La mise à jour des paquets Alpine et le retrait des outils Python globaux de construction expliquent le changement. Les 53 entrées backend représentent 16 CVE distinctes sans version corrigée indiquée par Trivy à cette date. Elles restent à suivre. Le second passage SonarQube local sur les sources corrigées donne zéro anomalie ouverte, vulnérabilité ou défaut de maintenabilité dans le profil actif. Le scanner a analysé 75 fichiers Python et 46 fichiers côté interface. Aucune couverture de tests n’a été importée.

Le disque de la machine locale étant occupé à plus de 90 %, le serveur de démonstration du 28 décembre utilise un volume temporaire en mémoire pour ses données. Les mesures exportées restent dans le dossier livrables du poste. Le serveur ne doit pas être redémarré en supposant son historique persistant.

Le premier essai de livraison a restauré la version 6d47e1f. Après séparation du script SSH et de l’entrée standard des commandes Docker, la VM a accepté 48bbf3c. Les deux profils ont obtenu le statut 200 sur /api/auth/me et /api/health. Le frontal a répondu 200 avec la politique CSP. Le relais vérifie la branche toutes les trois minutes et suppose que l’IP du poste figure dans la règle SSH Azure de Mourchid.
