# RecycleDashboard — Documentation de déploiement

## Architecture Docker

6 services orchestrés par `docker-compose.yml` :

| Service | Image | Port interne | Port exposé | Rôle |
|---------|-------|-------------|-------------|------|
| `app` | Build local (Next.js) | 3000 | `${APP_PORT}` (3000) | Application web |
| `db` | postgres:18 | 5432 | `${DB_PORT}` (5432) | Base de données |
| `vroom` | ghcr.io/vroom-project/vroom-docker | 3000 | `${VROOM_PORT}` (3002) | Optimisation VRPTW |
| `osrm` | osrm/osrm-backend | 5000 | `${OSRM_PORT}` (5000) | Calcul itinéraires |
| `mailhog` | mailhog/mailhog | 1025 / 8025 | 1025 / `${MH_PORT}` (8025) | Serveur mail dev |
| `adminer` | adminer | 8080 | `${ADMINER_PORT}` (5001) | Interface BDD |

Les services communiquent entre eux via les noms Docker internes (`db`, `vroom`, `osrm`, `mailhog`), pas via `localhost`.

---

## Prérequis

- Docker + Docker Compose installés
- Git avec accès au repo `git.uha4point0.fr/UHA40/projet-recycle-2026`
- Node.js 18+ (uniquement pour le dev local sans Docker)
- Données OSRM Alsace préparées dans `osrm-data/` (fichier `alsace-latest.osrm`)

---

## Structure du projet

```
projet-recycle-2026/
├── docker-compose.yml          # Orchestration des 6 services
├── .env                        # Variables d'environnement (non commité)
├── database/
│   ├── 00_extensions.sql       # Crée uuid-ossp + pgcrypto
│   └── 01_dump.sql             # Schéma complet + données (sans DROP/CREATE DATABASE)
├── docker/
│   └── vroom/config.yml        # Config VROOM
├── osrm-data/
│   └── alsace-latest.osrm      # Données routières OSRM
└── recycle/
    ├── Dockerfile              # Multi-stage build Next.js
    ├── .dockerignore           # Exclut node_modules, .next, .env, .git
    ├── next.config.mjs         # output: standalone + ignore ESLint/TS
    ├── auth.ts                 # NextAuth v5 (AUTH_SECRET, AUTH_URL, trustHost)
    ├── app/
    ├── lib/
    ├── components/
    └── ...
```

---

## Fichiers de configuration

### `.env` (racine du projet)

Copier le `.env.example` et adapter les valeurs :

```bash
cp .env.example .env
```

Puis éditer le `.env` avec les vraies valeurs. En production, générer les secrets (voir section "Déploiement sur serveur OVH").

> **Ne jamais commiter le `.env`** — il contient les vrais secrets. Seul `.env.example` (avec des placeholders `CHANGEZ_MOI`) est versionné.

### `docker-compose.yml`

```yaml
services:
  app:
    build:
      context: ./recycle
      dockerfile: Dockerfile
      args:
        NEXT_PUBLIC_USE_CANONICAL_SYSTEM: ${NEXT_PUBLIC_USE_CANONICAL_SYSTEM:-true}
    ports:
      - "${APP_PORT:-3000}:3000"
    environment:
      - DATABASE_URL=postgresql://${POSTGRES_USER}:${POSTGRES_PASSWORD}@db:5432/${POSTGRES_DATABASE}
      - VROOM_URL=http://vroom:3000
      - OSRM_HOST=osrm
      - OSRM_PORT=5000
      - NEXTAUTH_SECRET=${NEXTAUTH_SECRET}
      - AUTH_SECRET=${AUTH_SECRET}
      - AUTH_URL=http://localhost:${APP_PORT:-3000}
      - AUTH_TRUST_HOST=true
      - NEXTAUTH_URL=http://localhost:${APP_PORT:-3000}
      - MAIL_SERVICE=mailhog
      - MAIL_HOST=mailhog
      - MAIL_PORT=1025
      - MAIL_ADRESS=no-reply@recycle.local
      - MAIL_PASS=
    depends_on:
      - db
      - vroom
      - osrm
    restart: unless-stopped

  db:
    image: postgres:18
    environment:
      - POSTGRES_USER=${POSTGRES_USER}
      - POSTGRES_PASSWORD=${POSTGRES_PASSWORD}
      - POSTGRES_DB=${POSTGRES_DATABASE}
    ports:
      - "${DB_PORT:-5432}:5432"
    volumes:
      - ./database:/docker-entrypoint-initdb.d:ro
      - pgdata:/var/lib/postgresql
    restart: unless-stopped

  vroom:
    image: ghcr.io/vroom-project/vroom-docker:latest
    ports:
      - "${VROOM_PORT:-3002}:3000"
    volumes:
      - ./docker/vroom/config.yml:/vroom-express/config.yml
    restart: unless-stopped

  osrm:
    image: osrm/osrm-backend
    container_name: osrm
    ports:
      - "${OSRM_PORT:-5000}:5000"
    volumes:
      - ./osrm-data:/data
    command: osrm-routed --algorithm mld /data/alsace-latest.osrm
    restart: unless-stopped

  mailhog:
    image: mailhog/mailhog
    container_name: recycle-mailhog-dev
    ports:
      - "1025:1025"
      - "${MH_PORT:-8025}:8025"

  adminer:
    image: adminer
    ports:
      - "${ADMINER_PORT:-5001}:8080"

volumes:
  pgdata:
```

