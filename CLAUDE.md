# Project: Production Order Dashboard (SuDu AI pre-task)

## Goal
ERP module: view, create, update production orders. Quality, tests and
documentation over extra features. Target about 6 hours. Do not over-engineer.

## Stack
- Frontend (/frontend): Vue 3, Vite, TypeScript, Pinia, Vitest
- Backend (/backend): Node 24 LTS, Express, TypeScript, better-sqlite3, zod, Jest, supertest
- CI: GitHub Actions. Hosting: Render (single service).

## Architecture (backend)
routes -> controllers -> services -> repository
Controllers handle HTTP only. Services hold business rules. Only repositories touch the DB.
Errors: { error: { message, details? } }. Status codes: 201, 400, 404, 409, 500.

## Conventions
- Conventional commits (feat, fix, docs, test, chore). Small commits.
- Strict TypeScript, no `any`. Every backend feature ships with tests.
- Frontend accessible by default: labels, keyboard, visible focus, ARIA where needed.
- No new dependencies without telling me why.

## Issues and PRs (use gh)
- Work only from an existing issue. If there is none, create it first with
  `gh issue create` (title, labels, acceptance criteria as a checklist) and read
  the number from the output. Never guess or invent issue numbers.
- One issue, one branch, one PR. Branch name: <type>/<n>-short-name.
- Before branching: git checkout main && git pull.
- Push only when I say "push". Then push and open the PR with `gh pr create`:
  summary, what was tested, and "Closes #<n>" in the body only if the PR completes
  every checklist item; otherwise "Refs #<n>". Never put it in commit messages.
- Never merge a PR. I merge. When I say "merged": checkout main, pull, prune,
  delete the local branch, and tell me the next issue.
- Never commit to main. Never force-push or run `npm audit fix --force`.
- Never print, read or write tokens or credentials.

## AI usage log
- At the end of each task, append an entry to docs/ai-log.md.
- Copy my prompt verbatim. Summarise your output in 1-3 sentences, or paste a short plan.
- Write "What I did with it" only from what I tell you; otherwise leave a clearly
  marked placeholder and remind me to fill it in before the PR is merged.
- No secrets or personal email in the log.

## Commands
- Backend and frontend (each in its folder): npm run dev | lint | test | build
- CI runs lint, test and build for both on every PR and on push to main.

## Project decisions
(Add as we go: TypeScript pin, transition rules, formula weights, etc.)

### Node version
Node 24 LTS: a supported LTS release and Render's default per its docs
(render.com/docs/node-version: 24.22.1 for services created from 2026-10-21).

### Dependency pins
- TypeScript `~6.0.3` (backend and frontend). TypeScript 7 is the latest, but
  typescript-eslint 8.x supports `>=4.8.4 <6.1.0` and ts-jest 29.x supports
  `>=4.3 <7`. Lift the pin once both support TS 7.
- `@types/node` `^24`, to match the Node 24 runtime rather than the latest types.
- Everything else uses normal `^` ranges.
- Backend tests: ts-jest runs with `isolatedModules` (needed for `nodenext`), so it
  only transpiles. `npm run build` runs `tsc --noEmit` over src and tests first so
  test type errors still fail CI.

### Order status transitions
Statuses: Pending, In Progress, Completed.
- Pending to In Progress
- In Progress to Pending
- In Progress to Completed
- Completed is final.
- Anything else is rejected with 409 (the service raises a typed domain error).
- A change to the same status (for example Pending to Pending) is rejected as an
  invalid transition (409).

### Default list order
Orders are listed by `due_date` ascending, then `id` ascending, so pages are stable.

### Due date "today"
`dueDate` must not be before today, and "today" is the date of the injected
clock (`createApp(db, { now })`) in UTC. Checked in request validation (zod), not
in the service. Near midnight this can differ from a user's local date.

### Priority formula
A rule-based heuristic, not machine learning. Computed on read, never stored.
- urgency = 1 if due today or earlier; otherwise max(0, 1 - daysUntilDue / 30)
- quantityFactor = min(quantity / 500, 1)
- score = round(100 * (0.7 * urgency + 0.3 * quantityFactor))
- level: High >= 70, Medium 40–69, Low < 40
- Completed orders: priority null
- "Today" is the injected clock's UTC date, as for due-date validation.
- Why 0.7/0.3: any overdue or due-today order is always High, regardless of
  size (the lowest is quantity 1: round(70.06) = 70); a large order far in the
  future cannot outrank an urgent one (from 30 days out the score is at most 30).
- Weights, caps and thresholds live as named constants in
  backend/src/services/priority.ts. Change them only with the owner's approval.
### Authentication (#14)
- Reads stay public: `GET /api/orders`, `GET /api/orders/:id`, `/api/health`.
  Writes (`POST /api/orders`, `PATCH /api/orders/:id`) need
  `Authorization: Bearer <token>`. Auth runs before validation.
- One demo user from env: `AUTH_USERNAME` and `AUTH_PASSWORD`; no users table.
  Credentials are compared as SHA-256 digests with `crypto.timingSafeEqual`, and
  both comparisons always run. If either is unset, login always fails (writes
  are effectively disabled) and startup logs a warning.
- `POST /api/auth/login { username, password }` -> 200 `{ token, expiresAt }`.
  Wrong credentials -> 401 with a generic message that doesn't say which part
  was wrong. The body is validated with zod.
- Tokens: HS256 signed with `JWT_SECRET` via `jose`; 1 hour expiry; subject =
  username. Verification allows only HS256 and uses the injected clock.
- Any 401 is `{ error: { message } }` with `WWW-Authenticate: Bearer`.
- `JWT_SECRET`: required when `NODE_ENV=production`. If set, it must be at
  least 32 characters in every environment. Outside production a missing secret
  falls back to a clearly named dev-only secret with a startup warning.
- Never log tokens, passwords or the secret. Tests use obvious fake values;
  real credentials live only in Render's environment.
- Frontend: the token is kept in the Pinia store and in sessionStorage (every
  access in try/catch), and is cleared on sign out and on any 401. A 401
  mid-session announces "Your session has expired. Please sign in again."
- `jose` 6 is ESM-only and the backend is CommonJS. Node 24 and TypeScript load
  it, but Jest's loader can't, so the Jest config transforms
  `node_modules/jose` with ts-jest (`allowJs`).
