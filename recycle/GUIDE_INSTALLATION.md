# Guide d'installation - RecycleDashboard

## Liens utiles

| Ressource | Lien |
|-----------|------|
| Gestion de projet (Jira) | `<lien Jira>` |
| Dépôt de sources (Git) | `https://git.uha4point0.fr/UHA40/projet-recycle-2026` |

---

## Structure du dépôt Git

```
projet-recycle-2026/
├── recycle/                          # Application Next.js (front + API routes)
│   ├── app/
│   │   ├── api/                      # Endpoints REST
│   │   ├── redistribution/           # Page redistribution automatisée
│   │   ├── dashboard/                # Pages gestionnaire
│   │   ├── collecteur/               # Pages collecteur terrain
│   │   └── login/                    # Page authentification
│   ├── components/
│   │   ├── redistribution/           # Kanban, carte, sidebar redistribution
│   │   └── ui/                       # Composants UI génériques (button, card...)
│   ├── lib/
│   │   └── redistribution/           # PE, gestion erreurs, types, mocks
│   │       ├── errors.ts
│   │       ├── procedureEvaluation.ts
│   │       ├── types.ts
│   │       ├── mocks.ts
│   │       ├── dataRedistribution.ts # Requêtes SQL redistribution
│   │       └── utils.ts              # Utilitaires (timeToSecondes, getCreneauPourArrivee)
│   ├── types/
│   │   └── redistribution.ts         # Types TypeScript globaux redistribution
│   ├── __tests__/
│   │   └── redistribution/           # Tests unitaires PE et errors
│   ├── solver-service/               # Service OR-Tools Python (optimisation VRPTW)
│   │   ├── main.py
│   │   ├── requirements.txt
│   │   └── Dockerfile
│   ├── public/                       # Assets statiques (icônes, images, PWA)
│   ├── next.config.mjs
│   ├── middleware.ts
│   └── GUIDE_INSTALLATION.md
├── docker/
│   └── vroom/
│       └── config.yml                # Configuration du service VROOM
├── osrm-data/                        # Données cartographiques OSRM (générées par initOSRM.sh)
├── docker-compose.yml                # Lance VROOM + OSRM ensemble
├── initOSRM.sh                       # Script initialisation OSRM (à lancer depuis la racine, une seule fois)
└── .env.example                      # Template variables d'environnement
```

**Branches Git :**
- `main` — version stable livrée au client
- `develop` — branche d'intégration, base de toutes les PR
- `REC-XXX-description` — branche de fonctionnalité par ticket Jira

> Toujours créer une branche depuis `develop` et merger via Pull Request.

---

## Outils à installer

### IDE

#### WebStorm (recommandé)

L'équipe utilise **WebStorm** (JetBrains). La configuration ESLint et TypeScript est automatiquement détectée.

Téléchargement : https://www.jetbrains.com/webstorm/

**Plugins à activer dans WebStorm :**
- ESLint — `Settings > Languages > JavaScript > Code Quality > ESLint` → cocher *Automatic ESLint configuration*
- Prettier — `Settings > Languages > JavaScript > Prettier` → cocher *On save*
- Docker — pour gérer les containers VROOM/OSRM depuis l'IDE

#### VSCode (alternative)

Téléchargement : https://code.visualstudio.com/

**Extensions à installer :**
- ESLint (`dbaeumer.vscode-eslint`)
- Prettier (`esbenp.prettier-vscode`)
- Tailwind CSS IntelliSense (`bradlc.vscode-tailwindcss`)
- Docker (`ms-azuretools.vscode-docker`)
- TypeScript Vue Plugin (si besoin)

Créer `.vscode/settings.json` à la racine de `recycle/` :

```json
{
  "editor.formatOnSave": true,
  "editor.defaultFormatter": "esbenp.prettier-vscode",
  "eslint.validate": ["javascript", "javascriptreact", "typescript", "typescriptreact"]
}
```

---