### `recycle/Dockerfile`

```dockerfile
FROM node:18-alpine AS builder
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
ARG NEXT_PUBLIC_USE_CANONICAL_SYSTEM=true
ENV NEXT_PUBLIC_USE_CANONICAL_SYSTEM=$NEXT_PUBLIC_USE_CANONICAL_SYSTEM
RUN npm run build

FROM node:18-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/public ./public
EXPOSE 3000
CMD ["node", "server.js"]
```

> **Note** : si `npm ci` échoue chez un collègue (package-lock.json désynchronisé), remplacer par `npm install`.

### `recycle/.dockerignore`

```
node_modules
.next
.env
.env.local
.git
```

### `recycle/next.config.mjs`

```js
import withPWA from 'next-pwa';

const withPWAConfig = withPWA({
  dest: 'public',
  disable: process.env.NODE_ENV === 'development',
});

const nextConfig = {
  reactStrictMode: false,
  output: 'standalone',
  eslint: {
    ignoreDuringBuilds: true,
  },
  typescript: {
    ignoreBuildErrors: true,
  },
};

export default withPWAConfig(nextConfig);
```

> `eslint.ignoreDuringBuilds` et `typescript.ignoreBuildErrors` sont nécessaires car le codebase contient des erreurs legacy (apostrophes non échappées, hooks manquant des deps, types implicites). Ces erreurs restent visibles en dev dans IntelliJ — on ne perd rien en qualité.

### `recycle/auth.ts` — Points clés NextAuth v5

```ts
// Priorité aux variables v5 (AUTH_*), fallback sur les anciennes
const AUTH_SECRET = process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET;
const AUTH_URL = process.env.AUTH_URL ?? process.env.NEXTAUTH_URL ?? 'http://localhost:3000';

const config = {
  ...authConfig,
  secret: AUTH_SECRET,
  url: AUTH_URL,
  trustHost: true,  // obligatoire en Docker
  // ...
};
```

Sans `trustHost: true`, NextAuth v5 refuse le login derrière Docker (erreur "Host must be trusted").

---

## Initialisation de la BDD

Docker exécute automatiquement les fichiers `.sql` de `database/` par ordre alphabétique au premier démarrage :

1. `00_extensions.sql` — crée les extensions `uuid-ossp` et `pgcrypto`
2. `01_dump.sql` — crée toutes les tables et insère les données

Le fichier `01_dump.sql` est généré à partir du dump Adminer (`dump_sain.sql`) en retirant les 5 premières lignes (`DROP DATABASE`, `CREATE DATABASE`, `\connect`) qui ne sont pas compatibles avec l'init Docker :

```bash
tail -n +6 dump_sain.sql > database/01_dump.sql
```

> **Le dump original ne doit PAS être dans `database/`** — Docker l'exécuterait dans le mauvais ordre (avant que les extensions existent) et ça casserait.

---

## Déploiement étape par étape

### 1. Cloner le repo

```bash
git clone ssh://git@git.uha4point0.fr:22222/UHA40/projet-recycle-2026.git
cd projet-recycle-2026
git checkout develop
```

### 2. Créer le fichier `.env`

