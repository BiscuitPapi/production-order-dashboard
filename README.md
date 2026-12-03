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

## Assumptions

- **"Today" means today in UTC.** A new order's `dueDate` must not be before
  today, using the server's current date in UTC. Near midnight this can differ
  from a user's local date by one day.