### Versions requises

| Outil | Version minimale | Lien |
|-------|-----------------|------|
| Node.js | 18 (recommandé : 20 LTS) | https://nodejs.org |
| npm | 9 (inclus avec Node.js) | — |
| Docker | 24+ | https://docs.docker.com/get-docker/ |
| Docker Compose | 2.x (inclus avec Docker Desktop) | — |
| Git | 2.x | https://git-scm.com |

Vérifier les versions installées :

```bash
node -v
npm -v
docker -v
docker compose version
git --version
```

---

### Dépendances Node.js

```bash
cd recycle
npm install
```

**Dépendances principales notables :**

| Package | Rôle |
|---------|------|
| `next` 14 | Framework React |
| `@vercel/postgres` | Client BDD Neon |
| `next-auth` | Authentification |
| `@dnd-kit/core` + `@dnd-kit/sortable` + `@dnd-kit/utilities` | Drag & drop kanban redistribution |
| `leaflet` + `react-leaflet` | Carte interactive |

**Dépendances de développement et tests :**

| Package | Rôle |
|---------|------|
| `jest` | Runner de tests unitaires |
| `ts-jest` | Transformateur TypeScript pour Jest |
| `@types/jest` | Types TypeScript pour Jest |
| `typescript` | Typage statique |

> ⚠️ Ne pas installer `react-beautiful-dnd` — remplacé par `@dnd-kit`. L'ancien package est incompatible avec React 18.

**Configuration Jest** — vérifier que `package.json` contient :

```json
"jest": {
  "preset": "ts-jest",
  "testEnvironment": "node"
}
```

**Configuration Next.js** — vérifier que `next.config.mjs` contient :

```js
const nextConfig = {
  reactStrictMode: false, // requis pour dnd-kit
};
```

---

### Solver-service OR-Tools (optionnel)

Le dossier `recycle/solver-service/` contient un microservice Python indépendant basé sur OR-Tools. Il n'est **pas lancé par `docker compose up`** — c'est une alternative à VROOM pour l'optimisation VRPTW.

Pour le lancer séparément :

```bash
cd recycle/solver-service
docker build -t solver-service .
docker run -p 8000:8000 solver-service
```

> Non requis pour le développement standard. VROOM est utilisé par défaut.

---

## Procédure pour lancer le projet en développement

### Étape 1 — Cloner le dépôt

```bash
git clone https://git.uha4point0.fr/UHA40/projet-recycle-2026.git
cd projet-recycle-2026
```

### Étape 2 — Initialiser OSRM (une seule fois)

> ⚠️ **Important** — Cette commande doit être exécutée **depuis la racine du projet** (`projet-recycle-2026/`), pas depuis `recycle/`.

Ce script télécharge les données cartographiques **Alsace + Franche-Comté** depuis Geofabrik, les fusionne avec osmium, puis prépare les données de routage pour OSRM.

```bash
# Depuis projet-recycle-2026/
chmod +x initOSRM.sh
./initOSRM.sh
```

> ⏱️ Le téléchargement et le preprocessing peuvent prendre 10 à 20 minutes.  
> La zone couverte est **Alsace + Franche-Comté**, ce qui couvre la totalité de la zone client (Mulhouse → Montbéliard → Sélestat).

### Étape 3 — Configurer les variables d'environnement

```bash
# Depuis projet-recycle-2026/
cp .env.example .env
```

Ouvrez `.env` et remplacez `OSRM_HOST` par votre adresse IP locale :

```bash
hostname -I   # affiche votre IP locale
```

Exemple :

```env
OSRM_HOST=192.168.1.42
OSRM_PORT=5000
VROOM_PORT=3002
```

Puis configurez les variables Next.js :

```bash
cd recycle
cp .env.example .env.local
```

Remplissez `.env.local` avec vos connection strings Neon (voir section **Mots de passe / adresses**).

### Étape 4 — Lancer VROOM et OSRM

