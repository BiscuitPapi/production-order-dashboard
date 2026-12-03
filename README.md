# Production Order Dashboard

An ERP module for production managers to view, create and update manufacturing
production orders. Vue 3 frontend, Express 5 API, SQLite.

**Live demo:** https://production-order-dashboard.onrender.com

The free instance sleeps when idle, so the first load can take about a minute.
Data resets to the seed data on every restart or redeploy. See
[deployment](docs/deploy.md).

![The dashboard at 1280px wide: the New order form in one row above the Orders table. Six seeded orders sorted by due date, each with a status badge (Completed, In Progress, Pending), a priority badge (High · 77, High · 75, Medium · 49, Low · 4, Low · 30, or a dash for the completed order) and buttons for the allowed status changes.](docs/screenshots/dashboard.png)

More detail: [API reference](docs/api.md) · [data model](docs/data-model.md) ·
[deployment](docs/deploy.md) · [accessibility](docs/accessibility.md) ·
[AI log](docs/ai-log.md)

## Features

A production manager can:

- **See all orders** in a table: order ID, product, quantity, status, priority
  and due date. The list has 20 orders per page, with Previous and Next.
- **Sort by due date or by priority.** The sort is kept when paging.
- **Create an order:** product name, quantity and due date, checked in the
  browser and again by the server. Errors appear next to the field they belong
  to.
- **Change an order's status** with buttons that offer only the allowed moves:
  Start, Complete, Back to Pending. Completed is final.
