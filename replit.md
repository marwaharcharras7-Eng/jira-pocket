# Jira Pocket

Application de gestion de tickets Jira pour l'équipe CMV — interface mobile-first, dark mode, IA intégrée (AI Rewriter + Ask AI).

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — démarre l'API server (port 8080)
- `pnpm --filter @workspace/jira-pocket run dev` — démarre le frontend (port 5173)
- `pnpm run typecheck` — typecheck complet sur tous les packages
- `pnpm --filter @workspace/db run push` — push les changements de schéma DB (dev uniquement)

## Stack

- pnpm workspaces, Node.js 20+, TypeScript
- API: Express 5 + Clerk auth
- DB: PostgreSQL + Drizzle ORM
- Frontend: React + Vite + Tailwind + shadcn/ui
- AI: Groq (llama-3.3-70b-versatile) — provider principal

## Variables d'environnement requises

### `artifacts/api-server/.env`
```
DATABASE_URL=postgres://jirapocket:jirapocket@localhost:5432/jira_pocket
CLERK_SECRET_KEY=sk_test_...
GROQ_API_KEY=gsk_...          ← clé principale AI (gratuit sur console.groq.com)
ATLASSIAN_EMAIL=...
ATLASSIAN_API_TOKEN=...
ATLASSIAN_HOST=bpmproject.atlassian.net
ALLOWED_ORIGINS=http://localhost:5173
AI_PROVIDER_DEFAULT=groq
```

### `artifacts/jira-pocket/.env.local`
```
VITE_CLERK_PUBLISHABLE_KEY=pk_test_...
VITE_API_URL=
```

## Architecture AI

- **AI Rewriter** → route `/jira/rewrite` → Groq (llama-3.3-70b) avec function calling
- **Ask AI (Chat)** → route `/jira/chat` → Groq (llama-3.3-70b) sans function calling
- Fallback possible vers OpenRouter ou Gemini via `AI_PROVIDER_DEFAULT`

## User preferences

- App doit runner localement sur Windows
- Conserver Clerk pour l'authentification
- Ne pas modifier les fonctionnalités — seulement fixer l'IA

## Gotchas

- Toujours `cp pnpm-workspace.local.yaml pnpm-workspace.yaml` avant `pnpm install` en local
- Docker Desktop doit être démarré avant `docker compose up -d`
- Groq URL correcte : `https://api.groq.com/openai/v1/chat/completions` (pas `api.groq.ai`)
- OpenRouter URL correcte : `https://openrouter.ai/api/v1/chat/completions` (pas `api.openrouter.ai`)
