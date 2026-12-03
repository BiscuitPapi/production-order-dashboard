# API reference

JSON over HTTP. All endpoints are under `/api`. Request bodies must be sent with
`Content-Type: application/json`.

| Method | Path | Purpose | Success |
|---|---|---|---|
| GET | `/api/health` | Liveness check | 200 |
| GET | `/api/orders` | List orders (paged, filterable) | 200 |
| GET | `/api/orders/:id` | Get one order | 200 |
| POST | `/api/orders` | Create an order | 201 |
| PATCH | `/api/orders/:id` | Change an order's status | 200 |

## The order object

```json
{
  "id": 1,
  "productName": "Steel bracket",
  "quantity": 50,
  "status": "Pending",
  "dueDate": "2026-12-20",
  "createdAt": "2026-12-03T15:25:35.952Z",
  "updatedAt": "2026-12-03T15:25:35.952Z"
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

## GET /api/orders

Lists orders, one page at a time.

**Query parameters** (all optional; other parameters are ignored):

| Name | Default | Rules |
|---|---|---|
| `limit` | `20` | Whole number, 1 to **100**. |
| `offset` | `0` | Whole number, 0 or more. |
| `status` | (all) | `Pending`, `In Progress` or `Completed`. Give it once. |

**Order:** `dueDate` ascending, then `id` ascending. Ties are broken by `id`, so
pages are stable.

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
      "updatedAt": "2026-12-03T15:25:35.960Z"
    },
    {
      "id": 1,
      "productName": "Steel bracket",
      "quantity": 50,
      "status": "Pending",
      "dueDate": "2026-12-20",
      "createdAt": "2026-12-03T15:25:35.952Z",
      "updatedAt": "2026-12-03T15:25:35.952Z"
    }
  ],
  "meta": { "total": 2, "limit": 2, "offset": 0 }
}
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
  "updatedAt": "2026-12-03T15:25:35.952Z"
}
```

Unknown id:

```http
HTTP/1.1 404 Not Found

{ "error": { "message": "Order 999 not found" } }
```

## POST /api/orders

Creates an order. New orders always start as `Pending`, and the server sets
`id`, `status`, `createdAt` and `updatedAt`.

**Body** (exactly these fields; unknown fields are rejected):

| Field | Rules |
|---|---|
| `productName` | String. Leading and trailing spaces are trimmed; then 1–100 characters. |
| `quantity` | JSON number, whole, greater than 0. `"5"` (a string) is rejected. |
| `dueDate` | `YYYY-MM-DD`, a real calendar date (`2026-02-30` is rejected), not before today. **Today is the server's current date in UTC.** |

```bash
curl -i -X POST http://localhost:3000/api/orders \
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
  "updatedAt": "2026-12-03T15:25:35.952Z"
}
```

Invalid body. Every problem is listed:

```bash
curl -i -X POST http://localhost:3000/api/orders \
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

Changes the status. The body must contain `status` and nothing else. The server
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
  "updatedAt": "2026-12-03T15:25:35.977Z"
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

## Errors

Every error has the same shape:

```json
{ "error": { "message": "Human-readable summary", "details": "optional" } }
```

- **Validation errors**: `details` is a list of `{ "path", "message" }`, one per
  problem. `path` is the field name (`quantity`, `id`, `limit`, …).
- **Invalid transition**: `details` is `{ "from", "to" }`.
- **Other errors** have no `details`.

| Status | When | Message |
|---|---|---|
| 400 | Invalid body, `:id` or query parameter | `Validation failed` (with `details`) |
| 400 | Body is not valid JSON | `Malformed JSON body` |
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