- **See which orders to do first.** Each open order has a priority score from 0
  to 100 and a level (High, Medium, Low), worked out from how soon it is due and
  how large it is. It is a **rule-based heuristic, not machine learning**; the
  formula is in [docs/api.md](docs/api.md#priority).
- **Use it with a keyboard, a screen reader or a phone:**
  - status and priority are written as text, not shown by colour alone
  - changes are announced
  - the layout works from 320px wide

  See [docs/accessibility.md](docs/accessibility.md).

## Setup

**Prerequisites:** Node 24 (if you use nvm, `nvm use` reads `.nvmrc`) and npm.

```bash
git clone https://github.com/BiscuitPapi/production-order-dashboard.git
cd production-order-dashboard
```

**Backend** (terminal 1). The API listens on http://localhost:3000:

```bash
cd backend
npm ci
npm run seed   # adds 6 sample orders to an empty database (backend/data/orders.db)
npm run dev
```

**Frontend** (terminal 2). Vite forwards `/api` to the backend:

```bash
cd frontend
npm ci
npm run dev
```

Then open **http://localhost:5173**.

The seed dates are **relative to the day you seed**: some orders are overdue,
some due soon, and one is completed. Seeding only fills an empty database. To
start again, stop the backend, delete `backend/data/orders.db` (and the
`orders.db-wal` and `orders.db-shm` files next to it), and run `npm run seed`
again.

**Tests, lint and build** (run each in `backend/` and in `frontend/`):

```bash
npm test
npm run lint
npm run build
```

**Local production run.** These are the same build and start commands Render
uses: Express serves the built frontend and the API from one port.

```bash
# from the repo root
cd frontend && npm ci && npm run build && cd ../backend && npm ci && npm run build
STATIC_DIR=../frontend/dist DATABASE_PATH=/tmp/orders-deploy-check.db SEED_ON_BOOT=true npm start
```

Open http://localhost:3000. Afterwards, delete the scratch database:
`rm -f /tmp/orders-deploy-check.db /tmp/orders-deploy-check.db-wal /tmp/orders-deploy-check.db-shm`.

**Environment variables** (backend; paths are relative to `backend/`):

| Name | Default | What it does |
|---|---|---|
| `PORT` | `3000` | Port the server listens on. Render sets it. |
| `DATABASE_PATH` | `./data/orders.db` | SQLite file. Used by the server and by `npm run seed`. |
| `STATIC_DIR` | unset (API only) | Folder with the built frontend. It must contain `index.html`, or the server exits with a clear message. |
| `SEED_ON_BOOT` | unset (off) | Seeds an empty database at startup. Only the exact value `true` turns it on. |

All of these steps were run on a fresh clone of `main` on 2026-12-04 with Node
24.5.0.

## Technical choices

| Choice | Why |
|---|---|
| **Vue 3 + Pinia + TypeScript** | Small, readable components. One store owns the list state, so components never call `fetch`. Strict types catch shape mistakes early. |
| **Express 5** | A minimal, well-known HTTP layer. Version 5 forwards errors from async handlers to the error handler without wrappers. |
| **better-sqlite3** | One file, no server to run, synchronous and fast. A `STRICT` table and `CHECK` constraints guard the data ([data model](docs/data-model.md)). |
| **zod** | One schema both validates a request and gives its TypeScript type. Every problem is reported, not only the first. |
| **Jest + supertest** | Backend tests run the real Express app in memory, with no network or port. |
| **Vitest + Vue Test Utils** (jsdom) | Same config as Vite; components are mounted and driven the way a user would. |
| **Node 24 LTS** | Current LTS (Node 25 is end-of-life); Render also uses 24. Pinned in `.nvmrc` and `engines`. |
| **TypeScript ~6.0** | The lint and test tooling doesn't support TypeScript 7 yet (see [CLAUDE.md](CLAUDE.md), "Dependency pins"). |
| **One Render web service** | Express serves the API and the built frontend from one origin, so there's no CORS and only one thing to deploy ([deploy](docs/deploy.md)). |
| **CSS only, with design tokens** | No UI library to learn or override. One stylesheet of tokens, and a test checks their contrast. |
| **No client-side router, no SPA fallback** | It's one page. Unknown paths get a plain 404 instead of the app, so typos aren't hidden. |
| **axe-core, dev-only** | Automated accessibility checks in the unit tests. Not shipped to users. |
| **Merge commits** | Each PR is merged with a merge commit ("Merge pull request #N"), so every issue's small commits stay visible in the history. |

## Architecture

```mermaid
flowchart LR
  U([Browser]) --> C[Vue components]
  C --> S[Pinia store]
  S --> A["API client<br/>fetch /api/..."]
  A -->|JSON over HTTP| R[Express routes]
  subgraph Backend [Express app: createApp]
    R --> Ctl[Controllers<br/>HTTP + zod validation]
    Ctl --> Svc[Services<br/>transitions, priority]
    Svc --> Repo[Repository<br/>SQL]
  end
  Repo --> DB[(SQLite)]
  St[express.static<br/>frontend/dist] -. production only .-> U
```

**Backend layers** (routes → controllers → services → repository):
- **Controllers** handle HTTP only: they parse and validate input with zod, call
  a service, and send JSON.
- **Services** hold the business rules: the allowed status changes and the
  priority score (`calculatePriority`, a pure function).
- **Only the repository touches the database**, through prepared statements.

**Errors** always have one shape, `{ "error": { "message": "…", "details": … } }`,
with `details` optional. One error handler maps them to status codes:
- **400:** validation, or malformed JSON
- **404:** unknown order or route
- **409:** a status change that isn't allowed
- **500:** anything else. The message is generic; the cause is logged and never
  sent to the client.

The full list is in [docs/api.md](docs/api.md#errors).

**`createApp(db, { now, staticDir })`** builds the app from an injected database
and clock:
- `server.ts` passes a real file and `new Date`.
- Tests pass an in-memory database and a fixed time, so "today" is predictable.
- `server.ts` reads the config first and fails fast on bad values.

**In production**, `STATIC_DIR` points at `frontend/dist`. Express mounts
`express.static` **after** the `/api` routes and the `/api` 404 handler, so an
unknown `/api/...` path still gets the JSON error, never `index.html`.

## Assumptions

- **"Today" means today in UTC.** A new order's `dueDate` must not be before
  today, using the server's current date in UTC. Near midnight this can differ
  from a user's local date by one day.