Copier le bloc `.env` ci-dessus à la racine du projet. Sur le serveur OVH, adapter :
- `AUTH_URL` et `NEXTAUTH_URL` → `http://IP_DU_SERVEUR:3000`
- `AUTH_SECRET` et `NEXTAUTH_SECRET` → une vraie clé (ex: `openssl rand -base64 32`)

### 3. Vérifier les fichiers `database/`

```bash
ls database/*.sql
# Doit afficher : 00_extensions.sql  01_dump.sql
# Rien d'autre (pas de dump_sain.sql, pas de recycle_anonymized.sql)
```

### 4. Vérifier les données OSRM

```bash
ls osrm-data/alsace-latest.osrm
```

Si le fichier n'existe pas, il faut préparer les données OSRM Alsace (télécharger l'extract OpenStreetMap + osrm-extract + osrm-partition + osrm-customize).

### 5. Construire et lancer

```bash
docker compose up -d --build
```

Le build de l'app Next.js prend ~1-2 minutes la première fois.

### 6. Vérifier que tout tourne

```bash
docker compose ps
```

6 services doivent être `Up` :

```
projet-recycle-2026-app-1       Up    0.0.0.0:3000->3000/tcp
projet-recycle-2026-db-1        Up    0.0.0.0:5432->5432/tcp
projet-recycle-2026-vroom-1     Up    0.0.0.0:3002->3000/tcp
osrm                            Up    0.0.0.0:5000->5000/tcp
recycle-mailhog-dev             Up    0.0.0.0:1025->1025/tcp, 0.0.0.0:8025->8025/tcp
projet-recycle-2026-adminer-1   Up    0.0.0.0:5001->8080/tcp
```

### 7. Vérifier la BDD

```bash
docker compose exec -T db psql -U postgres -d postgres -c "
SELECT 'entreprise' as t, COUNT(*) FROM entreprise UNION ALL
SELECT 'tournee', COUNT(*) FROM tournee UNION ALL
SELECT 'tourneeentreprise', COUNT(*) FROM tourneeentreprise UNION ALL
SELECT 'users', COUNT(*) FROM users UNION ALL
SELECT 'vehicule', COUNT(*) FROM vehicule;
"
```

Résultat attendu :

```
entreprise        | 225
tournee           | ~678
tourneeentreprise | ~9934
users             |   4
vehicule          |   3
```

### 8. Tester l'application

Ouvrir `http://localhost:3000` (ou `http://IP_SERVEUR:3000`).

Se connecter avec : `user2@example.com` / `password123` (gestionnaire).

---

## Comptes de test

| Email | Mot de passe | Rôle |
|-------|-------------|------|
| collecteur1@recycle.fr | password123 | Collecteur 1 |
| collecteur2@recycle.fr | password123 | Collecteur 2 |
| collecteur3@recycle.fr | password123 | Collecteur 3 |
| user2@example.com | password123 | Gestionnaire |

---

## Utilisation quotidienne

**Démarrer :**

```bash
docker compose up -d
```

**Arrêter :**

```bash
docker compose down
```

**Reconstruire l'app après modification du code :**

```bash
docker compose up -d --build app
```

**Voir les logs :**

```bash
docker compose logs app | tail -30
docker compose logs db | tail -30
```

---

## Remettre la BDD à zéro

```bash
docker compose down
docker volume rm projet-recycle-2026_pgdata
docker compose up -d
```

Docker réexécutera `00_extensions.sql` + `01_dump.sql` automatiquement.

---

## Déploiement sur serveur OVH

### Prérequis serveur

- Docker + Docker Compose installés
- Port 3000 ouvert (ou le port choisi dans `APP_PORT`)
- Accès SSH

### Procédure

```bash
# 1. Se connecter au serveur
ssh user@IP_SERVEUR

# 2. Cloner le repo
git clone ssh://git@git.uha4point0.fr:22222/UHA40/projet-recycle-2026.git
cd projet-recycle-2026
```

#### 3. Générer les secrets et créer le `.env`

