# Data model

The backend stores production orders in SQLite through better-sqlite3. The schema
is created by `migrate()` in `backend/src/db/database.ts` and is safe to run on every
start.

## `orders` table

```sql
CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  product_name TEXT NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  status TEXT NOT NULL DEFAULT 'Pending'
    CHECK (status IN ('Pending', 'In Progress', 'Completed')),
  due_date TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
) STRICT;

CREATE INDEX IF NOT EXISTS idx_orders_status ON orders (status);
CREATE INDEX IF NOT EXISTS idx_orders_due_date ON orders (due_date);
```

| Column | API field | Notes |
|---|---|---|
| `id` | `id` | Also the order number. |
| `product_name` | `productName` | |
| `quantity` | `quantity` | Positive integer. |
| `status` | `status` | `Pending`, `In Progress` or `Completed`. |
| `due_date` | `dueDate` | Calendar date, `YYYY-MM-DD`. |
| `created_at` | `createdAt` | ISO 8601 UTC timestamp. |
| `updated_at` | `updatedAt` | ISO 8601 UTC timestamp, changed on every status change. |

## Why these constraints

- **`STRICT` table.** SQLite normally accepts any value in any column. STRICT makes
  it reject, for example, text in `quantity`, so type mistakes fail at insert.
- **`CHECK (quantity > 0)`.** An order for zero or a negative number of items makes no
  sense. The API validates this too; the database is the last line of defence.
- **`CHECK (status IN (...))`.** Keeps the stored statuses to the three the service
  knows about. Which *transitions* are allowed is a business rule and lives in the
  service, not the database.
- **`DEFAULT 'Pending'`.** New orders start as Pending. The service also sets it
  explicitly.
- **`AUTOINCREMENT`.** Ids are never reused after a delete, so an order number always
  points at the same order.
- **Dates as text.** `YYYY-MM-DD` and ISO 8601 UTC strings sort correctly as text, so
  ordering and comparisons work without date functions.

## Why these indexes

- **`idx_orders_status`** supports filtering the list by status.
- **`idx_orders_due_date`** supports the default list order (`due_date`, then `id`)
  and finding overdue orders.

## Where the mapping happens

Only the repository (`backend/src/repositories/order.repository.ts`) touches the
database. It uses prepared statements and maps snake_case columns to camelCase
fields, so the rest of the code only sees the `Order` type.
