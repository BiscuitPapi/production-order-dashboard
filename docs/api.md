# API reference

JSON over HTTP. All endpoints are under `/api`. Request bodies must be sent with
`Content-Type: application/json`.

| Method | Path | Purpose | Token | Success |
|---|---|---|---|---|
| GET | `/api/health` | Liveness check | no | 200 |
| POST | `/api/auth/login` | Sign in, get a token | no | 200 |
| GET | `/api/orders` | List orders (paged, filterable) | no | 200 |
| GET | `/api/orders/:id` | Get one order | no | 200 |
| POST | `/api/orders` | Create an order | **yes** | 201 |
| PATCH | `/api/orders/:id` | Change an order's status | **yes** | 200 |

Reads are public. Creating an order and changing its status need a token; see
[Authentication](#authentication).

## Authentication

There is one demo user, set on the server with `AUTH_USERNAME` and
`AUTH_PASSWORD` (see [deploy](deploy.md#service-settings)). If either is unset,
login always fails, so writes are disabled.

### POST /api/auth/login

**Body** (exactly these fields): `username` and `password`, each a non-empty
string of at most 200 characters.

```bash
curl -i -X POST http://localhost:3000/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"username":"demo","password":"your-password"}'
```

```http
HTTP/1.1 200 OK

{ "token": "eyJhbGciOiJIUzI1NiJ9…", "expiresAt": "2026-12-04T11:00:00.000Z" }
```

- The token is a JWT signed with HS256 (`JWT_SECRET` on the server). Its subject
  is the username, and it expires **1 hour** after login (`expiresAt`). There is
  no refresh: sign in again.
- Wrong credentials give **401** `Invalid username or password`. The message
  never says which part was wrong.
- An invalid body gives **400** `Validation failed` with `details`.

### Sending the token

Send it as `Authorization: Bearer <token>` on `POST /api/orders` and
`PATCH /api/orders/:id`. The examples below use a shell variable:

```bash
TOKEN='<token from the login response>'
```

The token is checked **before** the body is validated. Without a valid token the
answer is **401** with a `WWW-Authenticate: Bearer` header:

| Case | Message |
|---|---|
| No `Authorization` header | `Authentication required` |
| Not `Bearer <token>`, malformed, wrong signature, expired, or for a user that no longer exists | `Invalid or expired token` |

```http
HTTP/1.1 401 Unauthorized
WWW-Authenticate: Bearer

{ "error": { "message": "Authentication required" } }
```

## The order object

```json
{
  "id": 1,
  "productName": "Steel bracket",
  "quantity": 50,
  "status": "Pending",
  "dueDate": "2026-12-20",
  "createdAt": "2026-12-03T15:25:35.952Z",
  "updatedAt": "2026-12-03T15:25:35.952Z",
  "priority": { "score": 33, "level": "Low" }
}
```

| Field | Type | Notes |
|---|---|---|
| `id` | integer | Also the order number. Assigned by the server. |
| `productName` | string | 1–100 characters after trimming. |
| `quantity` | integer | Greater than 0. |
| `status` | string | `Pending`, `In Progress` or `Completed`. |
| `dueDate` | string | Calendar date, `YYYY-MM-DD`. |
| `createdAt` | string | ISO 8601 UTC timestamp. Set by the server. |
| `updatedAt` | string | ISO 8601 UTC timestamp. Changes on every status change. |
| `priority` | object or `null` | `{ "score": 0–100, "level": "High" \| "Medium" \| "Low" }`, or `null` for Completed orders. Computed on every read, never stored. See [Priority](#priority). |

Example priorities on this page are computed for a "today" of 2026-12-03.

## GET /api/orders

Lists orders, one page at a time.

**Query parameters** (all optional; other parameters are ignored):

| Name | Default | Rules |
|---|---|---|
| `limit` | `20` | Whole number, 1 to **100**. |
| `offset` | `0` | Whole number, 0 or more. |
| `status` | (all) | `Pending`, `In Progress` or `Completed`. Give it once. |
| `sort` | `due` | `due` or `priority`. Anything else is a 400. |

**Order with `sort=due`** (the default): `dueDate` ascending, then `id`
ascending. Ties are broken by `id`, so pages are stable.

**Order with `sort=priority`:** `priority.score` descending, then the earlier
`dueDate`, then `id` ascending. Completed orders (priority `null`) come last, by
`dueDate` then `id`. The whole filtered set is sorted before `limit` and `offset`
are applied, so pages are stable and `meta` means the same as with `sort=due`.
See [Sorting by priority: limits](#sorting-by-priority-limits).

`meta.total` is the number of orders that match the filter, not the page size.
An `offset` past the end returns an empty `data` array.

```bash
curl -i "http://localhost:3000/api/orders?limit=2&offset=0"
```

```http
HTTP/1.1 200 OK
Content-Type: application/json; charset=utf-8

{
  "data": [
    {
      "id": 2,
      "productName": "Gear housing",
      "quantity": 12,
      "status": "Pending",
      "dueDate": "2026-12-10",
      "createdAt": "2026-12-03T15:25:35.960Z",
      "updatedAt": "2026-12-03T15:25:35.960Z",
      "priority": { "score": 54, "level": "Medium" }
    },
    {
      "id": 1,
      "productName": "Steel bracket",
      "quantity": 50,
      "status": "Pending",
      "dueDate": "2026-12-20",
      "createdAt": "2026-12-03T15:25:35.952Z",
      "updatedAt": "2026-12-03T15:25:35.952Z",
      "priority": { "score": 33, "level": "Low" }
    }
  ],
  "meta": { "total": 2, "limit": 2, "offset": 0 }
}
```

Sort by priority:

```bash
curl -i "http://localhost:3000/api/orders?sort=priority&limit=20&offset=0"
```

Filter by status (encode the space):

```bash
curl -i "http://localhost:3000/api/orders?status=In%20Progress"
```

## GET /api/orders/:id

`id` must be a positive integer.

```bash
curl -i http://localhost:3000/api/orders/1
```

```http
HTTP/1.1 200 OK

{
  "id": 1,
  "productName": "Steel bracket",
  "quantity": 50,
  "status": "Pending",
  "dueDate": "2026-12-20",
  "createdAt": "2026-12-03T15:25:35.952Z",
  "updatedAt": "2026-12-03T15:25:35.952Z",
  "priority": { "score": 33, "level": "Low" }
}
```

Unknown id:

```http
HTTP/1.1 404 Not Found

{ "error": { "message": "Order 999 not found" } }
```

## POST /api/orders

Creates an order. **Needs a token** ([Authentication](#authentication)). New
orders always start as `Pending`, and the server sets
`id`, `status`, `createdAt` and `updatedAt`.

**Body** (exactly these fields; unknown fields are rejected):

| Field | Rules |
|---|---|
| `productName` | String. Leading and trailing spaces are trimmed; then 1–100 characters. |
| `quantity` | JSON number, whole, greater than 0. `"5"` (a string) is rejected. |
| `dueDate` | `YYYY-MM-DD`, a real calendar date (`2026-02-30` is rejected), not before today. **Today is the server's current date in UTC.** |

```bash
curl -i -X POST http://localhost:3000/api/orders \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"productName":"Steel bracket","quantity":50,"dueDate":"2026-12-20"}'
```

```http
HTTP/1.1 201 Created

{
  "id": 1,
  "productName": "Steel bracket",
  "quantity": 50,
  "status": "Pending",
  "dueDate": "2026-12-20",
  "createdAt": "2026-12-03T15:25:35.952Z",
  "updatedAt": "2026-12-03T15:25:35.952Z",
  "priority": { "score": 33, "level": "Low" }
}
```

Invalid body. Every problem is listed:

```bash
curl -i -X POST http://localhost:3000/api/orders \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"productName":"  ","quantity":1.5,"dueDate":"2026-02-30","priority":"high"}'
```

```http
HTTP/1.1 400 Bad Request

{
  "error": {
    "message": "Validation failed",
    "details": [
      { "path": "productName", "message": "productName must not be empty" },
      { "path": "quantity", "message": "quantity must be a whole number" },
      { "path": "dueDate", "message": "dueDate must be a real calendar date" },
      { "path": "priority", "message": "Unknown field" }
    ]
  }
}
```

## PATCH /api/orders/:id

Changes the status. **Needs a token** ([Authentication](#authentication)). The
body must contain `status` and nothing else. The server
sets the status you send; it never toggles or picks the next status.

Allowed changes:

| From | To |
|---|---|
| Pending | In Progress |
| In Progress | Pending, Completed |
| Completed | (none, final) |

Any other change, including a change to the same status, returns **409**.

```bash
curl -i -X PATCH http://localhost:3000/api/orders/1 \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"status":"In Progress"}'
```

```http
HTTP/1.1 200 OK

{
  "id": 1,
  "productName": "Steel bracket",
  "quantity": 50,
  "status": "In Progress",
  "dueDate": "2026-12-20",
  "createdAt": "2026-12-03T15:25:35.952Z",
  "updatedAt": "2026-12-03T15:25:35.977Z",
  "priority": { "score": 33, "level": "Low" }
}
```

Not allowed:

```bash
curl -i -X PATCH http://localhost:3000/api/orders/2 \
  -H 'Content-Type: application/json' \
  -d '{"status":"Completed"}'
```

```http
HTTP/1.1 409 Conflict

{
  "error": {
    "message": "Cannot change status from Pending to Completed",
    "details": { "from": "Pending", "to": "Completed" }
  }
}
```

## Priority

Every order carries a priority so planners can see what to work on next. It is a
**rule-based heuristic, not machine learning**: a fixed formula of how soon the
order is due and how large it is. It is computed on every read and never stored.

```
urgency        = 1 if due today or earlier, else max(0, 1 - daysUntilDue / 30)
quantityFactor = min(quantity / 500, 1)
score          = round(100 * (0.7 * urgency + 0.3 * quantityFactor))
level          = High if score >= 70, Medium if 40–69, Low if < 40
```

- **Completed** orders have `"priority": null`.
- **Today** is the server's current date in UTC, the same rule as due-date
  validation. Scores change from day to day without any write: an order moves up
  as its due date gets closer.
- **Why 0.7 and 0.3:** any overdue or due-today order is always High, whatever
  its size (the lowest is quantity 1: 70.06, so 70). From 30 days out urgency is 0,
  so a large order far in the future scores at most 30 and cannot outrank an urgent
  one.
- **Rounding** is half up (77.5 gives 78).
- The constants live in `backend/src/services/priority.ts`; the decision is in
  CLAUDE.md, "Priority formula".

Examples (today 2026-12-03):

| Order | Due | Quantity | Score | Level |
|---|---|---|---|---|
| Pending | 2026-11-26 (overdue) | 120 | 77 | High |
| Pending | 2026-12-13 (10 days) | 40 | 49 | Medium |
| Pending | 2027-02-01 (60 days) | 1000 | 30 | Low |
| Completed | any | any | `null` | |

A status change returns the order with its new priority: `null` after
Completed. A list shown sorted by priority is not re-sorted by that response;
the client keeps the row where it is until it loads the list again.

### Sorting by priority: limits

The score depends on today's date, so it can't be kept in an index. For
`sort=priority`, the server loads **every order matching the filter**, scores
each one, sorts them in memory, then returns the requested page. That is fine
for thousands of orders, but cost grows with the size of the filtered set, not
the page size.

Ways forward if it gets too slow:
- **An SQL expression:** compute the score in `ORDER BY`, with
  `julianday(due_date) - julianday(:today)` for the days. SQLite then sorts
  and pages, and only one page leaves the database. The formula would then
  live in SQL as well as in TypeScript, and tests must keep the two the same.
- **A precomputed column** (`priority_score`), refreshed once a day just after
  midnight UTC and on every create or status change, with an index. Reads
  become a plain indexed sort. The cost is a scheduled job, and scores are
  stale if a daily run fails, until the next one succeeds.

## Errors

Every error has the same shape:

```json
{ "error": { "message": "Human-readable summary", "details": "optional" } }
```

- **Validation errors**: `details` is a list of `{ "path", "message" }`, one per
  problem. `path` is the field name (`quantity`, `id`, `limit`, `sort`, …).
- **Invalid transition**: `details` is `{ "from", "to" }`.
- **Other errors** have no `details`.

| Status | When | Message |
|---|---|---|
| 400 | Invalid body, `:id` or query parameter | `Validation failed` (with `details`) |
| 400 | Body is not valid JSON | `Malformed JSON body` |
| 401 | Write without an `Authorization` header (sent with `WWW-Authenticate: Bearer`) | `Authentication required` |
| 401 | Write with a malformed, forged or expired token | `Invalid or expired token` |
| 401 | Login with wrong credentials, or no demo user configured | `Invalid username or password` |
| 404 | No order with that id | `Order <id> not found` |
| 404 | No such route under `/api` (including unsupported methods) | `Route not found` |
| 409 | Status change not allowed | `Cannot change status from <from> to <to>` |
| 413 | Body larger than 100 kB (Express default) | `request entity too large` |
| 500 | Unexpected server error | `Internal server error` |

A 500 never includes the underlying error, stack trace or database details. The
server logs those instead.

Malformed JSON:

```http
HTTP/1.1 400 Bad Request

{ "error": { "message": "Malformed JSON body" } }
```

Unknown route:

```http
HTTP/1.1 404 Not Found

{ "error": { "message": "Route not found" } }
```
