import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';

export type Db = Database.Database;

export const IN_MEMORY = ':memory:';
export const DEFAULT_DATABASE_PATH = './data/orders.db';

/**
 * Opens the SQLite database. Uses DATABASE_PATH, or ./data/orders.db.
 * Pass ':memory:' for an in-memory database (tests).
 */
export function openDatabase(
  databasePath: string = process.env.DATABASE_PATH ?? DEFAULT_DATABASE_PATH,
): Db {
  if (databasePath !== IN_MEMORY) {
    fs.mkdirSync(path.dirname(path.resolve(databasePath)), { recursive: true });
  }

  const db = new Database(databasePath);
  db.pragma('foreign_keys = ON');
  if (databasePath !== IN_MEMORY) {
    db.pragma('journal_mode = WAL');
  }
  return db;
}

/** Creates the schema if it does not exist. Safe to run on every start. */
export function migrate(db: Db): void {
  db.exec(`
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
  `);
}
