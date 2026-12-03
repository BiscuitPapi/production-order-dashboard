import { IN_MEMORY, migrate, openDatabase, type Db } from '../src/db/database.js';
import type { OrderStatus } from '../src/domain/order.js';
import {
  createOrderRepository,
  type NewOrderRecord,
  type OrderRepository,
} from '../src/repositories/order.repository.js';

const TS = '2026-01-01T00:00:00.000Z';

function record(overrides: Partial<NewOrderRecord> = {}): NewOrderRecord {
  return {
    productName: 'Gear housing',
    quantity: 10,
    status: 'Pending',
    dueDate: '2026-02-01',
    createdAt: TS,
    updatedAt: TS,
    ...overrides,
  };
}

describe('order repository', () => {
  let db: Db;
  let repo: OrderRepository;

  beforeEach(() => {
    db = openDatabase(IN_MEMORY);
    migrate(db);
    repo = createOrderRepository(db);
  });

  afterEach(() => db.close());

  describe('create', () => {
    it('inserts a row and returns it in camelCase', () => {
      const order = repo.create(record());

      expect(order).toEqual({
        id: 1,
        productName: 'Gear housing',
        quantity: 10,
        status: 'Pending',
        dueDate: '2026-02-01',
        createdAt: TS,
        updatedAt: TS,
      });
    });

    it('stores the given status', () => {
      expect(repo.create(record({ status: 'Completed' })).status).toBe('Completed');
    });

    it('propagates CHECK constraint failures', () => {
      expect(() => repo.create(record({ quantity: 0 }))).toThrow(/CHECK constraint failed/);
      expect(() => repo.create(record({ status: 'Shipped' as OrderStatus }))).toThrow(
        /CHECK constraint failed/,
      );
    });
  });

  describe('findById', () => {
    it('returns the order', () => {
      const created = repo.create(record());
      expect(repo.findById(created.id)).toEqual(created);
    });

    it('returns undefined when missing', () => {
      expect(repo.findById(999)).toBeUndefined();
    });
  });

  describe('findAll', () => {
    beforeEach(() => {
      repo.create(record({ productName: 'C', dueDate: '2026-03-01', status: 'Completed' }));
      repo.create(record({ productName: 'A', dueDate: '2026-01-15' }));
      repo.create(record({ productName: 'B', dueDate: '2026-02-01', status: 'In Progress' }));
      repo.create(record({ productName: 'A2', dueDate: '2026-01-15', status: 'In Progress' }));
    });

    it('orders by due date, then id', () => {
      const names = repo.findAll({ limit: 10, offset: 0 }).map((o) => o.productName);
      expect(names).toEqual(['A', 'A2', 'B', 'C']);
    });

    it('applies limit and offset', () => {
      const names = repo.findAll({ limit: 2, offset: 1 }).map((o) => o.productName);
      expect(names).toEqual(['A2', 'B']);
    });

    it('returns an empty page past the end', () => {
      expect(repo.findAll({ limit: 10, offset: 10 })).toEqual([]);
    });

    it('filters by status', () => {
      const names = repo
        .findAll({ limit: 10, offset: 0, status: 'In Progress' })
        .map((o) => o.productName);
      expect(names).toEqual(['A2', 'B']);
    });

    it('findAllMatching returns every match in the same order, unpaged', () => {
      expect(repo.findAllMatching().map((o) => o.productName)).toEqual(['A', 'A2', 'B', 'C']);
      expect(repo.findAllMatching({ status: 'In Progress' }).map((o) => o.productName)).toEqual([
        'A2',
        'B',
      ]);
    });
  });

  describe('count', () => {
    it('counts all orders and by status', () => {
      expect(repo.count()).toBe(0);
      repo.create(record());
      repo.create(record({ status: 'Completed' }));
      repo.create(record({ status: 'Completed' }));

      expect(repo.count()).toBe(3);
      expect(repo.count({ status: 'Completed' })).toBe(2);
      expect(repo.count({ status: 'In Progress' })).toBe(0);
    });
  });

  describe('updateStatus', () => {
    it('updates status and updatedAt and returns the order', () => {
      const created = repo.create(record());
      const later = '2026-01-02T00:00:00.000Z';

      const updated = repo.updateStatus(created.id, 'In Progress', later);

      expect(updated).toEqual({ ...created, status: 'In Progress', updatedAt: later });
      expect(repo.findById(created.id)).toEqual(updated);
    });

    it('returns undefined when missing', () => {
      expect(repo.updateStatus(999, 'Completed', TS)).toBeUndefined();
    });
  });
});