```bash
# Depuis projet-recycle-2026/
docker compose up -d
```

Vérifier que les services tournent :

```bash
# OSRM — route Mulhouse → Montbéliard (test zone Franche-Comté)
curl "http://localhost:5000/route/v1/driving/7.3594,47.7620;6.8628,47.5076"

# VROOM
curl -X POST http://localhost:3002 \
  -H "Content-Type: application/json" \
  -d '{"jobs":[{"id":1,"location":[7.3594,47.7620]}],"vehicles":[{"id":1,"start":[7.3594,47.7620],"end":[7.3594,47.7620]}]}'
```

Les deux doivent retourner une réponse JSON sans erreur.

### Étape 5 — Lancer l'application Next.js

```bash
cd recycle
npm install
npm run dev
```

Ouvrez **http://localhost:3000/dashboard/** dans votre navigateur.

### Lancer les tests unitaires

```bash
cd recycle
npx jest
```

Résultat attendu : **30 tests passent** (module redistribution).

---

## Mots de passe / adresses / utilitaires

### Base de données — Neon

L'application utilise **Neon** (PostgreSQL managé). Une base PostgreSQL locale ne fonctionnera pas car le client `@vercel/postgres` requiert Neon.

Créer un compte gratuit : https://neon.tech

Dans le dashboard Neon, section *Connection Details*, sélectionnez **.env** dans le menu déroulant pour obtenir les variables au format prêt à coller dans `.env.local`.

Exemple de `.env.local` :

```env
POSTGRES_URL="postgresql://neondb_owner:motdepasse@ep-xxx-pooler.eu-central-1.aws.neon.tech/neondb?sslmode=require"
POSTGRES_PRISMA_URL="postgresql://neondb_owner:motdepasse@ep-xxx-pooler.eu-central-1.aws.neon.tech/neondb?sslmode=require&pgbouncer=true&connect_timeout=15"
POSTGRES_URL_NO_SSL="postgresql://neondb_owner:motdepasse@ep-xxx-pooler.eu-central-1.aws.neon.tech/neondb"
POSTGRES_URL_NON_POOLING="postgresql://neondb_owner:motdepasse@ep-xxx.eu-central-1.aws.neon.tech/neondb?sslmode=require"
POSTGRES_USER="neondb_owner"
POSTGRES_HOST="ep-xxx-pooler.eu-central-1.aws.neon.tech"
POSTGRES_PASSWORD="motdepasse"
POSTGRES_DATABASE="neondb"
NEXTAUTH_SECRET=testsecret1234567890abcdefghijklm
NEXT_PUBLIC_USE_CANONICAL_SYSTEM=true
```

### Comptes de test

| Email | Mot de passe | Rôle |
|-------|-------------|------|
| `user1@example.com` | `password123` | Collecteur |
| `user2@example.com` | `password123` | Gestionnaire |
| `user3@example.com` | `password123` | Gestionnaire |
| `user4@example.com` | `password123` | Collecteur |
| `user5@example.com` | `password123` | Collecteur |
| `user6@example.com` | `password123` | Collecteur |

Le **gestionnaire** a accès au dashboard complet.  
Le **collecteur** a accès à la vue terrain uniquement.

### Ports par défaut

| Service | Port | Variable dans `.env` |
|---------|------|----------------------|
| Next.js | 3000 | — |
| VROOM | 3002 | `VROOM_PORT` |
| OSRM | 5000 | `OSRM_PORT` |
| Solver-service (OR-Tools) | 8000 | — (optionnel) |

Les ports VROOM et OSRM sont modifiables dans le fichier `.env` à la racine du projet.

---

## Données à l'initialisation — comment initialiser la BDD

### Importer les données

1. Dans le dashboard Neon, ouvrez le **SQL Editor**
2. Ouvrez `database/recycle_anonymized.sql` avec un éditeur de texte
3. Copiez tout le contenu et collez-le dans le SQL Editor
4. Cliquez sur **Run**

