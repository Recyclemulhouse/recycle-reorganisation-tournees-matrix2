# Documentation Authentification et Autorisations

## Vue d'ensemble

L'application utilise NextAuth v5 pour gérer l'authentification et les autorisations. Le système est basé sur des rôles : `gestionnaire` et `collecteur`.

## Architecture

### 1. Configuration NextAuth

**Fichiers principaux :**
- `auth.ts` : Configuration principale de NextAuth
- `auth.config.ts` : Configuration des callbacks et pages
- `app/api/auth/[...nextauth]/route.ts` : Routes API NextAuth
### 2. Types d'utilisateurs

```typescript
type User = {
  id: string;
  name: string;
  email: string;
  role: 'gestionnaire' | 'collecteur';
  password_hash: string;
  created_at: Date;
};
```

### 3. Rôles et permissions

- **Gestionnaire** : Accès complet à toutes les fonctionnalités
- **Collecteur** : Accès limité aux fonctionnalités de collecte

## Comment ajouter des restrictions d'accès

### 1. Protection au niveau des pages

#### Option A : Hook useRequireAuth (Recommandé)

```typescript
'use client'
import { useRequireAuth } from "@/app/lib/hooks/useAuth";

export default function MaPage() {
    const { isAuthorized, isLoading, user } = useRequireAuth('gestionnaire');

    if (isLoading) {
        return <div>Chargement...</div>;
    }

    if (!isAuthorized) {
        return <div>Accès refusé</div>;
    }

    return (
        <div>
            {/* Contenu de la page */}
        </div>
    );
}
```

#### Option B : Composant ProtectedRoute

```typescript
import ProtectedRoute from "@/app/components/auth/ProtectedRoute";

export default function MaPage() {
    return (
        <ProtectedRoute requiredRole="gestionnaire">
            <div>
                {/* Contenu de la page */}
            </div>
        </ProtectedRoute>
    );
}
```

### 2. Protection au niveau de la navigation

Dans `app/ui/dashboard/nav-links.tsx`, ajoutez la propriété `requiredRole` :

```typescript
const links = [
  { name: 'Accueil', href: '/dashboard', icon: HomeIcon },
  { 
    name: 'Paramètres', 
    href: '/dashboard/parametres', 
    icon: Cog6ToothIcon,
    requiredRole: 'gestionnaire' as const  // ← Ajoutez cette ligne
  },
];
```

### 3. Protection au niveau du middleware

Dans `middleware.ts`, ajoutez des règles spécifiques :

```typescript
export default auth((req) => {
  const { nextUrl } = req;
  const isLoggedIn = !!req.auth;
  
  // Protection d'une page spécifique
  if (nextUrl.pathname.startsWith('/dashboard/ma-page-protegee')) {
    if (!isLoggedIn) {
      return NextResponse.redirect(new URL('/login', nextUrl));
    }
    
    const userRole = normalizeRole(req.auth?.user?.role);
    if (userRole !== 'gestionnaire') {
      return NextResponse.redirect(new URL('/not-allowed', nextUrl));
    }
  }
});
```

### 4. Protection des API routes

Pour les API routes qui nécessitent une authentification :

```typescript
import { auth } from '@/auth';

export async function GET() {
  const session = await auth();
  
  if (!session?.user || session.user.role !== 'gestionnaire') {
    return NextResponse.json(
      { error: 'Accès refusé' },
      { status: 403 }
    );
  }
  
  // Logique de l'API
}
```

## Exemples pratiques

### Exemple 1 : Page accessible uniquement aux gestionnaires

```typescript
// app/dashboard/administration/page.tsx
'use client'
import { useRequireAuth } from "@/app/lib/hooks/useAuth";

export default function Administration() {
    const { isAuthorized, isLoading } = useRequireAuth('gestionnaire');

    if (isLoading) {
        return <div>Chargement...</div>;
    }

    if (!isAuthorized) {
        return (
            <div className="text-center p-8">
                <h1 className="text-2xl font-bold text-red-600">Accès refusé</h1>
                <p>Cette page est réservée aux gestionnaires.</p>
            </div>
        );
    }

    return (
        <div>
            <h1>Page d'administration</h1>
            {/* Contenu réservé aux gestionnaires */}
        </div>
    );
}
```

### Exemple 2 : Composant avec accès conditionnel

```typescript
// app/ui/dashboard/AdminPanel.tsx
'use client'
import { useAuth } from "@/app/lib/hooks/useAuth";

export default function AdminPanel() {
    const { user, hasRole } = useAuth();

    if (!hasRole('gestionnaire')) {
        return null; // Ne pas afficher le composant
    }

    return (
        <div className="bg-yellow-100 p-4 rounded">
            <h2>Panneau d'administration</h2>
            {/* Contenu admin */}
        </div>
    );
}
```

### Exemple 3 : Action serveur protégée

```typescript
// app/lib/actionsAdmin.ts
'use server-only'

import { auth } from '@/auth';

export async function actionAdminSecrete() {
    const session = await auth();
    
    if (!session?.user || session.user.role !== 'gestionnaire') {
        throw new Error('Accès refusé: rôle gestionnaire requis');
    }
    
    // Logique de l'action
}
```

## Fonctions utilitaires disponibles

### useAuth()
```typescript
const { 
    session, 
    user, 
    isAuthenticated, 
    isLoading, 
    hasRole 
} = useAuth();
```

### useRequireAuth(requiredRole?)
```typescript
const { 
    isAuthorized, 
    isLoading, 
    user 
} = useRequireAuth('gestionnaire');
```

### hasRole(role)
```typescripthttp://localhost:3001/
const isGestionnaire = hasRole('gestionnaire');
const isCollecteur = hasRole('collecteur');
```

## Gestion des erreurs

### Page d'erreur personnalisée

Créez `app/not-allowed/page.tsx` :

```typescript
export default function NotAllowed() {
    return (
        <div className="flex flex-col items-center justify-center min-h-screen">
            <h1 className="text-2xl font-bold text-red-600 mb-4">
                Accès refusé
            </h1>
            <p className="text-gray-600">
                Vous n'avez pas les permissions nécessaires pour accéder à cette page.
            </p>
        </div>
    );
}
```

## Bonnes pratiques

1. **Toujours vérifier l'authentification côté serveur** pour les actions sensibles
2. **Utiliser les hooks côté client** pour l'UX (affichage conditionnel, redirections)
3. **Protéger les API routes** avec `auth()`
4. **Utiliser le middleware** pour les protections globales
5. **Normaliser les rôles** pour éviter les problèmes de casse

## Dépannage

### Problème : "headers was called outside a request scope"
**Solution :** N'utilisez pas `auth()` dans les actions serveur. Utilisez des API routes à la place.

### Problème : Les rôles ne correspondent pas
**Solution :** Vérifiez que les rôles dans la base de données correspondent exactement à `'gestionnaire'` ou `'collecteur'` (minuscules).

### Problème : Redirection en boucle
**Solution :** Vérifiez la configuration du middleware et des callbacks NextAuth.
