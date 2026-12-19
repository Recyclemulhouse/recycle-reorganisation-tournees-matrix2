# Guide de déploiement Vercel - RecycleDashboard

## Variables d'environnement requises

### 1. Configuration NextAuth v5

```bash
# Clé secrète pour NextAuth (générer une clé aléatoire de 32+ caractères)
NEXTAUTH_SECRET=votre-cle-secrete-tres-longue-et-aleatoire-ici

# URL de l'application (automatiquement définie par Vercel en production)
NEXTAUTH_URL=https://votre-app.vercel.app
```

### 2. Configuration base de données PostgreSQL

```bash
# Variables automatiquement définies par Vercel Postgres
POSTGRES_URL=postgresql://...
POSTGRES_HOST=...
POSTGRES_DATABASE=...
POSTGRES_USERNAME=...
POSTGRES_PASSWORD=...
```

## Étapes de déploiement

### 1. Préparation locale

1. **Générer une clé secrète NextAuth** :
   ```bash
   openssl rand -base64 32
   ```

2. **Créer un fichier `.env.local`** avec les variables de développement :
   ```bash
   NEXTAUTH_SECRET=votre-cle-secrete
   NEXTAUTH_URL=http://localhost:3000
   ```

### 2. Configuration Vercel

1. **Connecter votre repository** à Vercel
2. **Ajouter une base de données PostgreSQL** via Vercel Dashboard
3. **Configurer les variables d'environnement** dans Vercel Dashboard :
   - `NEXTAUTH_SECRET` : Votre clé secrète générée
   - `NEXTAUTH_URL` : URL de votre application Vercel

### 3. Structure de la base de données

Assurez-vous que votre base de données PostgreSQL contient la table `users` :

```sql
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(255) NOT NULL,
  email VARCHAR(255) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role VARCHAR(50) NOT NULL CHECK (role IN ('gestionnaire', 'collecteur')),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

### 4. Création du premier utilisateur

Après le déploiement, vous devrez créer un premier utilisateur gestionnaire. Utilisez le script de seed :

```bash
npm run seed
```

Ou créez manuellement un utilisateur dans la base de données :

```sql
INSERT INTO users (name, email, password_hash, role) 
VALUES (
  'Admin', 
  'admin@exemple.com', 
  '$2b$10$...', -- Mot de passe hashé avec bcrypt
  'gestionnaire'
);
```

## Fonctionnalités d'authentification

### Rôles utilisateurs

- **Gestionnaire** : Accès complet à toutes les fonctionnalités
- **Collecteur** : Accès limité (pas d'accès aux paramètres)

### Pages protégées

- `/dashboard/*` : Nécessite une authentification
- `/dashboard/parametres` : Nécessite le rôle "gestionnaire"

### Sécurité

- ✅ Mots de passe hachés avec bcrypt
- ✅ Protection des routes avec middleware NextAuth v5
- ✅ Validation des rôles côté serveur
- ✅ Sessions JWT sécurisées
- ✅ Protection CSRF intégrée

## Migration NextAuth v5

Ce projet utilise NextAuth v5 avec les nouvelles fonctionnalités :

- **Middleware simplifié** : Utilise `auth()` au lieu de `withAuth()`
- **Configuration unifiée** : Toute la config dans `auth.config.ts`
- **Types améliorés** : Support complet TypeScript
- **Performance optimisée** : Sessions JWT par défaut

## Dépannage

### Erreurs courantes

1. **"Invalid credentials"** : Vérifiez que l'utilisateur existe en base
2. **"Access denied"** : Vérifiez les rôles utilisateur
3. **Erreurs de base de données** : Vérifiez les variables d'environnement PostgreSQL
4. **Erreurs NextAuth** : Vérifiez que vous utilisez NextAuth v5

### Logs

Consultez les logs Vercel pour diagnostiquer les problèmes :
```bash
vercel logs
```

## Support

Pour toute question ou problème, consultez :
- [Documentation NextAuth v5](https://authjs.dev/)
- [Guide de migration v4 vers v5](https://authjs.dev/getting-started/migrating-to-v5)
- [Documentation Vercel](https://vercel.com/docs)
- [Documentation Vercel Postgres](https://vercel.com/docs/storage/vercel-postgres)
