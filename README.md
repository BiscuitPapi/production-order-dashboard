# Production Order Dashboard

ERP module to view, create and update manufacturing production orders (Vue 3 + Express + SQLite).

Setup instructions coming soon.

## Assumptions

- **"Today" means today in UTC.** A new order's `dueDate` must not be before
  today, using the server's current date in UTC. Near midnight this can differ
  from a user's local date by one day.

See also: [API reference](docs/api.md), [data model](docs/data-model.md).
