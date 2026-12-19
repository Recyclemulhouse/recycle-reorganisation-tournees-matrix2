# Validation User Story - REC-48

Contributeurs : @Bajram Dzaferi
Lien Jira : REC-48 - Afficher les trajets sur une carte
Lien Branche : REC-48-afficher-les-trajets-sur-une-carte
Date de validation : 22 avr. 2026
Personne en charge de la validation : __________________

## Rappel de la user story

- En tant que : Gestionnaire
- Je voudrais : visualiser les trajets sur la carte du dashboard
- Afin de : suivre les tournees, verifier leur tracage et faciliter le pilotage

## Taches realisees

1. Affichage des trajets de test (phase de verification initiale)
2. Affichage des trajets reels depuis la base (mode VROOM)
3. Affichage des noms reels des trajets dans la liste laterale
4. Palette de couleurs de trajets bien differenciee
5. Nom affiche uniquement au clic sur un marqueur (pas en permanence)

## Criteres d'acceptation

- Les trajets VROOM sont recuperes depuis la table de sortie d'optimisation et affiches sur la carte.
- Les tournees sont selectionnables/de-selectionnables depuis la sidebar.
- Chaque trajet visible possede une couleur clairement differente des autres.
- Le nom d'un point (entreprise/depot) n'est pas affiche en permanence.
- Le nom d'un point s'affiche seulement au clic sur le marqueur.
- Les noms de trajets affiches dans la sidebar correspondent aux noms reels des donnees.

## Scenarii de validation (cas nominal + cas erreur)

| Scenarii | Jeu de test (decrivez precisement l'etat du projet et l'action a realiser) | Resultats attendus | Remarques / etat actuel |
|---|---|---|---|
| Cas nominal 1 - Chargement des trajets VROOM | 1) Ouvrir /dashboard/map avec des lignes presentes dans `tournee_optimisee`. 2) Attendre la fin du chargement. | La liste des tournees apparait dans la sidebar et les trajets sont traces sur la carte. | A valider |
| Cas nominal 2 - Noms reels dans la sidebar | Verifier les noms des tournees affiches dans la sidebar et comparer avec les colonnes de nom en base pour les memes routes. | Les noms affiches correspondent aux noms reels (pas uniquement un ID technique). | A valider |
| Cas nominal 3 - Palette distincte | Afficher 4+ tournees simultanement. Observer les puces de couleur et les traces sur la carte. | Les couleurs sont nettement differentes et permettent de distinguer facilement chaque trajet. | A valider |
| Cas nominal 4 - Affichage nom au clic | Cliquer sur plusieurs marqueurs de trajet (entreprises et depot). Ne pas cliquer pendant quelques secondes au chargement. | Aucun nom permanent. Le nom (et infos associees) apparait uniquement dans une popup au clic. | A valider |
| Cas nominal 5 - Filtrage tournees | Cocher/decocher une tournee puis utiliser "Afficher toutes les tournees". | La carte se met a jour instantanement avec uniquement les trajets selectionnes. | A valider |
| Cas erreur 1 - Donnees VROOM absentes | Vider temporairement `tournee_optimisee` (en environnement de test) puis ouvrir /dashboard/map. | Aucune erreur bloquante. Message "Aucune tournee trouvee." et carte sans trajets. | A valider |
| Cas erreur 2 - API VROOM indisponible | Simuler une erreur API (route KO ou erreur serveur) puis ouvrir /dashboard/map. | L'application reste utilisable, aucun crash, les trajets ne sont pas affiches et l'erreur est geree cote console. | A valider |
| Cas erreur 3 - Coordonnees invalides | Inserer une ligne de point avec latitude/longitude invalide pour un waypoint de test. | Le point invalide n'empeche pas l'affichage global. Les autres points/trajets valides restent visibles. | A valider |
| Cas limite 1 - Grand nombre de trajets | Charger un volume eleve de trajets (ex: >= 10) et activer toutes les tournees. | Les couleurs restent lisibles, la carte reste exploitable, pas de blocage fonctionnel. | A valider |

## Verdict de validation

- Statut global : [ ] OK  [ ] KO  [ ] OK avec reserve
- Resume : ________________________________________________
- Actions correctives (si KO) : _____________________________
