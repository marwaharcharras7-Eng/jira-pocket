# Jira in Your Pocket — Installation Windows

## Prérequis

1. **Node.js 20+** → https://nodejs.org/
2. **pnpm** → `npm install -g pnpm`
3. **Docker Desktop** → https://www.docker.com/products/docker-desktop/
4. **Git** (optionnel) → https://git-scm.com/

---

## Installation rapide

### 1. Extraire le ZIP
Extrais le ZIP dans un dossier, ex: `C:\projets\jira-pocket`

### 2. Copier les fichiers d'environnement

```bash
# Dans le dossier racine du projet
copy pnpm-workspace.local.yaml pnpm-workspace.yaml
```

Crée `artifacts/api-server/.env` :
```
DATABASE_URL=postgres://jirapocket:jirapocket@localhost:5432/jira_pocket
CLERK_SECRET_KEY=sk_test_...
GROQ_API_KEY=gsk_...
ATLASSIAN_EMAIL=ton.email@domaine.com
ATLASSIAN_API_TOKEN=ton_token_atlassian
ATLASSIAN_HOST=bpmproject.atlassian.net
ALLOWED_ORIGINS=http://localhost:5173
AI_PROVIDER_DEFAULT=groq
```

Crée `artifacts/jira-pocket/.env.local` :
```
VITE_CLERK_PUBLISHABLE_KEY=pk_test_...
VITE_API_URL=
```

### 3. Démarrer la base de données PostgreSQL

```bash
docker compose up -d
```

### 4. Installer les dépendances

```bash
pnpm install
```

### 5. Initialiser la base de données

```bash
pnpm --filter @workspace/db run push
```

### 6. Lancer l'application

**Terminal 1 — API Server :**
```bash
pnpm --filter @workspace/api-server run dev
```

**Terminal 2 — Frontend :**
```bash
pnpm --filter @workspace/jira-pocket run dev
```

Ouvre **http://localhost:5173** dans ton navigateur.

---

## Clés API nécessaires

| Service | Où obtenir |
|---------|-----------|
| **Clerk** | https://clerk.com → créer une app → copier les clés |
| **Groq** | https://console.groq.com → API Keys → gratuit |
| **Atlassian** | Jira → Profil → Sécurité → API Token |

---

## Dépannage

- **Port 8080 occupé** : change `PORT=8080` dans l'env API server
- **pnpm not found** : `npm install -g pnpm` puis relancer le terminal
- **Docker not running** : ouvre Docker Desktop et attends qu'il démarre
