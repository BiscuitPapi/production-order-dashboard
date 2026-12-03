import { IN_MEMORY, migrate, openDatabase, type Db } from '../src/db/database.js';
import { seedIfEmpty } from '../src/db/seed.js';
import { ORDER_STATUSES } from '../src/domain/order.js';
import { createOrderRepository } from '../src/repositories/order.repository.js';

const TODAY = new Date('2026-06-15T09:30:00.000Z');

describe('seedIfEmpty', () => {
  let db: Db;

  beforeEach(() => {
    db = openDatabase(IN_MEMORY);
    migrate(db);
  });

  afterEach(() => db.close());

  it('inserts 6 orders covering every status', () => {
    expect(seedIfEmpty(db, TODAY)).toEqual({ inserted: 6, existing: 0 });

    const repo = createOrderRepository(db);
    expect(repo.count()).toBe(6);
    for (const status of ORDER_STATUSES) {
      expect(repo.count({ status })).toBeGreaterThan(0);
    }
  });

  it('uses due dates relative to today, including overdue and far-out orders', () => {
    seedIfEmpty(db, TODAY);
    const orders = createOrderRepository(db).findAll({ limit: 10, offset: 0 });
    const today = '2026-06-15';

    expect(orders.every((o) => /^\d{4}-\d{2}-\d{2}$/.test(o.dueDate))).toBe(true);
    expect(orders.some((o) => o.dueDate < today && o.status !== 'Completed')).toBe(true);
    expect(orders.at(-1)?.dueDate).toBe('2026-08-14');
  });

  it('does nothing when orders already exist', () => {
    seedIfEmpty(db, TODAY);

    expect(seedIfEmpty(db, TODAY)).toEqual({ inserted: 0, existing: 6 });
    expect(createOrderRepository(db).count()).toBe(6);
  });
});
