# Deploying to Render

The app runs as **one Render web service**. Express serves the API under `/api`
and the built Vue app (`frontend/dist`) from the same origin, so the frontend's
relative `/api` URLs work without CORS or a proxy.

Render facts below were checked against Render's docs on **2026-12-04**. Each
one names its source page. Two points the docs did not settle (a bare `24` in
`.nvmrc`, and HTTP health checks on Free) were settled by the
[first deploy](#first-deploy-2026-12-04).

## Service settings

Create a **Web Service** from the GitHub repo, then use:

| Setting | Value |
|---|---|
| Runtime | Node |
| Branch | `main` |
| Root Directory | *(leave empty: repo root)* |
| Build Command | `cd frontend && npm ci && npm run build && cd ../backend && npm ci && npm run build` |
| Start Command | `cd backend && npm start` |
| Instance Type | Free |
| Health Check Path | `/api/health` |
| Auto-Deploy | **After CI Checks Pass** |

**Environment variables:**

| Name | Value | Why |
|---|---|---|
| `STATIC_DIR` | `../frontend/dist` | Built frontend, relative to `backend/` (where the start command runs). |
| `DATABASE_PATH` | `./data/orders.db` | SQLite file, relative to `backend/`. |
| `SEED_ON_BOOT` | `true` | Seed sample orders when the database is empty. Only the exact string `true` enables it. |
| `JWT_SECRET` | *(generated, secret)* | Signs sign-in tokens. **Required**: Render runs with `NODE_ENV=production`, where the server exits without it. At least 32 characters. Generate it with `openssl rand -base64 32`. |
| `AUTH_USERNAME` | *(your choice)* | The demo user's name. |
| `AUTH_PASSWORD` | *(your choice, secret)* | The demo user's password. If it or `AUTH_USERNAME` is unset, sign-in always fails, so nobody can create orders or change status. |

**Set the three auth variables in Render only** (Environment tab), never in the
repo. **Set them before merging the auth change**: with Auto-Deploy on, the
merge deploys at once, and without `JWT_SECRET` the new instance exits on
start. It never passes its health check, so the deploy fails and the previous
version keeps serving (see [Health check](#health-check)). Changing `JWT_SECRET` signs everyone out,
because existing tokens stop verifying.

**Do not set these:**
- **`PORT`.** Render sets it, and the server reads it. Render's default is `10000`.
- **`NODE_ENV`.** Setting `NODE_ENV=production` during the build would make
  `npm ci` skip devDependencies, and the build needs them (`typescript`,
  `vite`, `vue-tsc`). Render sets `NODE_ENV=production` itself **at runtime
  only**, which is fine.

Notes on the settings:
- **Root Directory.** Left empty, Render uses the repo root and runs the build
  and start commands from there (render.com/docs/monorepo-support).
- **Start command.** `npm start` runs the compiled build (`node dist/server.js`),
  not `tsx`.
- **Port binding.** A web service must bind to host `0.0.0.0`, on the port in
  `PORT` (render.com/docs/web-services). `app.listen(port)` with no host binds
  every interface, which covers this.
- **Fail fast.** If `STATIC_DIR` has no `index.html`, the server exits with code 1
  and says so: `Configuration error: STATIC_DIR "…" has no index.html. Build the
  frontend first (cd frontend && npm run build).` A bad `PORT` also exits with a
  clear message.

## Node version

Render picks the Node version in this order, highest first:
1. the `NODE_VERSION` environment variable
2. `.node-version` in the repo root
3. `.nvmrc` in the repo root
4. `engines.node` in `package.json` (render.com/docs/node-version)

This repo has `.nvmrc` containing `24`, which CI also uses through
`actions/setup-node`. The default for services created from 2026-10-21 is
`24.22.1`.

Render's page doesn't say whether a bare major number like `24` is accepted.
**The first deploy settled it:** Render selected Node 24.23.0 from `.nvmrc`, so
`NODE_VERSION` isn't needed (see [First deploy](#first-deploy-2026-12-04)).

**Fallback,** if a later build log shows a different major version: add the
environment variable `NODE_VERSION=24` in Render. It takes precedence over
`.nvmrc`.

## Health check

With a Health Check Path set, Render calls it over HTTP. Without one, it uses
a TCP check on the service's port. Our health route is
`GET /api/health → 200 {"status":"ok"}`.

What Render does with the result (render.com/docs/health-checks):
- A check passes on any 2xx or 3xx within five seconds. A 4xx or 5xx fails.
- During a deploy, traffic switches to the new instance only once it passes. If
  that doesn't happen within 15 minutes, the deploy is cancelled and the previous
  instance keeps serving.
- A running instance that fails checks for 15 seconds stops getting traffic.
  After 60 seconds, Render restarts it.

The health-checks and Free pages don't say whether HTTP health check paths are
available on Free instances. **The first deploy settled it:** Render accepted
`/api/health` on the free instance (see [First deploy](#first-deploy-2026-12-04)).

**Fallback,** if the Free plan ever stops offering a Health Check Path: leave it
empty. Render then uses its default TCP check, which only confirms that the port
is open.

## Continuous deployment

CI (`.github/workflows/ci.yml`) runs lint, test and build for both packages on
every pull request and on every push to `main`.

**This service's Auto-Deploy is set to After CI Checks Pass.** Merges to `main`
deploy automatically once the backend and frontend CI checks pass. If a check
fails, there is no deploy.

How Render applies the setting (render.com/docs/deploys):
- Render deploys a new commit on `main` only after **all** of its CI checks pass.
  GitHub checks count as passed when their conclusion is `success`, `neutral` or
  `skipped`.
- Render does **not** deploy a commit with **zero** checks or with **any**
  failing check. A merge to `main` triggers the CI workflow, so merged commits
  have checks.
- The other options are **On Commit** (the default for new services) and **Off**.

The flow is: PR → CI passes → merge to `main` → CI runs on `main` → Render
builds and deploys.

## First deploy (2026-12-04)

The owner created the Render service by hand from the settings above. These facts
come from the first build and deploy:

- **Node version:** Render selected Node **24.23.0** from `.nvmrc`. The bare `24`
  was accepted, so `NODE_VERSION` isn't needed.
- **better-sqlite3:** installed with no compile step.
- **Startup:** the log showed `Seeded 6 orders.`, and the service served the API
  and the frontend on Render's port.
- **Health check:** Health Check Path `/api/health` was accepted on the free
  instance.
- **Auto-Deploy:** set to **After CI Checks Pass** (see
  [Continuous deployment](#continuous-deployment)).
- **npm audit warnings:** `npm ci` reported 5 moderate warnings in `frontend/` and
  18 in `backend/`. All of them are in **devDependencies**:
  - frontend: the `@vue/test-utils` tree, through `js-beautify`, `editorconfig`,
    `glob` and `minimatch`
  - backend: the `jest` tree, through `@jest/*`, `babel-plugin-istanbul`,
    `test-exclude`, `glob` and `minimatch`

  `npm audit --omit=dev` reports **0 vulnerabilities** in both packages, so none
  of them ship in the running app. `npm audit fix` wasn't run, because the
  suggested fix needs `--force` and a breaking jest change.

## Check it locally first

From the repo root:

```bash
# Same build as Render
cd frontend && npm ci && npm run build && cd ../backend && npm ci && npm run build

# Same start as Render (PORT defaults to 3000 locally)
STATIC_DIR=../frontend/dist DATABASE_PATH=/tmp/orders-deploy-check.db SEED_ON_BOOT=true npm start
```

Locally `NODE_ENV` isn't set, so the server falls back to a dev-only secret and
writes are disabled until you add a demo user. To sign in, prefix the start
command with made-up values, for example
`AUTH_USERNAME=demo AUTH_PASSWORD=local-only-password`.

Expected log without them:

```
Warning: JWT_SECRET is not set; using an insecure development-only secret. Set JWT_SECRET before deploying.
Warning: AUTH_USERNAME or AUTH_PASSWORD is not set; sign-in always fails, so creating orders and changing status are disabled.
Seeded 6 orders.
Listening on port 3000 (API and /…/frontend/dist)
```

Then check:
- `http://localhost:3000/` → the app
- `/api/health` → `{"status":"ok"}`
- `/api/nope` → JSON 404 `{"error":{"message":"Route not found"}}`
- `/no-such-page` → Express's default 404. There is no SPA fallback, because
  there is no client-side router.

Afterwards, delete the scratch database:
`rm -f /tmp/orders-deploy-check.db /tmp/orders-deploy-check.db-wal /tmp/orders-deploy-check.db-shm`.

## Trade-offs of this setup

- **The Free instance sleeps.** Render spins a Free web service down after
  **15 minutes** without inbound traffic. The next request wakes it, which "takes
  about one minute", and Render shows a loading page meanwhile. Each workspace
  gets 750 free instance hours per month; when they run out, Free services are
  suspended until the next month (render.com/docs/free).
- **Data doesn't persist.** The filesystem is ephemeral. Changes, including
  "local SQLite databases", are lost every time the service **redeploys,
  restarts or spins down**, and Render "might restart a Free web service at any
  time". Persistent disks exist only on paid services (render.com/docs/free,
  render.com/docs/disks). With `SEED_ON_BOOT=true`, every fresh start gets the 6
  sample orders again. Orders created in the demo disappear after a sleep or a
  deploy.
- **One demo user, simple auth.** Reads are public; writes need a token from
  `POST /api/auth/login` (#14). There is one user from env variables, no rate
  limiting on login, and no way to revoke a token before its 1-hour expiry other
  than changing `JWT_SECRET`.
- **Postgres is the production path.** A real deployment needs a managed database
  instead of a local SQLite file. Only `backend/src/repositories/` touches the
  database (routes → controllers → services → repository), so moving to
  Postgres means a new repository implementation plus schema migrations. The
  services, controllers and API stay as they are.
