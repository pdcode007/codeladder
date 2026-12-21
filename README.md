# CodeLadder

CodeLadder takes students from "what is GitHub?" to real company projects, one rung at a time:

1. **Git basics**: lessons, a skill check and a sandbox repo with a review bot.
2. **Open source**: **Replay mode** (re-solve already-fixed issues and compare with the real fix) and matched live issues.
3. **Company micro-tasks**: structured problem cards, ranked applicants and private ratings.
4. **Industry projects**: suggested teams, mentors, milestones with sign-off and weekly summaries.

Every skill links to proof (a replay, a PR, a rating, a sign-off). The **Explain-back check** asks three questions about your own merged diff before it counts.

---

## Quick start (demo mode, nothing to install but Node)

```bash
npm install
cp .env.example .env         # USE_MOCKS=true is the default
npm run dev                  # http://localhost:3000
```

In mock mode every API returns realistic in-memory data. A role switcher in the top bar moves between student, company, mentor and admin. `POST /api/demo/reset` (or Admin → Reset) restores the demo data. Edits to `mock/` need a dev-server restart.

Optional: run the AI service for live matching, team suggestions and explanations (see [AI service](#ai-service-servicesai)):

```bash
cd services/ai && python -m venv .venv && .venv/Scripts/pip install -r requirements-dev.txt   # macOS/Linux: .venv/bin/pip
npm run dev:ai               # http://localhost:8000/docs
```

## Real mode (database, GitHub sign-in, Claude)

1. Install Docker, then `docker compose up -d` (Postgres with pgvector, and Redis).
2. Fill in the `[secret]` values in `.env` (see [Environment](#environment)) and set `USE_MOCKS=false`.
3. `npm run db:migrate` creates the tables (with the `vector` extension).
4. `npm run seed` loads the same demo world as mock mode. `npm run reset` drops everything, migrates and seeds again.
5. `npm run dev:ai` (on the host, so replay tests can use Docker) and `npm run replay-image` once.
6. `npm run dev:worker` starts background jobs (issue sync, repo indexing, replay mining, weekly summaries).
7. `npm run dev` and sign in with GitHub. Usernames listed in `ADMIN_GITHUB_USERNAMES` become admins.
8. Open `/status` to see which parts are connected (H12).

## Deploy the web app on Vercel

1. Import the repo in Vercel and set **Root Directory** to `apps/web`. Vercel detects Next.js and the npm workspaces on its own. No `vercel.json` is needed.
2. Add environment variables in Vercel → Settings → Environment Variables (never commit them):
   - **Demo deploy:** `USE_MOCKS=true`, `DEMO_MODE=true`, `AUTH_SECRET` (any long random string).
   - **Real deploy:** every variable from [Environment](#environment). Set `APP_URL` to your Vercel URL, and update the GitHub OAuth callback to `https://<your-app>/api/auth/callback/github`.
3. Deploy. The build runs `prisma generate && next build`, which needs no database, so a demo deploy works with no DB at all.

Notes:

- The landing page is static (served from the CDN). Every other route is a serverless function.
- Mock-mode data lives in memory per function instance. On Vercel, demo edits (applications, ratings…) can reset between requests. Use real mode for anything persistent.
- Run Postgres (e.g. Neon or Supabase with pgvector), Redis (e.g. Upstash), the AI service and the worker elsewhere. Point `DATABASE_URL`, `REDIS_URL` and `AI_SERVICE_URL` at them, and run `npm run db:deploy -w @codeladder/web` once against the production database.

## Repository layout

| Path | What it is |
|---|---|
| `apps/web` | Next.js 16 app: UI, API routes (`app/api/**`), Auth.js, Prisma schema |
| `apps/worker` | BullMQ jobs |
| `services/ai` | FastAPI service: matching, grading, explanations, all LLM calls |
| `packages/types` | Shared TypeScript types; `ai.gen.ts` is generated from the AI service's OpenAPI |
| `mock` | Demo data used by mock mode and the seed |
| `prompts` | Every LLM prompt as Markdown ([prompts/README.md](prompts/README.md)) |
| `scripts` | Type generation and the replay image builder |

## Web app (`apps/web`)

- **Stack:** Next.js 16 App Router, React 19, Tailwind v4, shadcn (Base UI), Monaco, Auth.js 5 (GitHub), Prisma 7 + `@prisma/adapter-pg`, BullMQ.
- **API:** every handler uses the `route()` wrapper in `lib/server/`. It handles errors with request IDs, role checks, feature flags (`requireFlag`) and `?simulateError=1` for testing error states.
- **Services:** business logic lives in `lib/server/services/*`. Each function has a mock branch (`USE_MOCKS=true`) and a Prisma branch.
- **Pages:**
  - Student pages are under `/student/*`, company pages under `/company/*`, mentor pages under `/mentor/*`.
  - Admin tools are at `/admin`, the connection page at `/status`, public profiles at `/p/[username]`, invites at `/invite/[token]`.
  - Every screen has loading, empty and error states (`components/shared/states.tsx`).
- **Auth and route protection:** `proxy.ts` (Next 16's middleware) guards the app areas. In mock mode it sets the demo role cookie instead.
- **Webhooks:** `POST /api/webhooks/github` is HMAC-verified and handles forks, PRs on the sandbox and skill-check repos, merged PRs (evidence + explain-back) and pushes (team activity).
- **Lessons:** Markdown files in `content/lessons/`. Front matter sets `id`, `order`, `title`, `summary` and `minutes`. Each `## Step title {#step-id}` starts a step, and a ```` ```command ```` block becomes a copyable command.
- **Scripts:**
  - `dev`, `build`, `lint`.
  - `typecheck` runs `next typegen` first.
  - `db:generate`, `db:migrate`, `db:deploy`.
  - `seed` runs `prisma/seed.ts`. It is idempotent and uses the mock IDs, so links match demo mode.
  - `reset` drops the database, migrates and seeds.

## AI service (`services/ai`)

See [services/ai/README.md](services/ai/README.md). It's a FastAPI app on port 8000 with one route per AI feature. It runs without an API key, using deterministic fallbacks, the answer cache and recorded answers.

## Worker (`apps/worker`)

| Job | Schedule | What it does |
|---|---|---|
| `sync-issues` | every 6 h | Good-first issues from `CURATED_REPOS`, tagged with skills by the AI service; stale ones removed |
| `mine-replays` | daily 03:00 | Merged PRs (<50 lines, touching a test, closing an issue) become replay issues with a file snapshot and real diff |
| `index-repo` | on demand | Shallow-clones a repo from `DEMO_REPOS` and sends text files to `/index/repo` for the explainer |
| `weekly-summary` | Monday 08:00 | Plain-English summary of each team's week |

```bash
npm run dev:worker                                              # needs Redis
npm run enqueue -w @codeladder/worker -- index-repo repo=owner/name
npm run enqueue -w @codeladder/worker -- sync-issues --inline   # run now, no Redis
```

## Scripts (`scripts/`)

- `npm run generate-types`: dumps the AI service's OpenAPI schema and regenerates `packages/types/src/ai.gen.ts`. Run it after changing `services/ai/app/schemas.py`.
- `npm run replay-image`: builds `codeladder/replay-cart-utils:latest`, the sandbox image for the seeded replay issue. Dependencies install at build time, and tests later run with `--network none`.

## Mock data (`mock/`) and types (`packages/types`)

- `mock/` holds students, companies, mentors, skills, lessons, replay and live issues, problems, applications, teams, milestones, explain-backs and notifications.
  - The demo student is **Aarav (s1)**, the demo company is **Nimbus Labs (c1)** and the demo mentor is **m1**.
  - The same records seed the database.
- `packages/types` has two parts:
  - `domain.ts` holds the API shapes the UI uses.
  - `ai.ts` re-exports the generated AI-service types under readable names.

## Environment

Everything lives in a single root `.env`, copied from `.env.example`. The web app, Prisma, the worker and the AI service all read it. **Never commit `.env`; it is git-ignored.**

| Variable | Needed for |
|---|---|
| `USE_MOCKS`, `DEMO_MODE` | Mock data; demo role switcher and admin impersonation |
| `DATABASE_URL`, `REDIS_URL` | Real mode (defaults match `docker-compose.yml`) |
| `AUTH_SECRET`, `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` | GitHub sign-in |
| `GITHUB_APP_ID`, `GITHUB_APP_PRIVATE_KEY`, `GITHUB_WEBHOOK_SECRET` | Webhooks and sandbox bot comments |
| `GITHUB_TOKEN` | Optional: higher rate limits for jobs |
| `SANDBOX_REPO`, `SKILL_CHECK_REPO`, `CURATED_REPOS`, `DEMO_REPOS` | Which repos the platform uses |
| `LLM_API_KEY`, `LLM_MODEL`, `LLM_EFFORT` | Claude (default `claude-opus-5-5`) |
| `OLLAMA_URL`, `OLLAMA_MODEL` | Local fallback model |
| `LLM_OFFLINE`, `LLM_RECORD` | Offline demo with recorded answers (H2) |
| `REPLAY_DOCKER` | Run replay tests in Docker |

## Checks

```bash
npm run typecheck && npm run lint
cd services/ai && .venv/Scripts/python -m pytest -q
```
