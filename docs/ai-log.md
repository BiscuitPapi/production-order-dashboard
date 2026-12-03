# AI Usage Log

One entry per task, newest last. Prompts are copied verbatim. "What I did with it"
is written only by me; until then it stays a marked TODO placeholder, and it must
be filled in before the related PR is merged.

## Entry template

```markdown
## YYYY-MM-DD: <task title> (#<issue>)

**Prompt (verbatim):**

> <prompt exactly as sent>

**Output summary:** <1-3 sentences, or a short plan>

**What I did with it:** _TODO (Fahmi): fill in before the PR is merged._
```

## 2026-12-03: Backlog creation and refinement

### Create labels and issues

**Prompt (verbatim):**

> Using gh, first create these labels if missing: backend, frontend, docs, bonus, stretch, sp-1, sp-2, sp-3, sp-5. Then create the issues below, each with its labels and acceptance criteria as a checklist. Show me the full script before running anything, then run it and give me a table of issue number and title.
>
> 1. Setup: CLAUDE.md, AI log template, branch protection (sp-1)
> 2. Skeleton + CI: Express and Vue apps, health endpoint, lint/test/build in two parallel jobs (sp-3)
> 3. Orders data layer: schema, repository, service, seed script (sp-3)
> 4. Orders API: GET, POST, PATCH, zod validation, error handler, supertest tests, docs/api.md (sp-5)
> 5. Frontend: Vite proxy, API client, Pinia store, order list with loading, empty and error states (sp-3)
> 6. Frontend: create form and status button with validation and announcements (sp-3)
> 7. Deploy: one Render service serving API and built frontend, seed on boot, CD (sp-3, bonus)
> 8. Frontend: accessibility and responsive pass (sp-2)
> 9. Priority score: calculation, API fields, UI badge (sp-3, bonus)
> 10. README: setup, choices, assumptions, testing strategy (sp-2, docs)
> 11. README: architecture, scalability, microservices path, AI Usage Log (sp-2, docs)
> 12. Stakeholder paragraph (sp-1, docs)
> 13. Final QA: fresh clone, VoiceOver, TODO sweep, demo video (sp-2, docs)
> 14. JWT authentication (sp-5, stretch)

**Output summary:** Claude wrote a bash script that creates any missing labels and then 14 issues, each with an acceptance-criteria checklist. It also added backend/frontend area labels where they fit. After showing the script, it ran it, which created issues #1 to #14.

**What I did with it:** Planned the 14-issue backlog and its order in a chat with Claude (see the planning entry); this prompt turned that table into issues. Claude Code ran it in auto mode, added backend/frontend area labels and wrote the acceptance criteria itself. I kept the area labels, read the criteria afterwards and checked the result with gh issue view on #4 and #9. Read the script before it ran.

### Edit issue #4

**Prompt (verbatim):**

> Edit issue #4 with gh issue edit: change the PATCH line to "PATCH /api/orders/:id updates the status only; invalid transition returns 409", add a line "productName non-empty and trimmed; quantity a positive integer; dueDate a real calendar date; status one of Pending, In Progress, Completed", and add "GET /api/orders supports limit and offset with a documented maximum". Keep all other lines as they are. Show me the exact command first, and print the final issue body after.

**Output summary:** Claude fetched the body of issue #4, wrote an edited copy with the PATCH line replaced and two new checklist items, and showed the `gh issue edit 4 --body-file ...` command with a diff. It then ran the command and printed the final body.

**What I did with it:** The first version of #4's criteria was too vague. The three changes (PATCH limited to status only, explicit validation rules, limit/offset with a documented maximum) were suggested in my planning chat; I reviewed them, kept them as written and applied them with Claude Code. Checked the final body myself with gh issue view 4.

### Align issue #3 and record transition rules

**Prompt (verbatim):**

> Yes, update #3 to match. Use productName in place of "product", list the three statuses (Pending, In Progress, Completed), and add this line: "Service enforces status transitions: Pending to In Progress, In Progress to Pending, In Progress to Completed; Completed is final; anything else raises a typed domain error". Keep all other lines. Show me the command first and print the final body after.
>
> Also add the same transition rules to CLAUDE.md under Project decisions as part of issue #1, and tell me the rules in the commit message.

**Output summary:** Claude ran `gh issue edit 3 --body-file ...` to update issue #3 (`productName`, the three statuses, and the transition-rule line) and printed the final body. On branch `chore/1-setup` it added the transition rules to CLAUDE.md under Project decisions and committed them, listing the rules in the commit message.

**What I did with it:** Used Claude Code to bring #3 in line with #4's field names and statuses. The transition rules (Pending to In Progress, In Progress to Pending, In Progress to Completed, Completed final) were proposed in my planning chat; I adopted them as the project's rules and had them recorded in CLAUDE.md so the service, tests and docs follow one source. Checked #3's final body with gh issue view 3.

## 2026-12-03: Project setup (#1)

**Prompt (verbatim):**

> Work on issue #1. Read the issue first with gh issue view 1.
>
> Create branch chore/1-setup from the updated main. Carry over the uncommitted docs/ai-log.md.
>
> Plan, as small commits:
> 1. Commit CLAUDE.md if it isn't tracked yet. In its Project decisions section, record: Node 24 LTS (a supported LTS release and Render's default per its docs), and these status transition rules: Pending to In Progress, In Progress to Pending, In Progress to Completed; Completed is final; anything else is rejected with 409. Leave the priority formula for me to decide later.
> 2. Update .gitignore: add *.db, *.db-journal, *.db-wal, *.db-shm, .DS_Store and .claude/settings.local.json. Check the Node template already covers node_modules, dist and .env.
> 3. docs/ai-log.md: add an "Entry template" section at the top (title, Prompt, Output summary, What I did with it), keep the entries already there, and leave "What I did with it" as a clearly marked placeholder.
>
> Do not change repo settings and do not set branch protection; I will do that in the web UI. Follow the AI log rule and add an entry for this task. Plan first, wait for approval, small conventional commits, no push until I say so. When I say push, push, then gh pr create with "Refs #1" in the body (not Closes, since branch protection is a manual setting). Do not merge.

