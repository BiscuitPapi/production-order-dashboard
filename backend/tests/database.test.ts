import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { IN_MEMORY, migrate, openDatabase, type Db } from '../src/db/database.js';

const TS = '2026-01-01T00:00:00.000Z';

function insert(db: Db, values: { quantity: unknown; status?: unknown }): void {
  if (values.status === undefined) {
    db.prepare(
      `INSERT INTO orders (product_name, quantity, due_date, created_at, updated_at)
       VALUES ('Widget', ?, '2026-02-01', ?, ?)`,
    ).run(values.quantity, TS, TS);
    return;
  }
  db.prepare(
    `INSERT INTO orders (product_name, quantity, status, due_date, created_at, updated_at)
     VALUES ('Widget', ?, ?, '2026-02-01', ?, ?)`,
  ).run(values.quantity, values.status, TS, TS);
}

describe('database', () => {
  let db: Db;

  beforeEach(() => {
    db = openDatabase(IN_MEMORY);
    migrate(db);
  });

  afterEach(() => db.close());

  it('migrate is idempotent', () => {
    expect(() => migrate(db)).not.toThrow();
  });

  it('creates the status and due_date indexes', () => {
    const names = db
      .prepare(`SELECT name FROM sqlite_master WHERE type = 'index' AND tbl_name = 'orders'`)
      .pluck()
      .all();
    expect(names).toEqual(expect.arrayContaining(['idx_orders_status', 'idx_orders_due_date']));
  });

  it('defaults status to Pending', () => {
    insert(db, { quantity: 5 });
    expect(db.prepare('SELECT status FROM orders').pluck().get()).toBe('Pending');
  });

  it.each([0, -1])('rejects quantity %d', (quantity) => {
    expect(() => insert(db, { quantity })).toThrow(/CHECK constraint failed/);
  });

  it('rejects an unknown status', () => {
    expect(() => insert(db, { quantity: 1, status: 'Cancelled' })).toThrow(
      /CHECK constraint failed/,
    );
  });

  it('rejects a non-integer quantity (STRICT table)', () => {
    expect(() => insert(db, { quantity: 'ten' })).toThrow(/cannot store TEXT value in INTEGER/);
  });

  it('creates the parent directory for a file database', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'orders-db-'));
    const file = path.join(dir, 'nested', 'orders.db');
    const fileDb = openDatabase(file);
    migrate(fileDb);
    fileDb.close();
    expect(fs.existsSync(file)).toBe(true);
    fs.rmSync(dir, { recursive: true, force: true });
  });
});