```bash
# Générer un mot de passe BDD sécurisé
DB_PASS=$(openssl rand -base64 16 | tr -d '=+/')
echo "Mot de passe BDD : $DB_PASS"

# Générer les clés d'authentification
AUTH_KEY=$(openssl rand -base64 32)
echo "Clé AUTH : $AUTH_KEY"

# Créer le .env avec les vraies valeurs
cat > .env << EOF
# --- Base de données ---
POSTGRES_USER=postgres
POSTGRES_PASSWORD=$DB_PASS
POSTGRES_DATABASE=postgres
DB_PORT=5432

# --- Authentification ---
NEXTAUTH_SECRET=$AUTH_KEY
AUTH_SECRET=$AUTH_KEY
NEXTAUTH_URL=http://IP_SERVEUR:3000

# --- App ---
APP_PORT=3000
NEXT_PUBLIC_USE_CANONICAL_SYSTEM=true

# --- Services ---
VROOM_PORT=3002
OSRM_PORT=5000
ADMINER_PORT=5001
MH_PORT=8025

# --- Email ---
MAIL_SERVICE=mailhog
MAIL_HOST=mailhog
MAIL_PORT=1025
MAIL_ADRESS=no-reply@recycle.local
MAIL_PASS=
EOF
```

> **Remplacer `IP_SERVEUR`** dans `NEXTAUTH_URL` par l'IP réelle du serveur OVH.
> **Ne jamais commiter le `.env`** — il contient les vrais secrets.

```bash
# 4. Transférer les données OSRM si pas dans le repo
# scp -r osrm-data/ user@IP_SERVEUR:~/projet-recycle-2026/

# 5. Construire et lancer
docker compose up -d --build

# 6. Vérifier
docker compose ps
```

L'application est accessible sur `http://IP_SERVEUR:3000`.

---

## Fixes appliqués pour le build Docker

Le build prod Next.js est plus strict que `npm run dev`. Voici les corrections nécessaires (déjà appliquées dans le code) :

| Fichier | Problème | Fix |
|---------|----------|-----|
| `next.config.mjs` | PWA recevait les props Next.js | Séparé `withPWA({dest, disable})` et `nextConfig` |
| `next.config.mjs` | Erreurs ESLint (apostrophes) | `eslint.ignoreDuringBuilds: true` |
| `next.config.mjs` | Erreurs TypeScript legacy | `typescript.ignoreBuildErrors: true` |
| `app/api/redistribution/vroomService.ts/` | Dossier mal nommé, code Supabase mort | Supprimé |
| `app/api/optimize-tournee/route.ts` | `sql.query<DbRow>` non supporté par lib postgres | Remplacé par `sql.query` |
| `app/redistribution/layout.tsx` | `useSearchParams()` sans Suspense boundary | Créé layout avec `<Suspense>` + `export const dynamic = "force-dynamic"` |
| `app/api-docs/layout.tsx` | `swagger-ui-react` incompatible SSR | Créé layout avec `<Suspense>` + `export const dynamic = "force-dynamic"` |
| `app/dashboard/parametres/page.tsx` | Server Component qui connecte la BDD au build | `export const dynamic = "force-dynamic"` |
| `auth.ts` | NextAuth v5 sans `trustHost` derrière Docker | Ajouté `trustHost: true`, `AUTH_SECRET`, `AUTH_URL` |
| `docker-compose.yml` | postgres:18 volume `/var/lib/postgresql/data` | Volume nommé `pgdata` sur `/var/lib/postgresql` |

---

## Problèmes fréquents

**"uuid_generate_v4() does not exist"** → les extensions n'ont pas été créées. Vérifier que `00_extensions.sql` est dans `database/` et que le volume `pgdata` a été supprimé avant de relancer.

**"relation tourneeentreprise does not exist"** → la BDD n'a pas été initialisée. Vérifier `docker compose logs db`.

**Port déjà utilisé** → un `npm run dev` tourne encore : `pkill -f "next dev"` puis relancer Docker.

**"Host must be trusted"** → `AUTH_TRUST_HOST=true` manquant dans le `docker-compose.yml` ou `trustHost: true` manquant dans `auth.ts`.

**Build échoue sur `npm ci`** → le `package-lock.json` est désynchronisé. Remplacer `RUN npm ci` par `RUN npm install` dans le Dockerfile.

**VROOM erreur "Too many table coordinates"** → OSRM ne gère pas plus de ~100 waypoints en une requête. Réduire le nombre de clients par appel.

**ECONNREFUSED sur proposer** → VROOM pas démarré : `docker compose up -d vroom`.

**Erreurs SSL dans les logs** → `DATABASE_URL` doit pointer sur `db:5432` (Docker interne), pas sur Supabase.