> Le fichier fait ~5 Mo. L'import peut prendre 30 secondes à 1 minute.  
> Si le SQL Editor rame, importez en deux fois : d'abord les `CREATE TABLE`, puis les `INSERT`.

### Vérifier l'import

```sql
SELECT 'users' AS table_name, count(*) AS lignes FROM users
UNION ALL SELECT 'entreprise', count(*) FROM entreprise
UNION ALL SELECT 'tournee', count(*) FROM tournee
UNION ALL SELECT 'tourneeentreprise', count(*) FROM tourneeentreprise;
```

Résultat attendu :

| table_name | lignes |
|---|---|
| users | 6 |
| entreprise | 20 |
| tournee | 9926 |
| tourneeentreprise | 2918 |

### Réinitialiser la BDD

Dans le SQL Editor Neon, exécutez :

```sql
DROP TABLE IF EXISTS tourneeentreprise, tournee, entreprise, users CASCADE;
```

Puis réimportez `recycle_anonymized.sql` depuis le début.

---

## Installation pour la production

> ⚠️ Ces instructions sont destinées au client. Suivez chaque étape dans l'ordre.

### Prérequis

Installer sur le serveur de production : Docker, Docker Compose, Node.js 20 LTS, Git.

### Étape 1 — Récupérer la version à déployer

```bash
git clone https://git.uha4point0.fr/UHA40/projet-recycle-2026.git
cd projet-recycle-2026
```

Récupérer le tag de la version à déployer (demandez le numéro de version à l'équipe) :

```bash
git checkout tags/v1.0.0   # remplacez v1.0.0 par le tag fourni par l'équipe
```

### Étape 2 — Initialiser OSRM (une seule fois)

```bash
chmod +x initOSRM.sh
./initOSRM.sh
```

### Étape 3 — Configurer les variables d'environnement

```bash
cp .env.example .env
```

Renseignez dans `.env` l'adresse IP du serveur et les ports disponibles :

```env
OSRM_HOST=<IP du serveur>
OSRM_PORT=5000      # modifier si ce port est déjà utilisé sur le serveur
VROOM_PORT=3002     # modifier si ce port est déjà utilisé sur le serveur
```

```bash
cd recycle
cp .env.example .env.local
```

Renseignez dans `recycle/.env.local` les variables de connexion Neon fournies par l'équipe.

### Étape 4 — Lancer les services

```bash
# Depuis la racine du projet
docker compose up -d

# Depuis le dossier recycle
cd recycle
npm install
npm run build
npm start
```

L'application est accessible sur le port 3000. Pour la rendre accessible depuis l'extérieur, configurez un reverse proxy (Nginx ou Caddy) vers `http://localhost:3000`.

### Étape 5 — Vérifier que tout fonctionne

Ouvrez `http://<IP du serveur>:3000/dashboard/` dans un navigateur et connectez-vous avec les identifiants fournis par l'équipe.

---

## Problèmes courants

| Problème | Solution |
|----------|----------|
| `error: relation "entreprise" does not exist` | La BDD n'a pas été importée — refaire l'étape d'initialisation |
| `error: password authentication failed` | Vérifier les connection strings dans `.env.local` |
| `VercelPostgresError: missing_connection_string` | `.env.local` absent ou `POSTGRES_URL` vide |
| VROOM ne répond pas | Vérifier que `docker compose up` tourne — `docker ps` |
| OSRM ne répond pas | Vérifier que `initOSRM.sh` a été exécuté depuis la racine et que `osrm-data/` n'est pas vide |
| Permissions refusées sur `osrm-data/` | `sudo chmod -R 777 osrm-data/` |
| `bash: ./initOSRM.sh: Permission non accordée` | `chmod +x initOSRM.sh` puis relancer |
| Tests Jest ne trouvent pas les modules | Vérifier le bloc `"jest"` dans `package.json` et que `ts-jest` est installé |