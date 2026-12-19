# Documentation Technique de l'application Recycle

## 📦 Informations générales

- **Nom du projet** : Recycle
- **Version** : 0.1.0
- **Framework principal** : [Next.js](https://nextjs.org/) (v14)
- **Langage** : TypeScript
- **Base de données** : PostgreSQL (via `@vercel/postgres`)
- **Stockage d'état global** : React Context + hooks personnalisés
- **Gestion d’authentification** : `next-auth` (v5, beta)
- **UI** : TailwindCSS, MUI, Heroicons
- **Cartographie** : Leaflet + OpenStreetMap
- **Formulaires** : MUI Stepper, TimePickers
- **Drag & Drop** : `react-dnd` et `framer-motion`
- **Export CSV** : `json2csv`

---

## 🧱 Architecture technique

L’application est organisée autour de plusieurs couches principales :

### 1. **Contexte applicatif (Context Providers)**
Fournissent et gèrent :
- Les données clients (`clientDataContexte`)
- Les tournées (`tourneeContexte`, `tourneesEntrepriseContexte`)
- Les utilisateurs (`publicUserContexte`)
- La date et semaine sélectionnée (`dateContexte`)
- La largeur d’écran (`widthScreenContexte`)

### 2. **Composants de données**
- `card.tsx`, `clientsTable.tsx`, `breadcrumbs.tsx`, etc. : affichage des données clients
- `tournee.tsx`, `tourneesentreprise.tsx` : composants des tournées et entreprises planifiées
- `editCard.tsx`, `NewClientsStepperForm.tsx` : formulaire complet d’édition / création
- `ClickableMap.tsx`, `AdresseAutoComplete.tsx` : géolocalisation

### 3. **Actions côté serveur**
- `actionsClients.tsx`, `actionsTournees.ts`, `actionsAuth.ts`, `actionsUsers.ts`  
Ces fichiers contiennent les appels SQL (mutations, fetch, delete...) via le runtime serveur Next.js (`'use server'`).

### 4. **Pages dynamiques**
- `page.tsx` : plusieurs variantes (planning, tableau, estimation, gestionnaire)
- Rendu conditionnel basé sur les contextes chargés dans `layout.tsx`

---

## 🔍 Données manipulées

### Client (Entreprise)
- Raison sociale, contacts (site, principal, facturation)
- Nombre de seaux par collecte (5L, 22L, 120L)
- Chiffre d’affaires théorique
- Adresse + géolocalisation
- Disponibilités hebdomadaires
- État de configuration (signature, SEPA, etc.)

### Tournée
- Date, index, type (exceptionnelle ou non), horaires
- Liste d’entreprises associées, ordre, commentaires
- État d’ouverture de l’entreprise
- Seaux théoriques ou effectifs

---

## 💡 Fonctionnalités principales

- Planification visuelle des tournées
- Drag & drop intelligent pour affecter un client
- Fiche détaillée de chaque client
- Estimation du coût de collecte (prix basé sur le nombre moyen de seaux)
- Cartographie interactive (positionnement client)
- Export CSV des données clients
- Gestion d'utilisateurs publics

---

## 🔧 Développement & Lancement

### Scripts disponibles (`package.json`)
- `npm run dev` : lancement local
- `npm run build` : build production
- `npm run seed` : injecte des données fictives
- `npm run storybook` : lance Storybook sur `localhost:6006`

---

## 🔐 Sécurité

- Hachage des mots de passe avec `bcrypt`
- Authentification gérée via `next-auth`
- Requêtes SQL sécurisées via paramètres (`$1, $2, ...`)
- Permissions de modification contrôlées via rôles (supposé)

---

Cette documentation est divisée par **lot fonctionnel** pour faciliter la lecture.  
Utilisez-la comme guide de référence technique pour maintenir, déboguer ou faire évoluer le système Recycle.

---

## 🚀 Optimisation temporelle des données (Performance)

### Contexte du problème

L'application rencontrait des problèmes de performance majeurs :
- **Timeouts** lors de l'écriture d'une trop grande quantité de données
- **UI/UX quasiment inutilisable** à cause de la latence excessive
- Besoin d'une **solution immédiate** sans restructuration de la base de données

### Solution adoptée

Une fenêtre temporelle glissante a été implémentée pour limiter la quantité de données chargées et modifiées :

#### 📖 Lectures (Queries)
- **Fenêtre** : -2 mois (passé) / +6 mois (futur) depuis le début du mois actuel
- **Base de calcul** : `DATE_TRUNC('month', CURRENT_DATE)`
- **Exemple** : Si aujourd'hui = 12 octobre 2025
  - Début fenêtre : 1er août 2025
  - Fin fenêtre : 1er mai 2026

#### ✏️ Écritures (Mutations)
- **Limite stricte** : +6 mois maximum dans le futur
- Empêche les timeouts lors de modifications en cascade sur des milliers de tournées

---

### Fichiers modifiés

#### 1. `app/lib/data.ts` - Optimisation des lectures

Toutes les fonctions de fetch ont été modifiées pour inclure un filtre temporel :

```sql
WHERE T.date >= DATE_TRUNC('month', CURRENT_DATE) - INTERVAL '2 months'
  AND T.date < DATE_TRUNC('month', CURRENT_DATE) + INTERVAL '7 months'
```

**Fonctions concernées :**
- `fetchTournee()` - ligne 217
- `fetchTourneeByCollecteur(collecteurId)` - ligne 285
- `fetchTourneeEntreprise()` - ligne 411
- `fetchTourneeEntrepriseByCollecteur(collecteurId)` - ligne 315

---

#### 2. `app/contexte/tourneeContexte.tsx` - Limitation des écritures

La fonction `getAllFutureTourneeFromContext()` a été modifiée pour limiter les tournées futures à 6 mois :

```typescript
const sixMonthsFromNow = new Date();
sixMonthsFromNow.setMonth(sixMonthsFromNow.getMonth() + 6);

return tournees.filter(tournee => {
    const tourneeDate = new Date(tournee.date);
    return tournee.tournee_index === tourneeIndex &&
           tourneeDate.getDay() === jourSemaine &&
           tourneeDate >= new Date(formattedDate) &&
           tourneeDate <= sixMonthsFromNow &&  // LIMITE 6 MOIS
           !tournee.tournee_exceptionnelle &&
           tournee.tournee_id !== tourneeEntreprise.tournee_id;
});
```

**Impact :**
Cette fonction est utilisée par toutes les actions de modification/suppression en cascade :
- `updateTourneeEntreprise()` - modifications de tournées
- `deleteCurrentAndFutureTourneesEntreprise()` - suppressions de tournées
- `addNewTourneeEntreprise()` - ajouts de tournées

---

#### 3. `app/lib/actionsTournees.ts` - Optimisation des revalidations

Les `revalidatePath()` ont été optimisés pour recharger uniquement les pages nécessaires :

**Avant :**
```typescript
revalidatePath('/dashboard', 'layout')  // Recharge TOUT le layout
```

**Après :**
```typescript
revalidatePath('/dashboard/tournee', 'page')  // Recharge uniquement la page tournée
// ou
revalidatePath('/collecteur', 'page')  // Recharge uniquement la page collecteur
```

**Fonctions optimisées :**
- `updateEntrepriseIsOpen()` - ligne 70
- `deleteTourneeEntreprise()` - ligne 111
- `ajoutCommentaireGestionnaireTourneeEntreprise()` - ligne 153
- `setIncidentArchived()` - ligne 243
- `updateIndexTourneeEntreprise()` - ligne 122 (déjà optimisé)

**Fonctions conservant layout complet :**
- `transfererTourneeEntrepriseBatch()` - transferts massifs multi-collecteurs
- `transfererTourneeEntreprise()` - transferts affectant plusieurs vues
- `transfererTourneeComplete()` - opérations majeures de réorganisation

---

### Recommandations futures

#### Job mensuel de synchronisation
Pour maintenir les données au-delà de 6 mois, un job automatique pourrait être mis en place :
- Exécution : premier jour de chaque mois
- Action : Étendre les tournées récurrentes de +1 mois
- Impact : Maintien automatique de la fenêtre de 6 mois

#### Extension manuelle
En cas de besoin exceptionnel d'accès aux données au-delà de 6 mois :
1. Modifier temporairement les constantes de fenêtre dans `data.ts`
2. Exécuter l'opération nécessaire
3. Restaurer les limites d'origine

---

### Bénéfices observés

- ✅ **Élimination des timeouts** lors des modifications en cascade
- ✅ **Amélioration drastique de la latence** de l'interface
- ✅ **Charges de base de données réduites** (moins de données scannées)
- ✅ **Expérience utilisateur fluide** et réactive

---

## actionsAuth.ts

### Description générale

Le fichier `actionsAuth.ts` (non consultable ici) est destiné à la gestion de l'authentification dans une application Next.js.  
Il contient probablement des fonctions de login, création de compte, vérification de mot de passe et hachage via `bcrypt` ou équivalent.

**Fonctions attendues (supposées) :**
- `loginUser(email, password)`
- `registerUser(name, email, password)`
- `verifyPassword(password, hash)`

**Remarque :** Ce fichier dépend très probablement du module PostgreSQL (`@vercel/postgres`) et du champ `password_hash` dans la table `users`.

## actionsClients.tsx

### Description générale

Le fichier `actionsClients.tsx` contient des fonctions serveur (`'use server'`) utilisées pour la gestion des données liées aux clients (`entreprise`) dans une application Next.js avec base de données PostgreSQL. Ces actions incluent la création, la mise à jour, la suppression de clients, ainsi que la gestion des disponibilités horaires.

---

### Fonctions exportées

#### `updateSuiviSetupEntreprise(entreprise, champ_modifie, value)`

Met à jour un champ booléen dans la table `entreprise` pour une entreprise donnée.  
**Paramètres :**
- `entreprise`: identifiant unique (UUID) de l'entreprise.
- `champ_modifie`: un des champs booléens suivants : `"signature" | "sur_planning" | "mandat_sepa_envoye" | "facture_mensuelle" | "mandat_sepa_signe_programme"`.
- `value`: `boolean`, valeur à affecter.


---

#### `addNewClientData(clientData)`

Ajoute un nouveau client dans la table `entreprise`.  
**Paramètre :**
- `clientData`: objet de type `ClientData` avec toutes les informations nécessaires à l'insertion (30 champs).

Effectue une insertion SQL avec des placeholders sécurisés `$1...$30`.

---

#### `updateClientData(clientData)`

Met à jour les données d’un client existant identifié par son champ `entreprise`.  
**Paramètre :**
- `clientData`: objet `ClientData` contenant les valeurs à modifier.

Exécute une requête `UPDATE` avec sécurisation par interpolation positionnelle.

---

#### `ajouterDisponibilites(entrepriseId, disponibilites)`

Met à jour les disponibilités hebdomadaires d'une entreprise :
1. Rend les anciennes plages `current=false`.
2. Insère les nouvelles disponibilités avec `current=true`.

**Paramètres :**
- `entrepriseId`: identifiant de l'entreprise.
- `disponibilites`: tableau d’objets `{ jour, matin_debut, matin_fin, apresmidi_debut, apresmidi_fin }`.

---

#### `deleteEntreprise(entreprise)`

Supprime complètement une entreprise de la base.  
**Paramètre :**
- `entreprise`: UUID de l’entreprise à supprimer.

---

### Intégration

Toutes les fonctions utilisent `revalidatePath('/dashboard')` pour invalider le cache après modification des données. Elles sont compatibles avec le paradigme serveur de Next.js (app router).

## actionsTournees.ts

### Description générale

Le fichier `actionsTournees.ts` contient des fonctions serveur pour gérer les tournées (`Tournee` et `TourneeEntreprise`) dans l'application.  
Ces actions peuvent inclure la création, mise à jour ou suppression de tournées ainsi que leur association à des entreprises.

**Fonctions attendues (supposées) :**
- `ajouterTournee()`
- `assignerEntrepriseATournee()`
- `mettreAJourStatutTournee()`
- `supprimerTournee()`

**Structure utilisée :**
- `Tournee` : date, index, exceptionnelle, statut, heures.
- `TourneeEntreprise` : association tournée/entreprise avec commentaires, seaux, horaires, statut.

## actionsUsers.ts

### Description générale

Le fichier `actionsUsers.ts` est dédié aux opérations sur les utilisateurs (`users`) de l'application.  
Il manipule probablement la table `users` (voir structure) pour ajouter, supprimer ou authentifier des utilisateurs.

**Fonctions possibles (supposées) :**
- `createUser({ name, email, password })`
- `getUserByEmail(email)`
- `deleteUser(id)`
- `updateUser(...)`

**Contexte :**
- Utilise `bcrypt` ou `pgcrypto` pour le hachage des mots de passe.
- S'appuie sur des identifiants uniques (email, id).

## data.ts

### Description générale

Le fichier `data.ts` contient probablement des constantes, configurations ou données statiques utilisées dans l'application.

**Exemples possibles de contenu :**
- Liste des jours de la semaine.
- Valeurs par défaut (ex. : nombre de seaux, heures d'ouverture).
- Paramètres d'initialisation pour certains composants.

Sans le contenu exact, on suppose qu'il soutient les interfaces utilisateur ou l'initialisation.

## db structure.txt

### Description générale

Ce fichier décrit la **structure SQL complète de la base de données** de l’application.

---

### Tables principales

#### `Entreprise`
Contient toutes les informations sur les clients : coordonnées, facturation, disponibilités, nombre de seaux, CA théorique, etc.

#### `Disponibilites`
Gère les horaires par jour de la semaine pour chaque entreprise.

#### `Tournee`
Représente les tournées planifiées (dates, index, statut, heures).

#### `TourneeEntreprise`
Fait le lien entre une tournée et une entreprise, avec ordre de passage, commentaires, heures réelles, statut.

#### `Users`
Stocke les utilisateurs avec nom, email et mot de passe haché.

---

### Particularités
- UUID générés automatiquement (`uuid_generate_v4()`).
- Champs `current` pour gestion de version des disponibilités.
- Contraintes référentielles avec `ON DELETE CASCADE`.

---

### Script de génération des tournées
Crée automatiquement les tournées du lundi au vendredi sur 2 ans à partir du 1er septembre 2023.

---

### Sécurité
Exemple d’utilisation de `crypt()` pour générer un mot de passe sécurisé (bcrypt) avec PostgreSQL.

## definition.ts

### Description générale

Le fichier `definition.ts` contient les **types TypeScript** utilisés dans l’ensemble de l’application.

---

### Interfaces clés (attendues)

#### `ClientData`
Représente une entreprise : coordonnées, rôles, facturation, horaires, nombre de seaux, etc.

#### `Disponibilite`
Jour de la semaine avec créneaux horaires matin et après-midi.

#### `TourneeDef`
Tournée programmée avec date, index, statut, heures.

#### `TourneeEntreprise`
Lien entre une entreprise et une tournée : index, date, commentaires, seaux effectifs, statut.

---

### Utilisation
Ces types sont utilisés dans :
- les `contextes` pour le state global
- les `formulaires` (NewClientsStepperForm)
- les `requêtes serveur` (`actionsClients`, `actionsTournees`)
- l’interface utilisateur (`Card`, `Maps`, `Page`)

---

## layout.tsx

### Description générale

Le fichier `layout.tsx` constitue le composant principal de la mise en page de l'application dans Next.js (App Router).  
Il encapsule tous les contextes nécessaires au bon fonctionnement de l'application.

---

### Fonctionnalités clés

- Récupère les données initiales côté serveur :
  - Clients (`fetchAllClientData`)
  - Disponibilités (`fetchAllDisponibilitesEnCours`)
  - Tournées (`fetchTournee`)
  - Tournées par entreprise (`fetchTourneeEntreprise`)
  - Utilisateurs publics (`fetchAllUsersData`)

- Fournit ces données à travers des providers React :
  - `TourneeProvider`
  - `DateProvider`
  - `ClientDataProvider`
  - `TourneesEntrepriseProvider`
  - `PublicUsersProvider`

- Affiche la barre latérale (`SideNav`) et insère les composants enfants via `{children}`.

---

### Remarques
Ce fichier utilise la directive `'use server'`, donc exécuté côté serveur (server components).


## page.module.css

### Description générale

Le fichier `page.module.css` contient des animations SVG personnalisées générées via SVG Artista.

---

### Détails des animations

- Quatre animations sont définies :
  - `.svgelem1`, `.svgelem2`, `.svgelem3`, `.svgelem4`
- Chacune anime la propriété `fill` du SVG de `transparent` vers une couleur verte ou noire.
- Durée : 0.7s, avec un léger décalage (0.8s à 1.1s).
- Utilise `cubic-bezier` pour un effet fluide.

---

### Utilisation
Ces classes sont à appliquer sur des éléments SVG dans l’interface utilisateur.


## page.tsx - dashboard clients

### Description générale

Ce fichier affiche le tableau des clients via le composant `<ClientTable />`.

---

### Fonctionnalités
- Utilise le composant `ClientTable` depuis `ui/dashboard/clients/clientsTable`.
- Permet l'affichage des entreprises enregistrées avec leurs informations clés.

---

### Interface
Affichée dans une page pleine largeur avec des marges (`mt-4`, `md:mt-8`).

**Aucun état ou logique locale** n’est géré ici.


## page.tsx - dashboard planning

### Description générale

Cette page constitue l’interface cartographique principale. Elle affiche les tournées hebdomadaires avec Leaflet via `ClientMaps`.

---

### Fonctionnalités

- **Sélection de tournées** par jour ou individuellement
- **Affichage conditionnel** :
  - Clients hors tournée
  - Clients sans tournée
  - Noms des entreprises
  - Seaux par entreprise
- **Rendu dynamique** : ClientMaps est chargé dynamiquement (`ssr: false`) pour compatibilité avec `leaflet`.

---

### Données utilisées :
- `clients`, `tournees`, `tourneesEntreprise`, `weekDays`
- Utilisation de `useMemo`, `useCallback` pour performance

---

### UI
- Panneau latéral : jours de la semaine, cases à cocher
- Carte : markers avec couleurs, tooltips, itinéraires


## page.tsx - tableau utilisateurs

### Description générale

Affiche la liste des utilisateurs dans un tableau via le composant `UsersTable`.

---

### Fonctionnalité principale

- Composant `<UsersTable />` affiché dans une page autonome
- Aucune logique locale ou effet secondaire

---

### Cible
Permet à un administrateur de visualiser ou gérer les utilisateurs.


## page.tsx - home gestionnaire

### Description générale

Cette page encapsule le composant `Gestionnaire` dans un `DateProvider`.

---

### Fonctionnalités
- Affiche le tableau de bord principal des gestionnaires
- `Gestionnaire` contient probablement le tableau hebdomadaire ou un résumé général

---

### Structure
```tsx
<DateProvider>
  <Gestionnaire />
</DateProvider>
```


## page.tsx - estimation facturation

### Description générale

Permet de calculer une estimation de coût de collecte pour un client donné, sur une période choisie.

---

### Fonctionnalités

- Sélection du client, date de début et fin
- Calcul automatique :
  - Seaux totaux (5L, 22L, 120L)
  - Nombre de tournées
  - Moyenne de seaux par tournée
  - Prix estimé via formule : `35€ + 12€ * (moyenne - 1)`

---

### Interface

- Formulaire de sélection
- Résultats dynamiques
- Bloc d'affichage de la section facturation du client

---

### Remarques
S’appuie sur les données passées dans `tourneeEntreprise` et `clientData`.


## page.tsx - édition tournées

### Description générale

Permet de visualiser et modifier les horaires des tournées d’une semaine.

---

### Fonctionnalités

- Navigation semaine précédente / suivante
- Regroupement des tournées par `tournee_id`
- Affichage de chaque tournée et des entreprises associées
- Édition des horaires via un modal :
  - Heure de début / fin
  - Conversion `string → Date`
  - Appel à `updateTournee()`

---

### Utilisation des hooks :
- `useTournee`, `useClientData`, `useTourneesEntreprise`
- `useState` pour la gestion d’édition

---

### UI
- Composants interactifs : bouton de modification, formulaire modal
- Affichage en liste de cartes avec détails horaires

---

## clientDataContexte.tsx

### Description

Ce contexte fournit les données liées aux clients (`ClientData`) et à leurs disponibilités (`Disponibilite`).

---

### Fournitures du contexte

- `clients`: Liste des clients.
- `disponibilites`: Disponibilités horaires actuelles.
- `alreadyDroppedClient`: Clients supprimés ou désactivés.
- `setClients`, `setDisponibilites`: Setters.
- `getClientById(entreprise)`: Recherche un client par son UUID.
- `getDisponibilitesByEntreprise(entreprise)`: Récupère les disponibilités "current" de l'entreprise.

---

### Remarques

Les horaires sont nettoyés pour enlever les `:00` inutiles pour l'affichage.

---

## dateContexte.tsx

### Description

Gère la date courante, les jours de la semaine courante, et les formats locaux français.

---

### Fournitures du contexte

- `currentDate`, `setCurrentDate`
- `weekDays`: du lundi au vendredi
- `week`: du lundi au dimanche
- `setWeekDays`
- `formatDate(date: Date)`: format `P` (français, e.g., `11/07/2025`)

---

## publicUserContexte.tsx

### Description

Gère la liste des utilisateurs publics (`PublicUser`).

---

### Fournitures

- `users`: tableau des utilisateurs
- `setUsers`: setter

---

## tourneeContexte.tsx

### Description

Gère les tournées (`TourneeDef`) et fournit des fonctions d'accès.

---

### Fournitures du contexte

- `tournees`, `setTournees`
- `getTourneeById(tournee_id)`
- `isExceptionnal(tournee_id)`
- `getAllFutureTourneeFromContext(tourneeEntreprise)`: liste les futures tournées similaires (même index, jour de la semaine, après la date actuelle, non exceptionnelles)

---

## tourneesEntrepriseContexte.tsx

### Description

Gère les affectations tournées-entreprises (`TourneeEntreprise`).

---

### Fournitures du contexte

- `tourneesEntreprise`, `setTourneesEntreprise`
- `getTourneesEntrepriseByTourneeId(tournee_id)`
- `getTourneeEntrepriseDuWeek(weekDays)`: tourneesEntreprise dont la `date` est incluse dans la semaine

---

### Format de comparaison

Les dates sont formatées en `P` (français) avant comparaison pour robustesse.

---

## widthScreenContexte.tsx

### Description

Permet de savoir si l’écran est large (≥ 1200px), utile pour l’UI responsive.

---

### Fourniture

- `isWideScreen`: boolean mis à jour sur redimensionnement

---

### Détail technique

Utilise `window.innerWidth` et écoute l’événement `resize`.

---

# Documentation – Interface de gestion des tournées

## card.tsx

### Description
Composant `Card` représentant visuellement un client, utilisé dans le drag & drop (`react-dnd`) pour l'assignation à une tournée.

---

## draggables.tsx

### Description
Composant flottant (`DraggableClient`) listant les clients non encore affectés à une tournée. Permet la recherche en temps réel et le drag & drop vers une tournée.

---

## gestionnaire.tsx

### Description
Point d'entrée principal de la vue de gestion des tournées :
- Gère la largeur de l'écran
- Contient `Planning` et `DraggableClient`
- Fournit un contexte `DndProvider` pour le glisser-déposer

---

## planning.tsx

### Description
Affiche la grille de planification des tournées, semaine par semaine ou jour par jour (responsive).

---

### Fonctionnalités
- Navigation (semaines/jours)
- Sélecteur de date (DatePicker)
- Basculer "semaine exceptionnelle"
- Affichage des seaux par jour (`DataSeauxCaParJour`)
- Répartition des tournées via `Tournee`

---

## tournee.tsx

### Description
Composant représentant une tournée unique. Supporte :
- Glisser-déposer de clients ou d’éléments existants
- Affectation en cascade aux tournées futures (sauf si exceptionnelle)
- Réorganisation (`Reorder`) des entreprises dans la tournée
- Affiche un résumé (`DataSeauxCaParTournee`)

---

## DataSeauxCaParJour.tsx

### Description
Résumé du total des seaux (5L, 22L, 120L) et chiffre d'affaires d'une journée complète (plusieurs tournées).

---

## DataSeauxCaParTournee.tsx

### Description
Résumé du nombre de seaux et du chiffre d’affaires par tournée (1 seule). 
- Design différent si `tournee_exceptionnelle = true`
- Affichage conditionné à la largeur d’écran (`useWidthScreen`)

---

## tourneesentreprise.tsx

### Description
Composant affichant une entreprise dans une tournée (`TourneeEntreprise`) :
- Glisser-déposer activé (`react-dnd` + `framer-motion`)
- Affichage conditionnel : barré si entreprise fermée
- Icône commentaire si commentaires présents
- Ouverture d’une modale détaillée (`InformationsTourneesEntreprise`)

---

## tourneesEntrepriseInformation.tsx

### Description
Modale affichée lorsqu'on clique sur une entreprise d'une tournée :
- Détail des infos client
- Visualisation et édition du commentaire gestionnaire
- Checkbox : entreprise ouverte
- Données collectées vs prévues
- Possibilité de suppression (unique ou futures tournées)

---

### Suppression
- Par `deleteTourneeEntreprise` (unique)
- Ou `deleteCurrentAndFutureTourneesEntreprise` (cascadée)

---

# Documentation – Interface Client & Composants Visuels

## AdresseAutoComplete.tsx

Composant React utilisant l’API OpenStreetMap (Nominatim) pour suggérer des adresses françaises.  
Utilisé dans les formulaires pour la géolocalisation (`lat`, `lng`).

---

## breadcrumbs.tsx

Affiche la progression d’installation du client à travers une série d’icônes :
- Signature
- Ajout au planning
- Mandat SEPA envoyé
- Facture mensuelle
- Mandat SEPA signé/programmé

Permet de mettre à jour dynamiquement ces statuts via clic (`updateSuiviSetupEntreprise`).

---

## card.tsx

Composant de fiche client riche (dans le tableau client).  
Contenu :
- Contacts (principal, facturation, site)
- Adresses
- Infos générales
- Disponibilités (jours/horaires)
- Nombre de seaux par collecte
- CA théorique
- Édition via `EditCard`

---

## ClickableMap.tsx

Carte Leaflet permettant à l'utilisateur de cliquer pour définir une localisation (`onUpdate(lat, lng)`).  
Contient :
- `MapUpdater` : recadre automatiquement la carte
- `MapClickHandler` : écoute les clics utilisateur

---

## clientsTable.tsx

Composant principal affichant tous les clients en grille via `Card`.  
Fonctionnalités :
- Recherche dynamique
- Ajout d’un client via modal (`NewClientStepperForm`)
- Export CSV (UTF-8 BOM compatible Excel)

---

## editCard.tsx

Modale complète d’édition d’un client existant.  
Permet de modifier :
- Coordonnées
- Seaux
- Facturation
- Horaires (via `TimePicker`)
- Position géographique (adresse ou carte)
- Suppression

Utilise :
- `AdresseAutoComplete`
- `ClickableMap`
- `react-leaflet`, `@mui/material`, `@mui/x-date-pickers`

---

## NewClientsStepperForm.tsx

Formulaire multi-étapes (stepper) pour ajouter un nouveau client. Étapes :
1. Informations générales
2. Infos sur site
3. Infos facturation
4. Carte et logistique
5. Seaux
6. Rappel pour ajout des horaires post-création

Utilise :
- `AdresseAutoComplete`
- `ClickableMap`
- `Stepper` de MUI

---

---