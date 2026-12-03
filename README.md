# Production Order Dashboard

An ERP module for production managers to view, create and update manufacturing
production orders. Vue 3 frontend, Express 5 API, SQLite.

**Live demo:** https://production-order-dashboard.onrender.com

**Demo login:** <demo username / password — filled in by Fahmi>. Viewing
orders needs no login; creating orders and changing status do.

The free instance sleeps when idle, so the first load can take about a minute.
Data resets to the seed data on every restart or redeploy. See
[deployment](docs/deploy.md).

![The dashboard at 1280px wide: the New order form in one row above the Orders table. Six seeded orders sorted by due date, each with a status badge (Completed, In Progress, Pending), a priority badge (High · 77, High · 75, Medium · 49, Low · 4, Low · 30, or a dash for the completed order) and buttons for the allowed status changes.](docs/screenshots/dashboard.png)

<details>
<summary>More screenshots: form validation, sorted by priority</summary>

![The New order form after pressing Create order with every field empty. Each field has a red border and its own error message below it: "Enter a product name.", "Enter a quantity." and "Enter a due date." Keyboard focus is on the Product Name field.](docs/screenshots/form-validation.png)

![The Orders table sorted by priority at 1280px wide. "Sort by" shows Priority, and the rows run from High · 77 and High · 75 through Medium · 49 to Low · 30 and Low · 4. The completed order, which has no priority, is last.](docs/screenshots/sorted-by-priority.png)

</details>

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
- **Sign in to make changes.** Anyone can view the list. Creating orders and
  changing status need the demo login; signed out, the form and the status
  buttons are replaced by a short message with a Sign in button.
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

Viewing works as is. **To sign in locally**, start the backend with a made-up
demo user instead (these values are examples, not real credentials):

```bash
AUTH_USERNAME=demo AUTH_PASSWORD=local-only-password npm run dev
```

Without them the backend warns at startup and sign-in always fails. It also
warns that it is using a dev-only `JWT_SECRET`, which is fine locally.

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
| `JWT_SECRET` | dev-only secret, with a warning | Signs sign-in tokens. **Required when `NODE_ENV=production`** (the server exits without it), and at least 32 characters wherever it is set. Generate with `openssl rand -base64 32`. |
| `AUTH_USERNAME` | unset | The single demo user's name. |
| `AUTH_PASSWORD` | unset | Its password. If either is unset, sign-in always fails and writes are disabled (startup warns). |

All of these steps were run on a fresh clone of `main` on 2026-12-04 with Node
24.5.0. The local sign-in step was added in #14 and checked on the working copy.

## Technical choices

| Choice | Why |
|---|---|
| **Vue 3 + Pinia + TypeScript** | Small, readable components. One store owns the list state, so components never call `fetch`. Strict types catch shape mistakes early. |
| **Express 5** | A minimal, well-known HTTP layer. Version 5 forwards errors from async handlers to the error handler without wrappers. |
| **better-sqlite3** | One file, no server to run, synchronous and fast. A `STRICT` table and `CHECK` constraints guard the data ([data model](docs/data-model.md)). |
| **zod** | One schema both validates a request and gives its TypeScript type. Every problem is reported, not only the first. |
| **jose** (JWT) | Maintained, no dependencies, built on Web Crypto. Verification allows only HS256 and takes the injected clock, so expiry tests are exact. It is ESM-only, so Jest transforms it ([CLAUDE.md](CLAUDE.md), "Authentication"). |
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
    Ctl --> Svc[Services<br/>transitions, priority, auth]
    Svc --> Repo[Repository<br/>SQL]
  end
  Repo --> DB[(SQLite)]
  St[express.static<br/>frontend/dist] -. production only .-> U
