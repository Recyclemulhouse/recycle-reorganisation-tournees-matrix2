# Accès multi-collecteurs pour les gestionnaires

## Vue d'ensemble

Les gestionnaires peuvent maintenant accéder facilement à la vue de n'importe quel collecteur via l'URL `/collecteur/[id]` ou via l'interface du sélecteur de collecteur.

## Fonctionnalités

### 1. Route dynamique `/collecteur/[id]`

Les gestionnaires peuvent accéder directement à la vue d'un collecteur spécifique en utilisant son `collecteur_id` dans l'URL :

```
/collecteur/collecteur_001
/collecteur/collecteur_002
```

### 2. Sélecteur de collecteur

Lorsqu'un gestionnaire accède à l'espace collecteur, un menu déroulant apparaît dans le header permettant de basculer facilement entre les différents collecteurs.

**Caractéristiques du sélecteur :**
- Liste tous les collecteurs disponibles
- Affiche le nom et l'email de chaque collecteur
- Indique visuellement le collecteur actuellement sélectionné
- Navigation instantanée entre les collecteurs

### 3. Lien dans le dashboard

Un nouveau lien "Espace Collecteur" a été ajouté dans la barre de navigation latérale du dashboard (visible uniquement pour les gestionnaires).

## Contrôles d'accès

### Gestionnaires
- ✅ Peuvent accéder à `/collecteur/[id]` pour n'importe quel collecteur
- ✅ Peuvent voir et utiliser le sélecteur de collecteur
- ✅ Accès à `/collecteur` redirige vers le premier collecteur disponible

### Collecteurs
- ✅ Peuvent accéder uniquement à `/collecteur/[leur_id]`
- ❌ Ne peuvent pas accéder aux vues d'autres collecteurs
- ❌ Ne voient pas le sélecteur de collecteur
- ✅ Accès à `/collecteur` redirige vers leur propre page

## Architecture technique

### Fichiers modifiés/créés

1. **`/app/collecteur/[id]/page.tsx`** (nouveau)
   - Page dynamique pour afficher les données d'un collecteur spécifique
   - Vérifie que les collecteurs n'accèdent qu'à leur propre vue
   - Récupère la liste des collecteurs pour les gestionnaires

2. **`/app/collecteur/page.tsx`** (modifié)
   - Redirige automatiquement vers `/collecteur/[id]`
   - Collecteurs → leur propre page
   - Gestionnaires → premier collecteur disponible

3. **`/app/ui/collecteur/SelecteurCollecteurGestionnaire.tsx`** (nouveau)
   - Composant de sélection de collecteur
   - Menu déroulant avec liste des collecteurs
   - Navigation via Next.js router

4. **`/app/ui/collecteur/CollecteurHeader.tsx`** (modifié)
   - Intègre le sélecteur de collecteur
   - Visible uniquement pour les gestionnaires

5. **`/middleware.ts`** (modifié)
   - Autorise les gestionnaires à accéder aux pages `/collecteur/*`
   - Maintient les restrictions pour les collecteurs

6. **`/app/ui/dashboard/nav-links.tsx`** (modifié)
   - Ajout du lien "Espace Collecteur" pour les gestionnaires

## Flux de navigation

### Pour un gestionnaire :

1. **Depuis le dashboard :**
   - Cliquer sur "Espace Collecteur" dans la navigation latérale
   - → Redirigé vers `/collecteur/[premier_collecteur_id]`

2. **Changement de collecteur :**
   - Cliquer sur le sélecteur dans le header
   - Choisir un autre collecteur
   - → Navigation vers `/collecteur/[nouveau_collecteur_id]`

3. **Accès direct :**
   - Saisir directement l'URL `/collecteur/collecteur_002`
   - → Affiche la vue du collecteur spécifié

### Pour un collecteur :

1. **Connexion :**
   - → Automatiquement redirigé vers `/collecteur/[son_id]`

2. **Navigation :**
   - Pas de sélecteur de collecteur visible
   - Accès uniquement à sa propre vue

## Base de données

Les données sont récupérées via les fonctions existantes :

```typescript
fetchTourneeByCollecteur(collecteurId)          // Tournées du collecteur
fetchTourneeEntrepriseByCollecteur(collecteurId) // Détails des tournées
fetchClientDataByCollecteur(collecteurId)       // Clients du collecteur
fetchAllCollecteurs()                           // Liste de tous les collecteurs
```

## Sécurité

- ✅ Vérification au niveau du middleware
- ✅ Vérification au niveau de la page (double sécurité)
- ✅ Les collecteurs ne peuvent voir que leurs propres données
- ✅ Les gestionnaires ont un accès complet à tous les collecteurs

## Utilisation

### Ajouter un nouveau collecteur

1. Créer un utilisateur avec le rôle "collecteur" via les paramètres
2. Assigner un `collecteur_id` unique
3. Le collecteur apparaîtra automatiquement dans le sélecteur

### URL directe

Pour partager un lien vers un collecteur spécifique :

```
https://votre-domaine.com/collecteur/collecteur_001
```