> Approve, with these answers:
> 1. Keep my wording for the transition rule and add your parenthetical about the typed domain error.
> 2. Yes, check Render's docs for the current default Node version before committing. If you can't confirm it, record only "Node 24 LTS, a supported LTS release" and leave out the Render claim. Tell me what you found.
> 3. In docs/ai-log.md, merge the backlog-related entries (creating labels and issues, editing #4, updating #3 if it's logged) into one entry called "Backlog creation and refinement". Keep every prompt verbatim inside it, keep the placeholders, and don't invent any "What I did with it" text.
> Everything else as planned. Don't push until I say so.

**Output summary:** Claude proposed a three-commit plan and, after approval, checked render.com/docs/node-version (default for services created from 2026-10-21 is Node 24.22.1). It then recorded Node 24 LTS, the transition rules (rejected with 409) and an undecided priority formula in CLAUDE.md. It added SQLite, .DS_Store and local Claude settings to .gitignore after confirming the template already ignores node_modules, dist and .env, and added an entry template to this log with the backlog entries merged.

**What I did with it:** Reviewed the plan before approving. It reused the existing chore/1-setup branch instead of recreating it, which I accepted. Told it to keep my wording for the transition rule and add its note about the typed domain error, to verify Render's default Node version before recording it, and to merge the small backlog entries into one. Read the CLAUDE.md and .gitignore diffs before pushing. Set up branch protection myself in the web UI, so the PR uses Refs #1.

## 2026-12-03: Skeleton + CI (#2)

**Prompt (verbatim):**

> Work on issue #2. Read it first with gh issue view 2.
>
> Create branch feat/2-skeleton-ci from the updated main. Plan, as small commits:
>
> 1. Root: .nvmrc containing 24; a short README stub (title, one-line description, "Setup instructions coming soon").
> 2. /backend: Express + TypeScript (strict, no any). Separate app.ts (createApp, no listening) from server.ts (listens on PORT, default 3000). GET /api/health returning { status: "ok" } through routes -> controllers. Jest + supertest with one passing health test. ESLint (no-explicit-any as an error). Scripts: dev, build, start, lint, test. engines.node set to 24.x.
> 3. /frontend: Vue 3 + Vite + TypeScript + Pinia + Vitest (jsdom). Placeholder page with <main> and <h1>. One component test. ESLint. Scripts: dev, build (type-check with vue-tsc, then vite build), lint, test. engines.node set to 24.x.
> 4. .github/workflows/ci.yml: triggers on pull_request and on push to main; two parallel jobs named exactly "backend" and "frontend"; each does checkout, setup-node with node-version-file .nvmrc and npm cache, npm ci, lint, test, build; permissions contents: read. Use the current major versions of the official actions and tell me which ones you chose.
> 5. Before committing, check version compatibility between TypeScript, ts-jest and typescript-eslint, and pin only what is needed. Record any pin and the reason in CLAUDE.md under Project decisions.
>
> Constraints: minimal dependencies, and tell me why for each non-obvious one. No Docker, no database, no deployment. Follow the AI log rule. Plan first, wait for approval, small conventional commits, no push until I say so. When I say push, push, then gh pr create. Put "Closes #2" in the body only if every checklist item in the issue is done; otherwise "Refs #2". Do not merge.

> Approve, with these answers:
> 1. Delete the local chore/1-setup branch with git branch -d once you've confirmed the setup PR is on main.
> 2. Keep the chore type for the CI commit.
> 3. State which Express major version you install and match @types/express to it.
> 4. Open the PR with "Refs #2", wait for both CI jobs, and only if both pass run gh pr edit to change it to "Closes #2". Tell me the result either way.
> Everything else as planned. Don't push until I say so.

**Output summary:** Claude checked npm peer ranges, then pinned TypeScript to ~6.0.3 (typescript-eslint needs <6.1.0, ts-jest needs <7) and @types/node to ^24. It built an Express 5 backend with a tested health endpoint and a Vue 3 + Pinia frontend with a component test. It added a CI workflow with parallel backend and frontend jobs on actions/checkout@v7 and actions/setup-node@v7, and rehearsed lint, test and build from a clean npm ci in both folders.

**CI result:** PR #16 had one CI run (run 47014501437, attempt 1), in which the `backend` job passed in 22s and the `frontend` job passed in 18s; no run failed or was re-run before merging.

**What I did with it:** Reviewed the plan before approving. It checked current package versions instead of reusing old pins and found that typescript-eslint and ts-jest don't support TypeScript 7, so it pinned TypeScript to ~6.0 and @types/node to ^24 to match the Node 24 runtime. I accepted both pins and had them recorded in CLAUDE.md with the reasons. It hand-wrote the Vue setup instead of using create-vue to avoid an unneeded router and e2e config, which I accepted. I took the plan to my planning chat for review and adopted its suggestions: delete the old local setup branch, keep the chore type for the CI commit (CLAUDE.md has no ci type), state the Express major version and match @types/express to it, and open the PR with Refs #2, switching to Closes #2 only if both CI jobs pass. Ran lint, test and build in both folders myself before pushing.

## 2026-12-03: Orders data layer (#3)

**Prompt (verbatim):**

> Work on issue #3. Read it first with gh issue view 3.
>
> Create branch feat/3-data-layer from the updated main. Plan, as small commits:
>
> 1. Database module: opens better-sqlite3 at DATABASE_PATH (default ./data/orders.db), creates the directory if missing, accepts ':memory:' for tests. A migration function creates the orders table if absent: id integer primary key autoincrement; product_name text not null; quantity integer not null CHECK (quantity > 0); status text not null default 'Pending' CHECK (status IN ('Pending','In Progress','Completed')); due_date text not null; created_at and updated_at text not null. Use a STRICT table. Add indexes on status and due_date.
> 2. Domain types (Order with camelCase fields, OrderStatus union) and a repository: findAll({ limit, offset, status }), count({ status }), findById, create, updateStatus. Prepared statements only, mapping snake_case to camelCase at this boundary. Integration tests against ':memory:' covering each method, filtering, pagination and that the CHECK constraints reject bad rows.
> 3. Service: the status transition rules recorded in CLAUDE.md Project decisions (Pending to In Progress, In Progress to Pending, In Progress to Completed; Completed is final; anything else rejected), raising typed domain errors (NotFoundError, InvalidTransitionError). The service must not import the database module directly. The clock is injectable. Unit tests for every allowed and rejected transition and the not-found case.
> 4. Seed: seedIfEmpty(db) that inserts 6 realistic orders across all three statuses with due dates relative to today (some overdue, some far out), and does nothing if orders already exist. A thin npm run seed script calls it and prints the result. Tests with an in-memory DB.
> 5. Docs: a short docs/data-model.md with the schema and the reasons for the constraints and indexes. Do not create a README yet.
>
> Constraints: the only new dependencies should be better-sqlite3 and @types/better-sqlite3; tell me if anything else is needed, and confirm better-sqlite3 installs on Node 24 without compiling from source. No HTTP layer and no zod yet. Strict TypeScript, no any. Follow the AI log rule. Plan first, wait for approval, small conventional commits, no push until I say so. When I say push, push, then gh pr create. Use "Closes #3" in the body only if every checklist item in the issue is done; otherwise "Refs #3". Do not merge.

> Approve, with these answers:
> 1. Choose (b): edit issue #3 with gh issue edit to drop the order number and say "id is the order number". Show me the command first and print the final body after.
> 2. Confirm how the seed inserts non-Pending orders. It must not bypass the repository or abuse the service's transitions; allow a status on the repository's create input if needed, and tell me which you chose.
> 3. Add a commit that records two decisions in CLAUDE.md under Project decisions: a status change to the same status is rejected as an invalid transition (409), and the default list order is due_date ascending then id.
> 4. In docs/ai-log.md, add the CI result to the issue #2 entry as its own commit ("docs: record CI result for #2 in AI log"). Find the merged PR for #2 with gh pr list --state merged, then read the real results with gh pr checks or gh run list. Write one factual sentence: which jobs ran, whether each passed, and whether any run failed or was re-run before merging. Use only what gh returns. Don't guess, and don't write any opinion or "What I did with it" text beyond that fact. Show me the exact sentence before committing.
> Everything else as planned. Don't push until I say so.

> Don't run that cleanup. Never use rm -rf with command substitution or a computed path. Rerun the same command but:
> - use a fixed, literal scratch path for the test database (for example /tmp/seedtest-orders.db), and clean up with rm -f on that exact file only, no -r and no $(...)
> - leave any scratch directory in place
> - split it into two steps: first write the files and run lint, test and build; then, as a separate command, run the seed twice against the scratch database and once against the default path
> Then show me the final package.json scripts block, since you rewrote it.

> go ahead

> Okay and push

**Output summary:** Claude confirmed better-sqlite3 13 ships prebuilt Node-API binaries (no compile on Node 24) and edited issue #3 so id is the order number. It added a STRICT orders table with CHECKs and indexes, a repository (prepared statements, camelCase mapping), and a service with typed domain errors, an injectable clock and an ESLint rule blocking db imports in services. It also added an idempotent seed that passes each status to the repository's create, plus docs/data-model.md and two CLAUDE.md decisions. Lint, build and 40 tests pass. A seed cleanup step using rm -rf on a computed path was rejected and redone with rm -f on literal files.

**What I did with it:** Reviewed the implementation plan and clarified the order ID wording in the issue before work began. I made sure the seed could create orders across all three statuses without bypassing the repository or abusing the service's transition rules. I also explicitly documented the rejected same-status transitions and default list ordering in CLAUDE.md. I asked for the AI log CI update to be based on actual GitHub results rather than assumptions. When the proposed seed cleanup used rm -rf with a computed path, I stopped it and required a safer approach using a fixed scratch database path and rm -f on that exact file. I reviewed the final package scripts and ran lint, tests and build before approving the push.

## 2026-12-03: Orders API (#4)

**Prompt (verbatim):**

> Issue #4: Orders API. Plan mode first — show me the plan before writing any code.
>
> Context: read CLAUDE.md, docs/data-model.md, and the existing code in backend/src
> (database, domain, repository, service, app.ts) before planning. Reuse the existing
> service and repository; do not change their behaviour or the schema unless you tell me
> why first. Check which Express major version is installed and design the error
> handling for that version.
>
> Branch: git checkout main && git pull, then feat/4-orders-api.
>
> Endpoints (all under /api):
> - GET /api/orders?limit&offset&status
>   limit default 20, max 100; offset default 0; status optional, one of the three.
>   Default order: due_date ASC, then id ASC (as already decided).
>   Response: { "data": [...orders], "meta": { "total", "limit", "offset" } }
> - GET /api/orders/:id -> 200 order, 404 if missing.
> - POST /api/orders body { productName, quantity, dueDate } -> 201 with created order
>   (status Pending).
> - PATCH /api/orders/:id body { status } -> 200 with updated order. Status only; the
>   server never toggles. Invalid transition (including same status) -> 409.
>
> Validation (zod, in its own module, e.g. src/validation/order.schemas.ts):
> - productName: trimmed, non-empty, max 100 chars
> - quantity: positive integer
> - dueDate: real YYYY-MM-DD calendar date (2026-02-30 rejected), not before today.
>   "Today" = the injected clock's date in UTC. Record this as a decision in CLAUDE.md
>   and as an assumption for the README.
> - status: one of 'Pending' | 'In Progress' | 'Completed'
> - :id positive integer; query params coerced and validated
> - Unknown body fields rejected (strict objects)
> zod is a new dependency: tell me the version and confirm it works with our
> TypeScript pin (~6.0.3) before installing.
>
> Errors: one central error-handling middleware, shape { error: { message, details? } }.
> - validation errors, malformed JSON, bad id -> 400 (details lists the field problems)
> - NotFoundError and unknown /api routes -> 404
> - InvalidTransitionError -> 409 (message names from and to)
> - anything else -> 500 with a generic message; log server-side; never send stack
>   traces or internals
> Controllers handle HTTP only; business rules stay in the service.
>
> createApp(db, { now }) with an injected clock so tests are deterministic.
>
> Tests (supertest, in-memory DB, fixed clock): 201 create; each 400 case (empty name,
> whitespace name, quantity 0 / negative / decimal / string, invalid date, 2026-02-30,
> past date, unknown field); list pagination and meta; status filter; invalid query
> params 400; GET by id 200 and 404; valid PATCH 200; 409 invalid transition; 409 same
> status; PATCH unknown id 404; invalid id 400; malformed JSON 400; unknown /api route
> 404; 500 path returns generic message without leaking details.
>
> Docs: docs/api.md with every endpoint, example requests/responses, default order,
> limits, error shape and status codes.
>
> Commits (small, conventional): validation module; error handling; routes/controllers;
> tests; docs/api.md; CLAUDE.md decision; AI log entry (my prompt verbatim, short
> summary, "What I did with it" left as a placeholder for me).
>
> After building: run npm run lint, npm test, npm run build in backend. Then start the
> server and show me curl -i checks for: happy create, list, get by id, valid patch,
> one 400, 404, 409, malformed JSON, unknown route. Do not push until I say "push".

**Output summary:** Claude planned first, then checked that zod 4.6.7 (no dependencies) typechecks with TypeScript 6.0.3 before installing it. It added zod schemas, one Express 5 error handler (400/404/409, generic logged 500), and controllers and routes over the unchanged service and repository, with `createApp(db, { now })`. It also added 50 supertest cases, docs/api.md, and the UTC "today" decision in CLAUDE.md and the README; lint, 90 tests and build pass, and the nine curl checks returned the expected statuses. A first test commit that slipped through with one failing assertion (a piped `tail` hid jest's exit code) was fixed and amended before any push.

**What I did with it:** I decided two open questions before giving the prompt: reject due dates in the past (a past due date is most likely a typo), and keep GET /api/orders/:id. I chose UTC as the definition of "today" and had it recorded in CLAUDE.md and the README. I required zod to be checked against our TypeScript pin before it was installed. I reviewed the plan and accepted three choices Claude Code flagged: unknown query parameters are ignored, Express's default 413 is kept for large bodies, and a wrong method returns 404 rather than 405 (noted as a known limitation). Claude Code reported that one commit had a failing test because piping through `tail` hid jest's exit code; it was fixed and amended before anything was pushed. I reviewed Claude Code's lint, test and build results.
## 2026-12-03: Frontend order list (#5)

**Prompt (verbatim):**

> Issue #5: Frontend order list. Plan mode first — show me the plan before writing code.
>
> Context: read CLAUDE.md, docs/api.md and the existing frontend (package.json,
> vite.config.ts, src/main.ts, App.vue, App.test.ts) before planning. The backend API
> from #4 is merged; do not change backend code. Scope is the list only — the create
> form and status button are issue #6, but design the store so #6 can add actions
> without restructuring.
>
> Branch: git checkout main && git pull, then feat/5-order-list.
>
> Dependencies: Pinia is new for the frontend — tell me the version and confirm it
> works with our Vue and TypeScript versions before installing. No other new
> dependencies without asking.
>
> 1. Vite dev proxy: /api -> http://localhost:3000. The frontend only uses relative
>    /api URLs (no hard-coded host), so the same build works when Express serves it.
>
> 2. Types (src/types/order.ts): Order, OrderStatus, ListMeta, matching docs/api.md
>    exactly (camelCase). Note in a comment that these mirror the backend types by
>    hand; a shared package is a possible later improvement.
>
> 3. API client (src/api/orders.ts): listOrders({ limit, offset, status? }) returning
>    { data, meta }. One ApiError class carrying status, message and details, parsed
>    from the { error: { message, details? } } shape. Network failures and non-JSON
>    responses become an ApiError with a friendly message. No any.
>
> 4. Pinia store (src/stores/orders.ts): orders, meta, a loading state
>    ('idle' | 'loading' | 'success' | 'error'), errorMessage, page size 20, and
>    fetchOrders(page). Components never call fetch directly.
>
> 5. Components:
>    - OrderList.vue: a <table> with a <caption>, <th scope="col"> headers, columns
>      Order ID, Product Name, Quantity, Status, Due Date. Wrap the table in a scroll
>      container (tabindex="0", aria-label) so it works at 320px wide.
>    - StatusBadge.vue: shows the status as text (never colour alone).
>    - States: loading, empty ("No orders yet"), error with role="alert" and a
>      "Try again" button that refetches. One live region with role="status" is
>      always rendered and its text changes (e.g. "Loaded 20 of 46 orders").
>    - Paging: "Showing 1–20 of 46" plus Previous/Next buttons, disabled at the ends.
>    - Due dates: format from the YYYY-MM-DD parts without new Date(string), as
>      "31 Dec 2026", inside <time datetime="2026-12-31">. Put the formatter in
>      src/utils/date.ts.
>    Keep styling minimal and readable; the full accessibility/responsive pass is #8.
>
> 6. Tests (Vitest, jsdom, @vue/test-utils, fetch mocked — no real network):
>    - date formatter: normal dates, month/year boundaries, no timezone drift
>    - API client: success, error shape -> ApiError with details, network failure,
>      non-JSON response
>    - store: loading -> success, loading -> error, paging offsets
>    - OrderList: loading, empty, error + Try again refetches, rows render with
>      status text and <time datetime>, Previous/Next disabled at the ends
>    Replace or update the placeholder App test as needed.
>
> Commits (small, conventional): pinia + store skeleton; types + API client + tests;
> date util + tests; list components + tests; App wiring + proxy; AI log entry
> (my prompt verbatim with the line "Drafted with Claude (chat) acting as reviewer;
> I reviewed it before sending.", short summary, "What I did with it" left as a TODO
> for me).
>
> After building: in frontend run npm run lint, npm test, npm run build, and make sure
> a failing test fails the command (no piping through tail). Then start the backend
> (seeded) on 3000 and the frontend dev server, and tell me the URL so I can check it
> in the browser myself. Do not push until I say "push".

Drafted with Claude (chat) acting as reviewer; I reviewed it before sending.

**Output summary:** Claude found Pinia 4.1.0 was already installed in #2, with its peer dependencies met (Vue 3.5.46, TypeScript 6.0.3), so this issue adds no dependencies; it moved the store commit after the API client, which it depends on. It added order types, an API client with one ApiError, a Pinia store (load state, pages of 20, stale-response guard), a timezone-safe due date formatter, and OrderList/StatusBadge with a captioned table, live region, retrying alert and Previous/Next paging, all wired into App with a Vite /api proxy. Lint, 43 tests and build pass; a deliberately broken test made `npm test` exit 1, and the app ran against a seeded scratch backend with 46 orders.

**What I did with it:** I scoped the issue to the order list only and included simple Previous/Next paging so the list holds up with many orders. I reviewed the plan and accepted two changes from it: the commit order (the store depends on the API client, and Pinia was already installed from #2) and renaming the store field to loadState so it isn't confused with an order's status. I checked the result in the browser myself: paging across 3 pages, keyboard-only navigation with visible focus, the table scrolling at 320px wide, and the error state with "Try again" after stopping the backend. I left the focus drop on the disabled Next button for the accessibility pass in #8. When the backend was down the error said "unexpected response (HTTP 500)" because the Vite proxy answers; I changed it in #8 to "Can't reach the server".

## 2026-12-04: Create form and status update (#6)

**Prompt (verbatim):**

> Issue #6: Create form and status update. Plan mode first — show me the plan
> before writing code.
>
> Context: read CLAUDE.md, docs/api.md and the existing frontend (types, API
> client, orders store, OrderList, StatusBadge, tests) before planning. Build on
> the existing request helper and store; do not restructure them. No backend
> changes. No new dependencies.
>
> Branch: git checkout main && git pull, then feat/6-create-and-status.
>
> 1. API client: createOrder({ productName, quantity, dueDate }) -> Order (POST),
>    updateOrderStatus(id, status) -> Order (PATCH). Reuse request<T>; 400 details
>    ([{ path, message }]) stay available on ApiError.
>
> 2. Transition rules on the frontend (src/domain/transitions.ts or similar):
>    Pending -> In Progress; In Progress -> Pending; In Progress -> Completed;
>    Completed is final. Comment that this mirrors the backend rules in CLAUDE.md;
>    the server stays the source of truth (409).
>
> 3. Store actions:
>    - createOrder(input): on success refetch the current page and return the
>      created order; on error rethrow ApiError so the form can map field errors.
>    - changeStatus(id, status): track which order ids are saving; on success
>      replace that row in place; on 409 set a message and refetch the current
>      page; on other errors set a message and keep the row unchanged.
>
> 4. CreateOrderForm.vue (above the list, with its own heading "New order"):
>    - Visible <label>s for Product Name, Quantity, Due Date.
>    - Quantity: type="number", min="1", step="1", inputmode="numeric".
>    - Due Date: type="date" with min = the LOCAL today built from
>      getFullYear/getMonth/getDate (not toISOString). Put that helper in
>      src/utils/date.ts with tests.
>    - Client validation mirrors the server: name trimmed 1–100 chars; quantity a
>      positive whole number; due date a real date, not before today. Validate on
>      submit (not on every keystroke).
>    - Field errors: text under each field linked with aria-describedby, and
>      aria-invalid="true" on the field. On a failed submit, move focus to the
>      first invalid field.
>    - Server 400: map details[].path to the matching field; anything unmapped
>      goes in a form-level error with role="alert".
>    - While submitting: the submit button is disabled and says "Creating…";
>      no double submits. On success: clear the form, return focus to Product
>      Name, and announce "Order <id> created" in a polite live region.
>
> 5. Status buttons in OrderList: an "Actions" column (<th scope="col">).
>    - Show only valid moves. Labels: "Start", "Complete", "Back to Pending".
>    - Each button's accessible name includes the order, e.g. aria-label
>      "Start order 4: Conveyor drive shaft".
>    - Completed orders: no buttons (show "—" with visually hidden "No actions").
>    - While that row is saving, its buttons are disabled.
>    - Announce results in the existing polite live region, e.g.
>      "Order 4 is now In Progress". Errors use role="alert".
>    - After a click, keep keyboard focus sensible: if the clicked button no
>      longer exists (e.g. after Complete), move focus to that row's status cell
>      or another stable element. Tell me what you chose.
>
> 6. Tests (Vitest, fetch mocked):
>    - local-today helper (including near midnight with a fixed fake time)
>    - API client: create success, create 400 with details, patch success, 409
>    - store: create refetches; changeStatus replaces the row; 409 refetches and
>      sets a message; saving ids tracked
>    - form: client errors for each field, aria-invalid + aria-describedby, focus
>      moves to first invalid field, server 400 mapped to fields, unmapped error
>      shown as alert, success clears form and announces, no double submit
>    - list: correct buttons per status, accessible names, Completed has none,
>      click sends the right PATCH and announces, 409 shows a message
>
> Commits (small, conventional): API client functions; transitions + store
> actions; date helper; create form; status buttons; App wiring; AI log entry (my
> prompt verbatim with the line "Drafted with Claude (chat) acting as reviewer;
> I reviewed it before sending.", short summary, "What I did with it" left as a
> TODO for me).
>
> After building: in frontend run npm run lint, npm test, npm run build without
> pipes. Start the backend on a scratch DB (/tmp/orders-ui-check.db, seeded) and
> the frontend dev server, and give me the URL to check myself. Clean up only with
> rm -f on literal file paths. Do not push until I say "push".

Drafted with Claude (chat) acting as reviewer; I reviewed it before sending.

**Follow-up after the plan (verbatim):**

> Approved with one change: after any status click, move focus to that row's
> status cell (tabindex="-1"), not to the next action button. Completed is final,
> and focusing "Complete" right after "Start" makes an accidental double Enter
> irreversible. Tab from the status cell should reach the row's first button —
> add a test for that order. Keep the fallback to the table container when the row
> is gone after a 409. Update the focus tests accordingly.
>
> Also: for the timezone tests, temporarily swap localToday to use toISOString,
> confirm at least one test fails, then revert (not committed) — same as the
> failing-test check in #5.
>
> Everything else as planned. Go ahead.

**Output summary:** Claude added createOrder/updateOrderStatus to the API client, frontend transition rules, and store actions (background refetch after a create or 409, saving ids, a success/error notice). It also added localToday and isCalendarDate helpers, a create form (submit-time validation mirroring the server, linked field errors, focus on the first invalid field, server 400 mapping, no double submits, a polite announcement) and an Actions column whose clicks move focus to the row's status cell, as the owner decided. Lint, 126 tests and build pass; switching localToday to toISOString made 4 timezone tests fail (exit 1) before it was reverted.

**What I did with it:** I set the design before building: an Actions column that offers only valid status moves, reloading the current page after a create (the list is sorted by due date, so the new order may land on another page), updating the row in place after a status change, and reloading after a 409. I reviewed the plan and changed one decision: Claude Code proposed moving focus to "Complete" after "Start", but Completed is final, so a quick double Enter could complete an order by accident. I had focus move to the row's status cell instead, with one Tab reaching the next button. I also asked for proof that the timezone tests catch a toISOString bug by breaking the helper temporarily. I tested it in the browser: empty and invalid form submits, creating an order, and keyboard-only status changes.

## 2026-12-04: Deploy to Render as one web service (#7)

**Prompt (verbatim):**

> Issue #7: Deploy to Render as one web service. Plan mode first — show me the
> plan before writing code.
>
> Context: read CLAUDE.md, backend/src/app.ts, server.ts, db/database.ts,
> db/seed.ts, backend/package.json and frontend/package.json first. Reuse
> seedIfEmpty; do not change API behaviour. No new dependencies.
>
> Before planning, check the current Render docs (Node web services, free tier,
> Node version selection, health checks, auto-deploy "After CI Checks Pass") and
> tell me anything that differs from this prompt, with the page you read. Say what
> you could not verify.
>
> Branch: git checkout main && git pull, then feat/7-deploy.
>
> Code:
> 1. createApp(db, { now, staticDir }): when staticDir is set, serve it with
>    express.static AFTER the API routes and AFTER app.use('/api', notFoundHandler),
>    so unknown /api/* still returns the JSON 404. No SPA fallback (no router).
> 2. server.ts reads config from env in one small, tested function (e.g.
>    src/config.ts readConfig(env)): PORT (default 3000), DATABASE_PATH (default
>    ./data/orders.db), STATIC_DIR (optional), SEED_ON_BOOT ('true' enables;
>    anything else off). Fail fast with a clear message if STATIC_DIR is set but
>    has no index.html.
> 3. On start: open db, migrate, seedIfEmpty only when SEED_ON_BOOT is true, log
>    how many orders were seeded, then listen. Confirm the start script runs the
>    compiled build (node dist/...), not tsx.
> 4. Confirm the backend build output and frontend dist paths line up with
>    STATIC_DIR=../frontend/dist when started from backend/.
>
> Tests (supertest, in-memory DB, a tiny committed fixture dir with index.html):
> - / serves index.html when staticDir is set; not served when unset
> - /api/orders still works and /api/nope still returns the JSON 404 with
>   staticDir set
> - readConfig: defaults, SEED_ON_BOOT parsing, missing index.html fails fast
>
> Docs: docs/deploy.md with the exact Render settings below, the CD setup, and the
> trade-offs: free instance sleeps after idle and takes time to wake; filesystem
> is ephemeral so SQLite data resets on redeploy/restart/sleep and is reseeded;
> no auth, so anyone with the URL can change orders (data resets anyway; JWT in
> #14 would address it); Postgres is the production path and the repository layer
> is the seam. Only state Render facts you verified, with the date checked.
>
> Render settings to document (correct them if the docs say otherwise):
> - Root directory: (repo root)
> - Build: cd frontend && npm ci && npm run build && cd ../backend && npm ci && npm run build
> - Start: cd backend && npm start
> - Health check path: /api/health
> - Env: STATIC_DIR=../frontend/dist, DATABASE_PATH=./data/orders.db, SEED_ON_BOOT=true
> - Do NOT set PORT (Render sets it) or NODE_ENV=production at build time
>   (it would skip the devDependencies that tsc and vite need)
> - Node version from .nvmrc (24)
> - Auto-Deploy: "After CI Checks Pass"
>
> Local proof before I deploy: build both packages, then from backend/ run the
> production start with those env vars pointing DATABASE_PATH at
> /tmp/orders-deploy-check.db, and show curl -i for /, /api/health,
> /api/orders?limit=2 and /api/nope. Stop the server and clean up with rm -f on
> the literal file paths only.
>
> Commits (small, conventional): config module + tests; static serving + tests;
> startup seed; docs/deploy.md; AI log entry (my prompt verbatim with the line
> "Drafted with Claude (chat) acting as reviewer; I reviewed it before sending.",
> short summary, "What I did with it" left as a TODO). Run lint/test/build without
> pipes. Do not push until I say "push". Use "Refs #7" in the PR, not "Closes":
> the live deploy happens after merge.

Drafted with Claude (chat) acting as reviewer; I reviewed it before sending.

**Follow-up after the plan (verbatim):**

> Approved with small changes:
> 1. Issue #7 edit wording: "No SPA fallback needed: no client-side router; unknown
>    non-API paths get Express's default 404 (only /api/* returns the JSON error
>    shape)." Show me the command before running it.
> 2. First stop the #6 dev servers on :3000 and :5173, and remove
>    /tmp/orders-ui-check.db, /tmp/orders-ui-check.db-wal, /tmp/orders-ui-check.db-shm
>    with rm -f on those literal paths. Then use PORT=3000 for the production check.
> 3. In docs/deploy.md add two fallbacks: if the first build log doesn't show
>    Node 24, set NODE_VERSION=24 in Render; if the free tier doesn't allow an HTTP
>    health check path, leave it empty (TCP check).
> Everything else as planned. Go ahead.

**Output summary:** Claude read eight Render docs pages (2026-12-04) and reported the Node version precedence (NODE_VERSION > .node-version > .nvmrc > engines), PORT defaulting to 10000, NODE_ENV=production being set at runtime only, the After CI Checks Pass rules (no deploy with zero or failing checks), and the free-tier limits, and flagged what it could not verify (a bare "24" in .nvmrc, HTTP health checks on Free). It flagged that the issue's SPA-fallback item conflicted with the prompt. It added readConfig (fail-fast ConfigError), optional static serving after the /api 404 (with a test that fails if the order is wrong), seeding on boot, and docs/deploy.md with settings, fallbacks and trade-offs; lint, 127 tests and build pass, and Render's build and start commands were run locally with curl checks.

**What I did with it:** I scoped the deploy to one Render web service, where Express serves both the API and the built frontend, with seeding on boot. When Claude Code pointed out that the issue checklist asked for an SPA fallback, I decided against it: the app has no client-side router, so a fallback would only hide mistyped URLs. I had the issue edited to say so. I asked Claude Code to check the current Render docs before planning and to list anything it couldn't verify. For the two open points (the Node version from .nvmrc and HTTP health checks on the free tier), I had fallbacks written into docs/deploy.md. I made sure the docs state the trade-offs openly: the free instance sleeps, SQLite data resets and is reseeded, and there's no auth. I reviewed Claude Code's local production check.

## 2026-12-04: Deploy to Render (#7)

**What happened:** I created the Render service myself in the dashboard; no AI
tool had access to Render. Build and start commands, health check path and
environment variables came from docs/deploy.md (written in #7). Build
succeeded first time.

**What I did with it:** I created a new web service on Render, connected my
GitHub account and chose the production-order-dashboard repo, picked the free
instance type, and entered the build command, start command, health check
path and the three environment variables (STATIC_DIR, DATABASE_PATH,
SEED_ON_BOOT) from docs/deploy.md, without setting PORT or NODE_ENV. I checked
the build log for the Node version and the seed message. On the live URL I
checked that the 6 seeded orders load, created an order, changed an order's
status, and confirmed /api/nope returns the JSON 404.

**Wrap-up prompt (verbatim):**

> Issue #7 wrap-up. Plan mode first.
> Branch: git checkout main && git pull, then docs/7-live-url.
>
> 1. README: add the live URL near the top:
>    https://production-order-dashboard.onrender.com
>    Add one line: the free instance sleeps when idle, so the first load can take
>    about a minute, and data resets to the seed data on restart or redeploy.
>    Link docs/deploy.md.
>
> 2. docs/deploy.md: add a "First deploy (2026-12-04)" note with facts from the
>    build log: Node 24.23.0 selected from .nvmrc (the bare "24" was accepted, so
>    NODE_VERSION is not needed); better-sqlite3 installed with no compile step;
>    startup logged "Seeded 6 orders." and served the API and frontend on Render's
>    port. Health check path /api/health: <accepted / left empty because the free
>    tier didn't allow it>. Auto-Deploy: <After CI Checks Pass / other>.
>    Also note: npm ci reported 5 moderate audit warnings in the frontend and 18 in
>    the backend; check with npm audit whether they are dev-only and say so
>    accurately (don't run audit fix).
>
> 3. docs/ai-log.md: add an entry "Deploy to Render (#7)":
>    **What happened:** I created the Render service myself in the dashboard; no AI
>    tool had access to Render. Build and start commands, health check path and
>    environment variables came from docs/deploy.md (written in #7). Build
>    succeeded first time.
>    **What I did with it:** I created a new web service on Render, connected my
>    GitHub account and chose the production-order-dashboard repo, picked the free
>    instance type, and entered the build command, start command, health check
>    path and the three environment variables (STATIC_DIR, DATABASE_PATH,
>    SEED_ON_BOOT) from docs/deploy.md, without setting PORT or NODE_ENV. I checked
>    the build log for the Node version and the seed message. On the live URL I
>    checked that the 6 seeded orders load, created an order, changed an order's
>    status, and confirmed /api/nope returns the JSON 404.
>
> Commit as docs. On "push", open the PR with "Closes #7" only after confirming
> every checklist item on the issue is done.

**Output summary:** Claude asked for the two placeholders (the health check was accepted; Auto-Deploy is After CI Checks Pass) and ran the approved edit to issue #7's SPA-fallback item. It confirmed with `npm audit --omit=dev` that all audit warnings are dev-only (0 in production dependencies), then added the live URL to the README and a "First deploy" section to docs/deploy.md. It recommended "Refs #7" until the first auto-deploy after CI is seen.

## 2026-12-04: Accessibility and responsive pass, with a design pass (#8)

**Prompt (verbatim):**

> Issue #8: Accessibility and responsive pass. Plan mode first — show me the plan
> before writing code.
>
> Small extra (separate docs commit): in docs/deploy.md, record that Auto-Deploy is
> set to "After CI Checks Pass": merges to main deploy automatically once the
> backend and frontend CI checks pass; no deploy if a check fails.
>
> Context: read CLAUDE.md, the issue checklist, and every frontend component, its
> styles and tests before planning. No behaviour changes beyond the fixes listed
> here. No new dependencies (CSS only; if you think an automated a11y test library
> is worth it, propose it with a reason but don't install it).
>
> Branch: git checkout main && git pull, then feat/8-a11y-responsive.
>
> Step 0, before the accessibility work: a visual design pass.
>
> Use the Impeccable and taste skills for design guidance only. Do NOT run any
> Impeccable scripts or npx commands (no `npx impeccable`, nothing under its
> scripts folder); ask me if you think you need one. Tell me which skills and
> versions you loaded.
>
> Direction: a calm, professional operations dashboard for production managers
> who scan many orders quickly. Clear hierarchy, comfortable density, tabular
> numbers for IDs/quantities/dates, distinct but restrained status styles, a
> polished form, good empty/loading/error states. It must feel designed, not
> like a template — but readability beats decoration. Where the skills'
> advice conflicts with this brief or with accessibility (contrast, focus,
> 44px targets, reduced motion), the brief and accessibility win.
>
> Constraints: CSS only, no UI library, no new dependencies (if you want a web
> font, propose it with a reason first; system fonts are fine). No behaviour
> changes. Keep all tests green.
>
> Process: first show me a short design direction (palette with hex values,
> type scale, spacing, how each status looks, layout at 320 and 1280px) before
> changing code. Then implement it as the first commits, and run the
> accessibility steps below against the FINAL design. Contrast must be measured
> on the final colours.
>
> AI log: record which skills were used (name, source repo, version) and that
> their guidance shaped the design.
>
> Time cap: about 45 minutes for the design pass. If it runs over, stop and tell
> me what's left.
>
> 1. Global stylesheet (src/styles/base.css or similar), imported once in main.ts:
>    CSS custom properties for colours, spacing and radius; a system font stack;
>    base font size of at least 16px; a visible :focus-visible outline used
>    everywhere (at least 2px, at least 3:1 against its background); the
>    .visually-hidden utility moved here if it's duplicated.
> 2. Contrast: every text/background pair (body text, muted text, each status
>    badge, error text and alert, buttons including disabled, links, focus ring)
>    at least 4.5:1 for normal text and 3:1 for large text and UI boundaries.
>    Compute each ratio with a small script (not by eye) and list them in the docs.
>    Status must never be conveyed by colour alone (keep the text).
> 3. Touch targets: buttons and inputs at least 44x44 CSS px.
> 4. prefers-reduced-motion: disable any transitions or animations.
> 5. Responsive: check 320, 375, 768 and 1280 px widths. The page itself never
>    scrolls horizontally; the table scrolls inside its focusable region; the form
>    stacks on narrow screens and sits in a sensible layout on wide ones.
> 6. Structure: <html lang="en">, a meaningful <title>, one <h1>, an <h2> for the
>    form and one for the orders list, landmarks (<main>, the existing pagination
>    <nav>). Tell me if a skip link adds value on this one page; add it only if yes.
> 7. Fix carried over from #5: when Next or Previous becomes disabled after a page
>    change, focus must not drop to <body>. Move it to the other paging button or
>    to the table region; tell me which and why. Add a test.
> 8. Fix carried over from #5: when the dev proxy or a gateway answers 502/503/504
>    (or a 500 with a non-JSON body), show "Can't reach the server. Check your
>    connection and try again." instead of "unexpected response (HTTP 500)". A JSON
>    500 from our API keeps its own message. Add API client tests.
> 9. docs/accessibility.md: what was done, the contrast table with ratios, the
>    widths checked, keyboard behaviour (tab order, focus after each action), and
>    known gaps. VoiceOver is not done yet — list it as pending for #13, don't
>    claim it.
>
> Tests: keep all existing tests green; add tests for 7 and 8, and any structural
> checks that are cheap (lang, single h1, labels).
>
> If headless Chrome is available without installing anything, take screenshots
> at the four widths and tell me where they are; otherwise skip that.
>
> Commits (small, conventional): base styles + tokens; contrast fixes; targets and
> reduced motion; responsive layout; focus fix + test; friendly gateway errors +
> tests; docs/accessibility.md; deploy.md auto-deploy note; AI log entry (my prompt
> verbatim with the line "Drafted with Claude (chat) acting as reviewer; I reviewed
> it before sending.", short summary, "What I did with it" left as a TODO). Run
> lint/test/build without pipes. Start the backend (scratch DB, seeded) and
> frontend dev server and give me the URL. Clean up only with rm -f on literal
> paths. Do not push until I say "push".

Drafted with Claude (chat) acting as reviewer; I reviewed it before sending.

**Choices made when Claude Code asked (plan mode):**
- Automated a11y check: add axe-core as a devDependency with a Vitest test (the
  prompt said not to install one without approval; this was the approval).
- Empty state: add the hint line "Create one with the New order form above."
- Also fix the same focus drop on the Create button after a server error.

**Skills used (guidance only, no scripts or npx run):**
- **Impeccable** v4.13.0, from github.com/pbakaus/impeccable (Apache-2.0). Claude
  Code read its SKILL.md and the operate-mode, operate and craft-floor references.
  Their guidance shaped the design: one system sans with a fixed 1.2 type scale, a
  restrained palette with a coloured app bar, standard state colours, motion only
  for state changes, tabular numbers, no side-stripe accents or glyph icons, and
  one signature detail (status marks that differ by shape).
- **taste**: not available. No skill by that name was installed, so nothing was
  loaded for it.

**Output summary:** Claude proposed a design direction (palette with measured
ratios, type scale, spacing, status styles, layouts at 320 and 1280px) and a plan,
then built it as token-based CSS. It added the following:
- a contrast test that reads the colours from base.css
- CSS checks for 44px targets and reduced motion
- the two focus fixes from #5 (paging and Create) and the gateway-error message, each with tests
- axe and structure tests
- docs/accessibility.md

Headless Chrome checks found two more bugs, both fixed: the page was 731px wide at
320px, and the date input's calendar button had no focus ring. Lint, 186
frontend tests and the build pass.

**What I did with it:** I wanted the UI to look designed rather than basic, so I added a visual design pass before the accessibility work, using the Impeccable skill (v4.13.0, github.com/pbakaus/impeccable) for guidance only. I kept the earlier rule of not running its scripts or npx commands. I set the direction: a calm operations dashboard for managers who scan many orders, where readability and accessibility win over decoration, CSS only. I had the design done first so the contrast checks would measure the final colours. I reviewed the decisions Claude Code reported: focus moving to the other paging button at the first or last page, the create button keeping focus after a failed submit, and no skip link because there are only 4 tab stops before the table. VoiceOver is still pending for #13.

## 2026-12-04: Priority score (#9)

**Prompt (verbatim):**

> Issue #9: Priority score. Plan mode first — show me the plan before writing code.
>
> Context: read CLAUDE.md, docs/api.md, the backend service/controller/schemas and
> the frontend types, API client, store and OrderList before planning. Keep the
> existing layering. No new dependencies.
>
> Branch: git checkout main && git pull, then feat/9-priority-score.
>
> Decision (record it in CLAUDE.md "Project decisions" as the first commit, replacing
> the "to be decided" note):
> - urgency = 1 if due today or earlier; otherwise max(0, 1 - daysUntilDue / 30)
> - quantityFactor = min(quantity / 500, 1)
> - score = round(100 * (0.7 * urgency + 0.3 * quantityFactor))
> - level: High >= 70, Medium 40–69, Low < 40
> - Completed orders: priority null
> - Why 0.7/0.3: any overdue or due-today order is always High, regardless of size;
>   a large order far in the future cannot outrank an urgent one.
> - It's a rule-based heuristic, not machine learning. Say so wherever it's described.
>
> Backend:
> 1. A pure function calculatePriority(order, today) in the service layer (own
>    file), with all weights, caps and thresholds as named constants in one place.
>    "today" is the injected clock's UTC date (same rule as due-date validation).
>    Days computed from YYYY-MM-DD parts with Date.UTC — no new Date(string).
> 2. Derived on read, never stored. Every order in API responses gets
>    "priority": { "score": number, "level": "High" | "Medium" | "Low" } | null.
> 3. Tests: overdue, due today, 15 days, 30 days, 31 days, quantity 500 and 5000,
>    the level boundaries (39/40, 69/70), Completed -> null, and the seed orders'
>    expected scores at a fixed date.
> 4. GET /api/orders?sort=due|priority (default due, unchanged behaviour).
>    priority = score desc, then earlier due date, then id asc; Completed (null)
>    last. Load the matching orders, score, sort, then apply limit/offset; meta
>    unchanged. Invalid sort -> 400. Document the scalability limit (in-memory sort
>    of the filtered set) and the path forward (SQL expression with julianday, or
>    a precomputed column refreshed daily). API tests for ordering, paging with
>    sort=priority, and the 400.
> 5. docs/api.md: the priority field, the formula, the sort parameter and the
>    limit. The README will only summarise and link here (issue #10).
>
> Frontend:
> 6. Types and API client: priority field; listOrders accepts sort.
> 7. A "Priority" column with a PriorityBadge: level shown as text (and score,
>    e.g. "High · 77"), never colour alone; Completed shows "—" with visually hidden
>    "No priority". Contrast measured like #8, added to the contrast test and
>    docs/accessibility.md.
> 8. A labelled "Sort by" control (Due date / Priority). Changing it reloads page 1
>    and announces the change in the existing live region. Store keeps the sort.
> 9. Tests for the badge, the sort control, and that paging keeps the sort.
>
> Commits (small, conventional): CLAUDE.md decision; calculatePriority + tests; API
> field + tests; sort=priority + tests; docs/api.md; frontend types/client; badge +
> column; sort control; AI log entry (my prompt verbatim with the line "Drafted with
> Claude (chat) acting as reviewer; I reviewed it before sending.", short summary,
> "What I did with it" left as a TODO). Run lint/test/build in both packages without
> pipes. Start the servers on a scratch DB and give me the URL. Clean up only with
> rm -f on literal paths. Do not push until I say "push".

Drafted with Claude (chat) acting as reviewer; I reviewed it before sending.

**Output summary:** Claude Code recorded the formula in CLAUDE.md and added
`calculatePriority`: a pure, rule-based function in the service layer with
named constants. The score is computed on read for every order the API returns,
and there's a new `sort=priority` (an in-memory sort of the filtered set,
documented in docs/api.md with two ways forward). The UI got a Priority column
with a text badge ("High · 77", emphasis instead of a new hue, new contrast
pairs measured) and a labelled "Sort by" select that the store keeps across
paging and refreshes.

It also found and fixed float noise in the rounding: an exact 77.5 came out as
77.4999…. It checked that the tests catch local-time day counting (DST, run
with TZ=Europe/London) and the missing rounding guard, then reverted both
changes.

Lint, tests (backend 165, frontend 207) and the build pass.

**What I did with it:** I chose the formula weights myself: 0.7 for urgency and 0.3 for quantity, over the 0.6/0.4 used in the practice run, after comparing both on the seed data. With 0.7/0.3 any overdue order is always High, and a large order far in the future can't outrank an urgent one; with 0.6/0.4 a small overdue order showed as only Medium. I recorded the formula and the reasoning in CLAUDE.md before any code was written. I kept the score computed on read rather than stored, and asked for it to be described as a rule-based heuristic, not machine learning. I included sorting by priority and accepted its documented limits: the in-memory sort, and a completed row staying in place until the next load, because fixing that would break the focus handling from #6. Claude Code found and fixed a float rounding bug (77.5 coming out as 77.4999…) and showed the tests fail when the fix is removed.

## 2026-12-04: README (#10, #11)

**Prompt (verbatim):**

> Issues #10 and #11: README. Plan mode first — show me the outline before writing.
>
> Context: read every file in docs/, CLAUDE.md, both package.json files, the CI
> workflow, and the code you need to verify claims. Rule: document only what exists
> and is true. Run every command you put in the setup section to confirm it works.
> Where you can't verify something, mark it for me rather than guessing. Do NOT
> write the stakeholder paragraph (#12) — leave the heading with a placeholder.
>
> Branch: git checkout main && git pull, then docs/10-11-readme.
>
> Keep the README readable (aim for one scroll per section); link to docs/*.md for
> detail instead of repeating it. Sections, in this order:
>
> 1. Title, one-line summary, live URL (with the free-tier sleep note), and the
>    screenshot from docs/screenshots/ (alt text describing it).
> 2. Features: what a manager can do; mention the priority score as a rule-based
>    heuristic linking to docs/api.md for the formula (don't repeat the formula).
> 3. Setup: prerequisites (Node 24, `nvm use` reads .nvmrc), clone, backend
>    (npm ci, npm run seed, npm run dev), frontend (npm ci, npm run dev), open the
>    URL; running tests, lint and build; a local production run; a table of
>    environment variables with defaults (PORT, DATABASE_PATH, STATIC_DIR,
>    SEED_ON_BOOT). Note that seed dates are relative to the day you seed.
> 4. Technical choices, each with a one-line reason: Vue 3 + Pinia + TypeScript,
>    Express 5, better-sqlite3, zod, Jest + supertest, Vitest + Vue Test Utils,
>    Node 24 LTS, one Render service, CSS only (no UI library), no client router
>    and no SPA fallback, axe-core as a dev-only check. Merge style: check git log
>    and state which style the repo actually uses.
> 5. Architecture: a Mermaid diagram (browser -> Vue components -> Pinia store ->
>    API client -> Express routes -> controllers -> services -> repository ->
>    SQLite), the backend layer rules, the error shape, the createApp factory with
>    injected database and clock, and how Express serves the built frontend in
>    production.
> 6. Testing strategy: what is unit vs integration on each side, the injected
>    clock and in-memory database, timezone tests, the contrast and axe tests, CI
>    (two jobs, required checks gating merges), and that each issue confirmed tests
>    fail when the code is broken. Give real test counts from running the suites
>    now. List manual checks done, and say VoiceOver is pending for #13.
> 7. Scalability: today (pagination with a max limit, indexes on status and
>    due_date, prepared statements, stateless API apart from the database) vs next
>    steps with trade-offs: Postgres via the repository seam, multiple instances
>    behind a load balancer once the database is external, caching (HTTP caching
>    / ETags or a short-TTL cache on list queries, and when it's worth it), the
>    priority sort moved into SQL or a precomputed column, background jobs.
> 8. Microservices / distributed path: start as a modular monolith (why), then
>    what would split first (e.g. orders vs integrations with MES/ERP), events
>    such as OrderCreated and OrderStatusChanged, an API gateway, and honest
>    trade-offs (operational cost, consistency). Keep it short and specific.
> 9. AI Usage Log — this exact heading. A short paragraph on how AI was used:
>    Claude Code wrote most of the code under my direction, in plan mode, with me
>    reviewing plans and approving commands; a separate Claude chat session acted
>    as reviewer and drafted many of the prompts I sent (marked in the log);
>    Impeccable v4.13.0 used for design guidance only. Then a table with one row
>    per entry in docs/ai-log.md (date, issue, what it was for, link to the
>    entry). Then a link to docs/ai-log.md for the verbatim prompts, outputs and
>    "What I did with it" notes. Don't add judgement lines in my voice.
> 10. Stakeholder summary — heading with the placeholder "TODO (Fahmi): written in
>     my own words, issue #12".
> 11. Assumptions: collect them from CLAUDE.md and docs (UTC "today", past due
>     dates rejected, status-only PATCH and transition rules, Order ID = id,
>     seed data, single user / no auth).
> 12. Known limitations: no auth; free-tier sleep and data reset; 404 rather than
>     405 for wrong methods; a completed row stays in place under priority sort
>     until reload; in-memory priority sort; npm audit findings (run npm audit in
>     both packages and state accurately what they are and whether they're
>     dev-only); VoiceOver pending; forced colours and other browsers not tested.
> 13. How this was built: placeholder lines for me: "TODO (Fahmi): prototyped in a
>     separate practice repo first; this repo was rebuilt from scratch", and
>     "TODO (Fahmi): actual time spent and what was cut".
>
> Commits (small, docs): one per group of sections is fine. Update the AI log with
> this prompt verbatim plus the "Drafted with Claude (chat) acting as reviewer; I
> reviewed it before sending." line and a TODO for "What I did with it". Do not push
> until I say "push". The PR body should use "Closes #10" and "Closes #11" only if
> every checklist item on each issue is done; otherwise "Refs".

Drafted with Claude (chat) acting as reviewer; I reviewed it before sending.

**Follow-up after the plan (verbatim):**

> Approved with changes:
> 1. #5 did have a break-and-confirm check: your #5 report said you broke one
>    assertion and npm test exited with code 1. Include #5 and drop that CHECK.
> 2. Prerequisites: "Node 24 (if you use nvm, `nvm use` reads .nvmrc)". No CHECK.
> 3. Node 24 reason: "current LTS (Node 25 is end-of-life); Render also uses 24".
> 4. CI gate wording: say the ruleset is configured to require the backend and
>    frontend checks before merging. Don't claim it was proven; I'll test the gate
>    with a throwaway PR in #13.
> 5. Go ahead with the headless-Chrome screenshot (docs/screenshots/dashboard.png).
> Everything else as planned.

**Output summary:** Claude Code checked the facts before writing: the merge
style (merge commits), the `protect-main` ruleset (read-only), CI, the
indexes, the config defaults and `npm audit` in both packages. It flagged
that `docs/screenshots/` didn't exist and captured one with headless Chrome.

It ran every setup command on a fresh clone of `main`: install, seed, both dev
servers, tests (165 + 207), lint, build and the local production run. Then it
wrote the README in four commits and left placeholders for #12 and "How this
was built".

**What I did with it:** I set the README structure and its rules: document only what exists, run every setup command before writing it down, and link to docs/ instead of repeating detail. I chose to keep the full prompts in docs/ai-log.md with a linked table in the README's AI Usage Log section. I reviewed the plan and corrected five points: #5 did have a break-and-confirm check; nvm is optional; the real reason for Node 24 is that it's the current LTS (Render using it is a bonus); the CI gate is described as "configured to require" because I haven't proven it with a failing PR yet; and a fresh screenshot was captured. Claude Code ran the setup from a fresh clone of main and all steps passed. I left the stakeholder paragraph and the "How this was built" section to write myself.

## 2026-12-04: Stakeholder summary (#12)

**Prompt (verbatim):**

> Issue #12: stakeholder paragraph. Plan mode first.
> Branch: git checkout main && git pull, then docs/12-stakeholder-summary.
> Replace the placeholder under the README's "Stakeholder summary" heading with
> exactly this text, without editing it:
>
> Today, many production teams keep track of orders by hand: in WhatsApp chats, text messages or spreadsheets. That works when there are only a few orders, but it gets harder to keep track and more tedious as the list grows, and late or stuck orders are easy to miss. This dashboard puts every order in one organized, clean place where managers can see what's due, add new orders and move each one through its stages without mistakes. It also sorts orders by importance, so the most urgent work rises to the top instead of someone having to work that out by hand every morning. This supports SuDu AI's goal of automating 80% of routine operations: the next steps would be checks that run on a schedule, such as flagging late orders automatically, and handling many orders at once instead of one by one, so managers spend less time on routine tracking and more time solving real problems.
>
> Add an AI log entry for #12: say I wrote the paragraph myself, using a sentence
> outline from Claude (chat) and its review comments on my draft; no AI wrote the
> text. "What I did with it" only from what I've told you.
> Commit as docs. On "push", open the PR with "Closes #12" if the issue's checklist
> is done.

**Output summary:** Claude Code put the paragraph into the README's
Stakeholder summary section unchanged, checked it against the text in the
prompt, and added this entry and a row in the README's AI Usage Log table.

**What I did with it:** I wrote the stakeholder paragraph myself, using a
sentence outline from Claude (chat) and its review comments on my draft. No AI
wrote the text.

## 2026-12-04: Final QA (#13)

**Prompt (verbatim):**

> Issue #13: Final QA. Plan mode first — show me the plan before doing anything.
>
> Branch: git checkout main && git pull, then chore/13-final-qa.
>
> 0. Demo video is skipped (optional in the brief). Edit issue #13 so that item
>    reads "Demo video: skipped (optional in the brief); live URL and screenshots
>    provided instead". Show me the gh issue edit command before running it.
>    Instead, capture two more screenshots with headless Chrome on a scratch DB
>    (seeded): the form showing validation errors, and the list sorted by
>    priority at 1280px. Save them in docs/screenshots/ and add them to the README
>    with descriptive alt text.
>
> 1. CI gate test (proves the ruleset works):
>    - Create a throwaway branch test/ci-gate from main, change the health test so
>      it fails, push it, and open a draft PR titled "DO NOT MERGE: CI gate test".
>    - Wait for CI, then show me `gh pr checks` and `gh pr view --json
>      mergeStateStatus,mergeable`. It should be blocked. Pause so I can take a
>      screenshot of the blocked merge button.
>    - After I say "done", close the PR with a comment, and delete the remote and
>      local test/ci-gate branches (git push origin --delete, git branch -D on that
>      exact name only).
>    - Then update the README CI wording from "configured to require" to say the
>      gate was tested on <date> with a deliberately failing PR (link the closed PR).
> 2. Issue #1: confirm the ruleset requires backend and frontend (gh api), then
>    close #1 with a comment stating only what was verified.
> 3. Sweeps (report findings, don't fix without telling me):
>    - grep -rn "TODO" README.md docs/ — list each; the only ones allowed are
>      mine to fill in.
>    - Secrets/personal data: search the repo and full git history for tokens
>      (ghp_, github_pat_, "token", "secret") and for any email that isn't the
>      GitHub noreply address; also `git log --all --format='%ae %ce' | sort -u`.
>    - `gh repo view --json visibility` — confirm it is public.
> 4. Time estimate: from git log, show the first and last commit time on main and
>    for each merged branch, and the total span per day. Don't write a number
>    into the README; give me the data.
> 5. Leave placeholders in docs/accessibility.md for my VoiceOver results (I'll
>    give you my notes) and in README "How this was built" (I'll give you text).
>
> AI log entry for #13 with this prompt verbatim plus the "Drafted with Claude
> (chat) acting as reviewer; I reviewed it before sending." line; "What I did with
> it" as a TODO. Clean up scratch files only with rm -f on literal paths. Commit as
> docs/chore. Don't push until I say "push". PR uses "Closes #13" only once every
> checklist item is done, including my manual ones.

Drafted with Claude (chat) acting as reviewer; I reviewed it before sending.

**Follow-up after the plan (verbatim):**

> Approved, including your three additions (draft -> ready for the gate test,
> comment-only on #1, fresh-clone rerun on current main). For the console sweep:
> the server startup log, the seed log and the error handler's server-side
> logging are intentional — report them as such; flag only anything else.
> I'll correct the dates in "How this was built" myself once I see the time table.
> Go ahead.
> Also update README "How this was built" with the real timeline, from the git
> data in step 4:
> - Replace the dates with the actual first and last commit dates of this repo
>   (local time, +0800).

**Follow-up after the CI gate pause (verbatim):**

> Yes to both: run the #13 issue edit and post the #1 comment as written.
> Screenshot taken — done. Close #27 and delete test/ci-gate as planned, then
> update the README CI wording and write the #13 AI log entry. Keep the
> "More screenshots" fold.

**Output summary:** Claude Code tested the CI gate with a deliberately failing
draft PR (#27). Once it was out of draft, with `backend` failing, GitHub
reported `mergeStateStatus: BLOCKED`. The PR was then closed unmerged, the
`test/ci-gate` branch was deleted, and the README now says the gate was
tested.

It also:
- reworded the demo video item on #13, and commented on #1 with the verified
  ruleset settings
- added two screenshots: form validation, and the list sorted by priority
- corrected the dates in "How this was built"
- added a VoiceOver placeholder
- reran the fresh clone on `main`: tests, lint and build pass
- checked the live app with read-only GETs
- reported the sweeps: TODOs, open `[CHECK]` markers, `console` calls, a
  secrets and email search with no matches printed, visibility `PUBLIC`, and
  commit-time data for each branch and day

**What I did with it:** I planned the final QA and checked Claude Code's plan, which corrected my approach to the CI gate test: a draft PR is always blocked, so the PR was marked ready before checking. The deliberately failing PR (#27) showed the merge blocked by the failing backend check, which proves the ruleset gate works with no bypass, including for me as owner; I took a screenshot as evidence. I skipped the optional demo video and added two more
screenshots instead. I did the VoiceOver pass myself and found no issues. I reviewed the sweep results (no tokens in history, only my noreply email in commits, intentional console logs only, repo public), resolved the open [CHECK] markers in the log honestly, and corrected the dates and time spent in "How this was built" from the commit timeline. I clicked through the live site: created an order, changed a status and sorted by priority.

## 2026-12-04: JWT authentication (#14)

**Prompt (verbatim):**

> <pasted_content id="f10b">
> Issue #14: JWT authentication (stretch). Plan mode first — show me the plan
> before writing code.
>
> Context: read CLAUDE.md, docs/api.md, docs/deploy.md, backend config/app/
> middleware/routes and the frontend API client, store and components first.
> Keep the existing layering and error shape.
>
> Branch: git checkout main && git pull, then feat/14-jwt-auth.
>
> Decisions:
> - Reads stay public (GET /api/orders, GET /api/orders/:id, /api/health).
>   Writes (POST /api/orders, PATCH /api/orders/:id) require a valid token.
> - One demo user from env: AUTH_USERNAME and AUTH_PASSWORD. Compare with
>   crypto.timingSafeEqual on fixed-length hashes. No users table.
> - POST /api/auth/login { username, password } -> 200 { token, expiresAt };
>   wrong credentials -> 401 with a generic message (don't say which part was
>   wrong). Validate the body with zod.
> - Tokens: HS256 signed with JWT_SECRET, 1 hour expiry, subject = username.
>   Use a maintained JWT library rather than hand-rolled crypto: propose one
>   (e.g. jose), tell me its version, dependencies and licence, and confirm it
>   works with our Node and TypeScript pins before installing.
> - Missing/invalid/expired token on a write -> 401 { error: { message } } with
>   a WWW-Authenticate: Bearer header. Use the injected clock for expiry checks
>   so tests are deterministic.
> - Config: JWT_SECRET required in production (NODE_ENV=production): fail fast
>   with a clear message if missing or shorter than 32 characters. In dev/test,
>   allow a clearly named fallback dev secret with a one-line startup warning.
>   If AUTH_USERNAME/AUTH_PASSWORD are unset, login always fails (writes are
>   effectively disabled) and startup logs a warning.
> - Never log tokens, passwords or the secret. Never write real credentials into
>   the repo, tests or docs — tests use obvious fake values.
>
> Frontend:
> - A small "Sign in" form (username, password, visible labels, errors linked
>   with aria-describedby, focus handling like the create form) and a "Signed in
>   as <name> · Sign out" state in the app bar.
> - Token kept in the store and in sessionStorage (wrapped in try/catch); cleared
>   on sign out and on any 401.
> - The API client sends Authorization: Bearer on POST/PATCH.
> - Signed out: the create form and status buttons are replaced by a short
>   message with a link/button to sign in (don't just disable them silently).
>   A 401 mid-session signs out and announces "Your session has expired. Please
>   sign in again." in the live region.
> - Contrast and 44px targets for anything new; add to the contrast test and
>   the axe test.
>
> Tests:
> - backend: login success/failure/validation; writes 401 without token, with a
>   bad signature, with an expired token (fixed clock); writes succeed with a
>   valid token; reads stay public; config fails fast without JWT_SECRET in
>   production; nothing sensitive in logs.
> - frontend: client adds the header; store sign in/out and sessionStorage;
>   sign-in form validation and errors; signed-out view; 401 signs out and
>   announces.
>
> Docs: docs/api.md (auth endpoint, which routes need a token, 401 shape);
> docs/deploy.md (new env vars: JWT_SECRET generated with
> `openssl rand -base64 32`, AUTH_USERNAME, AUTH_PASSWORD — set in Render only);
> README: replace the "no auth" limitation, add a "Demo login" line with a
> placeholder "<demo username / password — filled in by Fahmi>", and note the
> trade-offs (sessionStorage vs httpOnly cookie, no rate limiting on login,
> single demo user). CLAUDE.md: record these decisions.
>
> Commits (small, conventional), AI log entry (prompt verbatim + the "Drafted
> with Claude (chat) acting as reviewer; I reviewed it before sending." line,
> "What I did with it" as a TODO). Run lint/test/build in both packages without
> pipes. Start the servers with fake local credentials passed as env vars on the
> command line (not written to any file) and give me the URL. Clean up only with
> rm -f on literal paths. Do not push until I say "push".

Drafted with Claude (chat) acting as reviewer; I reviewed it before sending.

**Follow-up after the plan (verbatim):**

> Approved. Answers: Short JWT_SECRET (< 32 chars) fails in every environment — yes. jose spike first as planned. If the jest transform doesn't work, switch to jsonwebtoken 9 without asking; tell me in the summary and in the AI log. Go ahead.

**Output summary:** Claude Code added sign-in with one demo user from env:
`POST /api/auth/login` returns an HS256 JWT (1 hour, signed with `jose`), and
`POST`/`PATCH` on orders now need `Authorization: Bearer`, checked before
validation, with 401s carrying `WWW-Authenticate: Bearer`. The frontend got a
sign-in form, an app-bar signed-in state, a signed-out view in both panels,
and sign-out with an announcement on any 401. Docs and the CLAUDE.md
decisions were updated.

Notes:
- **jose was kept.** It is ESM-only; the spike showed Node 24 and TypeScript
  load it, and Jest does once `node_modules/jose` is transformed with ts-jest,
  so `jsonwebtoken` wasn't needed.
- **Commit order changed from the plan:** the auth store came before the
  bearer-token change, so every commit compiles.
- **Checks:** 222 backend and 256 frontend tests, lint and build pass. Break
  and confirm: removing auth from PATCH, the clock from token checks, or the
  store's 401 handling each made tests fail. Curl against a local server with
  made-up credentials (login 200/401, write 401 with the header, 201 with a
  token, reads public), and `NODE_ENV=production` without `JWT_SECRET` exits 1.

**What I did with it:** I decided the scope: reads stay public and only
creating orders and changing status need a login, with one demo user set
through environment variables, so the live demo stays easy to view but can't be
changed by anyone with the URL. I chose to keep the token in the tab's session
storage and documented the trade-off against an httpOnly cookie. I reviewed the plan and approved a scratch spike before adding the JWT library,
because jose 6 is ESM-only and our backend is CommonJS; the spike needed a Jest
config change to transform jose's files, which worked, so jose stayed and no
fallback was needed. I chose to make
a JWT_SECRET shorter than 32 characters fail in every environment, not only
production. I tested it locally in the browser: signed out, the orders are
visible with a sign-in prompt; a wrong password shows an error with focus on
Username; signed in, I created an order and changed a status; signing out
removes the status buttons. I added the demo login to the README myself, using
a throwaway password that isn't used anywhere else.
