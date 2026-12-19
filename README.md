# Recycle — reprise du module de réorganisation des tournées

Reprise du projet étudiant UHA 4.0 (branche develop du 26/05/2026) pour terminer
la réorganisation des tournées : annulation ponctuelle, jour férié, absence.

## Données

Aucune donnée réelle dans ce dépôt.

- `database/00_extensions.sql` et `database/01_schema.sql` : structure de la base, sans données.
- `database/02_seed_anonymise.sql` : jeu de données de développement anonymisé, **hors dépôt**
  (ignoré par git). On le produit avec `scripts/anonymiser.sql` à partir d'une copie de la base réelle.
- `osrm-data/` : carte routière, hors dépôt, à générer avec `initOSRM.sh`.

Comptes de développement après chargement du jeu anonymisé : `gestionnaire1@recycle.local`
et `collecteur1..3@recycle.local`, mot de passe `password123`.

---

# recycle 

## BDD postgres locale et adminer

Quand le docker compose est lancé, il démare une bdd postgres. Le host docker associé est "db", le nom du service docker.

Au premier lancement tous les fichiers sql qui sont dans le dossier ./database sont executés par ordre alphabétique. 

Les données de la bdd sont sauvegardées dans le dossier ./data/postgresSave.  Si vous voulez réinitialiser la bdd avec les fichiers sql, il faut supprimer ce dossier pour que les fichiers sql soient à nouveau exécutés au lancement de docker compose.

Vous pouvez accéder à la bdd par adminer en allant sur http://localhost:PORT_ADMINER et en utilisant les identifiants spécifiés dans le .env (POSTGRES_USER et POSTGRES_PASSWORD).  attention, le host est "db" et il faut bien spécifier que c'est postgres qui est utilisé dans la dropdown


Avant de lancer le docker il faut spécifier dans le .env : 
- POSTGRES_USER
- POSTGRES_PASSWORD
- POSTGRES_DATABASE et POSTGRES_DB (identiques... db est nécéssaire pour postgre, database pour next)
- POSTGRES_PORT <- permet d'ouvrir le port pour acceder depuis next qui n'est pas encore dans docker
- POSTGRES_HOST <- permet de spécifier au back ou est la bdd (localhost tant que back pas intégré au docker)
- ADMINER_PORT <- permet d'ouvrir le port pour acceder à adminer depuis le navigateur



## vroom et osrm

vroom est un service de metaheuristique 

osrm est un service pour geolocaliser les trucs. Vroom l'utilise

ces deux services sont utilisé par le développement réalisé à UHA 4.0

### pour lancer les services

- (a faire juste une fois au tout début) lancer le script initOSRM.sh

- copier le fichier .env.example en fichier .env

- remplacez la valeur de osrm_host par votre IP

- utiliser la commande docker compose up elle lance les deux service avec docker (voir le fichier docker-compose.yml)

Il est possible de changer les ports sur lesquels les services tournent dans le fichier .env (voir VROOM_PORT et OSRM_PORT) 

vroom se base sur un fichier de configuration dans le dossier docker/vroom   <- TODO completer à quoi ca sert
- si vous voulez utiliser un autre service que le OSRM embarqué dans docker-compose il faudra changer les lignes host et port dans osrm 

osrm se base sur un fichier .osm.pbf téléchargé sur geofabrik. 
- actuellement le script d'initialisation télécharge l'alsace. Il n'ya pas belfort et montbeliard <- TODO voir comment faire 