```

**Backend layers** (routes → controllers → services → repository):
- **Controllers** handle HTTP only: they parse and validate input with zod, call
  a service, and send JSON.
- **Services** hold the business rules: the allowed status changes, the
  priority score (`calculatePriority`, a pure function), and sign-in and token
  checks (`auth.service`).
- **Writes are guarded by middleware.** `requireAuth` runs on `POST` and `PATCH`
  before the controller, so a request without a valid token never reaches
  validation.
- **Only the repository touches the database**, through prepared statements.

**Errors** always have one shape, `{ "error": { "message": "…", "details": … } }`,
with `details` optional. One error handler maps them to status codes:
- **400:** validation, or malformed JSON
- **401:** missing, invalid or expired token, or wrong login (with
  `WWW-Authenticate: Bearer`)
- **404:** unknown order or route
- **409:** a status change that isn't allowed
- **500:** anything else. The message is generic; the cause is logged and never
  sent to the client.

The full list is in [docs/api.md](docs/api.md#errors).

**`createApp(db, { now, staticDir, auth })`** builds the app from an injected
database, clock and auth settings:
- `server.ts` passes a real file and `new Date`.
- Tests pass an in-memory database and a fixed time, so "today" and token expiry
  are predictable. Left out, `auth` means no demo user, so every write is
  rejected.
- `server.ts` reads the config first and fails fast on bad values.

**In production**, `STATIC_DIR` points at `frontend/dist`. Express mounts
`express.static` **after** the `/api` routes and the `/api` 404 handler, so an
unknown `/api/...` path still gets the JSON error, never `index.html`.

## Testing strategy

**478 automated tests:** 222 backend (Jest, 12 files) and 256 frontend (Vitest,
16 files). All pass, counted on 2026-12-04 after #14.

| Side | Level | What | Files |
|---|---|---|---|
| Backend | Unit | The priority formula (pure function), the service rules (with an in-memory fake repository), config parsing, sign-in and token checks (fixed clock, forged, expired and `alg: none` tokens) | `priority`, `order.service`, `config`, `auth.service` |
| Backend | Integration, real SQLite in memory | Schema and constraints, repository queries, seeding, startup | `database`, `order.repository`, `seed`, `startup` |
| Backend | Integration, HTTP | The whole app through `createApp` and supertest: status codes, error shapes, paging, sorting, login, 401s on writes, public reads, nothing logged on rejected tokens, static serving | `orders.api`, `auth.api`, `health`, `static` |
| Frontend | Unit | API clients (with `fetch` mocked), Pinia stores (including sessionStorage and sign-out on 401), transition and form rules, date helpers, CSS token contrast and rules | `api/*`, `stores/*`, `domain/*`, `utils/date`, `styles/*` |
| Frontend | Component | Forms, list, app bar and badges mounted in jsdom with Vue Test Utils: validation, focus after each action, live-region text, paging and sorting, signed-out views | `CreateOrderForm`, `SignInForm`, `AuthBar`, `OrderList`, `PriorityBadge`, `App` |
| Frontend | Accessibility | axe-core on the whole app in eight states (three of them signed out), plus structure checks (lang, one h1, labels, landmarks) | `a11y` |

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
`main`. A repository ruleset on `main` requires a pull request and both checks
before merging, and it blocks force pushes. It has no bypass actors, so it
applies to the owner too. The gate was tested on 2026-12-04 with a deliberately
failing PR ([#27](https://github.com/BiscuitPapi/production-order-dashboard/pull/27),
closed unmerged): with `backend` failing, GitHub reported the merge as
`BLOCKED`.

**Manual checks done so far:**
- headless Chrome at 320, 375, 768 and 1280px: no sideways page scroll, all
  controls at least 44px, tab order and focus ring on every stop, reduced
  motion (#8)
- the priority-sorted list at 320 and 1280px (#9)
- the live deploy: the seeded orders load, creating an order, changing a
  status, and the JSON 404 (#7)
- these setup steps on a fresh clone (#10)

**VoiceOver:** tested on 2026-12-04 with VoiceOver on macOS in Chrome on the
local build; no issues found ([results](docs/accessibility.md#screen-reader-voiceover), #13).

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

## AI Usage Log

Claude Code (Anthropic's coding agent) wrote most of the code under my
direction. Each issue started in plan mode: Claude Code proposed a plan, I
reviewed it and approved or changed it, and I approved the commands it ran.
A separate Claude chat session acted as reviewer and drafted many of the
prompts I sent; those entries are marked "Drafted with Claude (chat) acting as
reviewer" in the log. The Impeccable skill (v4.13.0,
github.com/pbakaus/impeccable) was used for design guidance only in #8; none
of its scripts were run.

| Date | Issue | What it was for | Entry |
|---|---|---|---|
| 2026-12-03 | — | Creating the labels and issues, and refining the backlog | [Backlog](docs/ai-log.md#2026-12-03-backlog-creation-and-refinement) |
| 2026-12-03 | #1 | Repo setup: CLAUDE.md, .gitignore, AI log template | [Project setup](docs/ai-log.md#2026-12-03-project-setup-1) |
| 2026-12-03 | #2 | Backend and frontend skeletons, lint/test/build, CI | [Skeleton + CI](docs/ai-log.md#2026-12-03-skeleton--ci-2) |
| 2026-12-03 | #3 | SQLite schema, repository, service, seed | [Data layer](docs/ai-log.md#2026-12-03-orders-data-layer-3) |
| 2026-12-03 | #4 | Orders API: validation, routes, error handler, API docs | [Orders API](docs/ai-log.md#2026-12-03-orders-api-4) |
| 2026-12-03 | #5 | API client, Pinia store, paged order list | [Order list](docs/ai-log.md#2026-12-03-frontend-order-list-5) |
| 2026-12-04 | #6 | Create form and status buttons | [Create and status](docs/ai-log.md#2026-12-04-create-form-and-status-update-6) |
| 2026-12-04 | #7 | Config, static serving and seed on boot for one Render service | [Deploy (code)](docs/ai-log.md#2026-12-04-deploy-to-render-as-one-web-service-7) |
| 2026-12-04 | #7 | First deploy: live URL and deploy notes | [Deploy (live)](docs/ai-log.md#2026-12-04-deploy-to-render-7) |
| 2026-12-04 | #8 | Design pass, then accessibility and small screens | [Accessibility](docs/ai-log.md#2026-12-04-accessibility-and-responsive-pass-with-a-design-pass-8) |
| 2026-12-04 | #9 | Priority score: formula, API sort, badge | [Priority](docs/ai-log.md#2026-12-04-priority-score-9) |
| 2026-12-04 | #10, #11 | This README | [README](docs/ai-log.md#2026-12-04-readme-10-11) |
| 2026-12-04 | #12 | Stakeholder paragraph (written by me) | [Stakeholder summary](docs/ai-log.md#2026-12-04-stakeholder-summary-12) |
| 2026-12-04 | #13 | Final QA: CI gate test, sweeps, screenshots | [Final QA](docs/ai-log.md#2026-12-04-final-qa-13) |

The verbatim prompts, the output summaries, and my "What I did with it" notes are
in [docs/ai-log.md](docs/ai-log.md).

## Stakeholder summary

Today, many production teams keep track of orders by hand: in WhatsApp chats, text messages or spreadsheets. That works when there are only a few orders, but it gets harder to keep track and more tedious as the list grows, and late or stuck orders are easy to miss. This dashboard puts every order in one organized, clean place where managers can see what's due, add new orders and move each one through its stages without mistakes. It also sorts orders by importance, so the most urgent work rises to the top instead of someone having to work that out by hand every morning. This supports SuDu AI's goal of automating 80% of routine operations: the next steps would be checks that run on a schedule, such as flagging late orders automatically, and handling many orders at once instead of one by one, so managers spend less time on routine tracking and more time solving real problems.

## Assumptions

- **"Today" is the UTC date.** A new order's due date must not be before today,
  and the priority score counts days from today, both using the server's date
  in UTC. Near midnight this can differ from a user's local date by one day. The
  form checks against the browser's local date first, but the server's check
  is the one that counts.
- **Due dates in the past are rejected** when creating an order: a past due
  date is most likely a typo.
- **New orders start as Pending.** The server sets the ID, status and
  timestamps.
- **Only the status can be changed** after creation (`PATCH` takes `status` and
  nothing else). The allowed moves:
  - Pending to In Progress
  - In Progress to Pending
  - In Progress to Completed

  Completed is final. Anything else, including a change to the same status, is
  rejected with 409.
- **The order ID is the database `id`.** There is no separate order number.
- **Quantities are whole numbers above 0.** Product names are 1–100 characters
  after trimming.
- **Default list order** is due date, then ID, so pages are stable.
- **Seed data** is six sample orders with dates relative to the day of seeding.
  It only fills an empty database.
- **One demo user.** Anyone can read orders. Creating orders and changing status
  need the demo login; there are no roles.

## Known limitations

- **Simple auth, on purpose** (#14):
  - **One demo user** from environment variables; no users table and no roles.
  - **The token is kept in sessionStorage,** so it survives a reload but not
    closing the tab. Script injected into the page (XSS) could read it; an
    httpOnly cookie would hide it from scripts but needs CSRF protection
    instead. With no user-generated HTML in the app, sessionStorage was the
    simpler choice.
  - **No rate limiting on login,** so passwords could be guessed repeatedly;
    a real deployment would add it.
  - **No refresh or revocation.** A token lasts 1 hour; then the next write
    gets a 401 and the app asks you to sign in again. Changing `JWT_SECRET`
    signs everyone out.
- **The free hosting tier sleeps** after 15 minutes without traffic (about a
  minute to wake), and **data resets** to the seed data on every restart or
  redeploy. The SQLite file isn't persistent there ([deploy](docs/deploy.md)).
- **A wrong HTTP method returns 404, not 405** (for example
  `DELETE /api/orders/1`).
- **Under the priority sort, a completed order keeps its place** until the list
  reloads. Its badge changes to "—" at once.
- **The priority sort runs in memory** over every matching order. That's fine
  for thousands of orders, not millions (see [Scalability](#scalability)).
- **`npm audit` warnings, all dev-only:**
  - **backend:** 18 moderate, in the Jest test runner's dependencies (`glob`,
    `minimatch`, `babel-plugin-istanbul`, `test-exclude` and other `@jest/*`
    packages)
  - **frontend:** 5 moderate, in `@vue/test-utils`' dependencies (`js-beautify`,
    `editorconfig`, `glob`, `minimatch`)

  `npm audit --omit=dev` reports **0** in both packages, so nothing that ships is
  affected. The suggested fix needs `npm audit fix --force` and a breaking Jest
  change, so it hasn't been applied.
- **After "Try again" succeeds, keyboard focus drops** to the page
  ([accessibility](docs/accessibility.md#known-gaps)).
- **Not tested yet:** screen readers other than VoiceOver (NVDA, JAWS), Windows
  forced-colours mode, and browsers other than Chrome. VoiceOver was tested in
  #13 ([results](docs/accessibility.md#screen-reader-voiceover)).

## How this was built

I built a throwaway practice version first, in a separate private repository, to
learn the tools (Claude Code, the stack, CI and Render) after a break from coding.
This repository was then rebuilt from scratch as the real submission: no code was
copied across, so the commit history, timestamps and AI Usage Log reflect this run
only.

About 6 hours of active work over two sessions (3 Dec morning; 3 Dec night to
4 Dec early morning), estimated from commit timestamps plus planning time. This
doesn't include the separate practice run.

What was cut:
- **Demo video:** optional in the brief. The live URL and screenshots are
  provided instead.
- **JWT authentication** (#14, a stretch goal). Without it, anyone with the URL
  can change orders.
