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

## Testing strategy

**372 automated tests:** 165 backend (Jest, 10 files) and 207 frontend (Vitest,
12 files). All pass, counted on 2026-12-04.

| Side | Level | What | Files |
|---|---|---|---|
| Backend | Unit | The priority formula (pure function), the service rules (with an in-memory fake repository), config parsing | `priority`, `order.service`, `config` |
| Backend | Integration, real SQLite in memory | Schema and constraints, repository queries, seeding, startup | `database`, `order.repository`, `seed`, `startup` |
| Backend | Integration, HTTP | The whole app through `createApp` and supertest: status codes, error shapes, paging, sorting, static serving | `orders.api`, `health`, `static` |
| Frontend | Unit | API client (with `fetch` mocked), Pinia store, transition and form rules, date helpers, CSS token contrast and rules | `api/orders`, `stores/orders`, `domain/*`, `utils/date`, `styles/*` |
| Frontend | Component | Form, list and badges mounted in jsdom with Vue Test Utils: validation, focus after each action, live-region text, paging and sorting | `CreateOrderForm`, `OrderList`, `PriorityBadge`, `App` |
| Frontend | Accessibility | axe-core on the whole app in five states, plus structure checks (lang, one h1, labels, landmarks) | `a11y` |

How the tests stay reliable:
- **Injected clock and in-memory database.** `createApp(db, { now })` and the
  service's `clock` let tests fix "today". Each backend test opens a fresh
  `:memory:` database, so tests don't share state.
- **Timezone tests:**
  - The form's "today" uses the browser's local date. Its tests run near
    midnight in other timezones.
  - Priority counts days in UTC. Its tests cross a DST change and a leap day.
- **Accessibility checks:** the contrast test reads the colours from
  `base.css`, so a colour change that breaks WCAG AA fails CI. jsdom can't
  compute colours, so axe runs with its contrast rule off.
- **Checking that tests fail when the code is broken.** In #5, #6, #8 and #9,
  the code was broken on purpose to confirm the tests caught it, then restored
  (never committed):
  - **#5:** one broken assertion made `npm test` exit with code 1.
  - **#6:** the local-date helper switched to UTC.
  - **#8:** a weaker colour, a missing label, and the old focus code.
  - **#9:** day counting in local time, and the rounding guard removed.
- **No end-to-end browser tests.** Browser checks were manual (below).

**CI** (`.github/workflows/ci.yml`) has two jobs, `backend` and `frontend`. Each
runs `npm ci`, lint, test and build on every pull request and every push to
`main`. A repository ruleset on `main` is configured to require a pull request
and both checks before merging, and it blocks force pushes.

**Manual checks done so far:**
- headless Chrome at 320, 375, 768 and 1280px: no sideways page scroll, all
  controls at least 44px, tab order and focus ring on every stop, reduced
  motion (#8)
- the priority-sorted list at 320 and 1280px (#9)
- the live deploy: the seeded orders load, creating an order, changing a
  status, and the JSON 404 (#7)
- these setup steps on a fresh clone (#10)

**Pending:** a VoiceOver walkthrough (#13).

## Scalability

**Today:**
- **Paging everywhere:** `limit` defaults to 20 and is capped at 100, so no
  request returns the whole table.
- **Indexes** on `status` and `due_date`, the filter and the default sort.
- **Prepared statements,** created once per app and reused.
- **A stateless API** apart from the database: no sessions or in-memory state.
  Every request can be served from the SQLite file alone.

**Next steps, as load grows:**

| Step | What it gives | Trade-off |
|---|---|---|
| **Postgres** behind the repository | A managed, shared database with backups and concurrent writers. Only `backend/src/repositories/` and schema migrations change; services, controllers and the API stay as they are. | Another service to run and pay for, and async queries instead of synchronous ones. |
| **Several app instances** behind a load balancer | More requests per second, and no single point of failure. Possible only **after** the database is external: SQLite is a local file. | Logs and metrics need collecting from several places. |
| **Caching** list responses: HTTP `ETag`/`Cache-Control`, or a short-TTL cache (seconds) keyed by query | Fewer identical queries when many people watch the same list. Worth it only when reads far outnumber writes and the database is the bottleneck. | Lists can be slightly stale, and creates and status changes must invalidate the cache. |
| **Priority sort in the database** | Today `sort=priority` scores the whole filtered set in memory. It could move to an SQL expression (`julianday`) or to a precomputed column with an index, refreshed daily ([details](docs/api.md#sorting-by-priority-limits)). | The formula then lives in SQL too, or a daily job has to run. |
| **Background jobs** | Imports, notifications and the daily priority refresh, off the request path. | A queue and workers to run and monitor. |

## Microservices path

**Start as a modular monolith**, which is what this is. One team, one deploy,
and one database transaction for each change are the cheapest setup. The layers
(routes, controllers, services, repository) already mark where the module could
be cut out later.

**What would split first:** integrations with other systems, such as a MES on
the shop floor or a company-wide ERP. They are slow, they fail in their own
ways, and they scale differently from the orders core. A separate
**integrations service** would keep their outages away from planners using the
dashboard.

**How the parts would talk:**
- **Events from the orders service:** `OrderCreated` and
  `OrderStatusChanged`, written to an outbox table in the same transaction as
  the change, so no event is lost.
- **Other services subscribe** instead of calling the orders API in a loop.
- **An API gateway** in front of the services for routing, authentication and
  rate limits.

**Trade-offs, honestly:**
- **More to operate:** several deploys, centralised logs, tracing and
  monitoring.
- **Eventual consistency:** another service sees a status change a moment
  later, not in the same transaction.
- **Network failures** between services must be handled: retries, and
  idempotent consumers.

It's worth it only with several teams, or parts with clearly different load or
reliability needs. At this module's size, it isn't yet.

## Assumptions

- **"Today" means today in UTC.** A new order's `dueDate` must not be before
  today, using the server's current date in UTC. Near midnight this can differ
  from a user's local date by one day.
