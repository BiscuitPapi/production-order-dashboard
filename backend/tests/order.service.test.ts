import { InvalidTransitionError, NotFoundError } from '../src/domain/errors.js';
import { ORDER_STATUSES, type Order, type OrderStatus } from '../src/domain/order.js';
import type { NewOrderRecord, OrderRepository } from '../src/repositories/order.repository.js';
import {
  byPriority,
  createOrderService,
  type OrderService,
} from '../src/services/order.service.js';

const CREATED = '2026-01-01T00:00:00.000Z';
const NOW = new Date('2026-01-05T10:00:00.000Z');

/** In-memory fake so the service is tested without a database. */
function createFakeRepository(): OrderRepository {
  const orders = new Map<number, Order>();
  let nextId = 1;

  return {
    findAll: ({ limit, offset, status }) =>
      [...orders.values()]
        .filter((o) => status === undefined || o.status === status)
        .slice(offset, offset + limit),
    findAllMatching: ({ status } = {}) =>
      [...orders.values()]
        .filter((o) => status === undefined || o.status === status)
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.id - b.id),
    count: ({ status } = {}) =>
      [...orders.values()].filter((o) => status === undefined || o.status === status).length,
    findById: (id) => orders.get(id),
    create: (record: NewOrderRecord) => {
      const order: Order = { id: nextId++, ...record };
      orders.set(order.id, order);
      return order;
    },
    updateStatus: (id, status, updatedAt) => {
      const existing = orders.get(id);
      if (existing === undefined) return undefined;
      const updated = { ...existing, status, updatedAt };
      orders.set(id, updated);
      return updated;
    },
  };
}

function seedOrder(repository: OrderRepository, status: OrderStatus): Order {
  return repository.create({
    productName: 'Valve body',
    quantity: 4,
    status,
    dueDate: '2026-02-01',
    createdAt: CREATED,
    updatedAt: CREATED,
  });
}

const ALLOWED: ReadonlyArray<[OrderStatus, OrderStatus]> = [
  ['Pending', 'In Progress'],
  ['In Progress', 'Pending'],
  ['In Progress', 'Completed'],
];

const REJECTED: ReadonlyArray<[OrderStatus, OrderStatus]> = ORDER_STATUSES.flatMap((from) =>
  ORDER_STATUSES.map((to): [OrderStatus, OrderStatus] => [from, to]),
).filter(([from, to]) => !ALLOWED.some(([a, b]) => a === from && b === to));

describe('order service', () => {
  let repository: OrderRepository;
  let service: OrderService;

  beforeEach(() => {
    repository = createFakeRepository();
    service = createOrderService({ repository, clock: () => NOW });
  });

  it('covers all 9 status pairs', () => {
    expect(ALLOWED.length + REJECTED.length).toBe(9);
  });

  describe('changeStatus', () => {
    it.each(ALLOWED)('allows %s -> %s and sets updatedAt from the clock', (from, to) => {
      const order = seedOrder(repository, from);

      const updated = service.changeStatus(order.id, to);

      expect(updated.status).toBe(to);
      expect(updated.updatedAt).toBe(NOW.toISOString());
      expect(updated.createdAt).toBe(CREATED);
    });

    it.each(REJECTED)('rejects %s -> %s', (from, to) => {
      const order = seedOrder(repository, from);

      expect(() => service.changeStatus(order.id, to)).toThrow(InvalidTransitionError);
      expect(repository.findById(order.id)?.status).toBe(from);
    });

    it('reports from and to on the error', () => {
      const order = seedOrder(repository, 'Completed');
      try {
        service.changeStatus(order.id, 'Pending');
        throw new Error('expected InvalidTransitionError');
      } catch (error) {
        expect(error).toBeInstanceOf(InvalidTransitionError);
        expect(error).toMatchObject({ from: 'Completed', to: 'Pending' });
      }
    });

    it('throws NotFoundError for an unknown id', () => {
      expect(() => service.changeStatus(42, 'In Progress')).toThrow(NotFoundError);
    });
  });

  describe('getById', () => {
    it('returns the order', () => {
      const order = seedOrder(repository, 'Pending');
      // Due 2026-02-01, 27 days after NOW: 70 * 3/30 + 30 * 4/500 = 7.24
      expect(service.getById(order.id)).toEqual({
        ...order,
        priority: { score: 7, level: 'Low' },
      });
    });

    it('throws NotFoundError for an unknown id', () => {
      expect(() => service.getById(42)).toThrow(new NotFoundError('Order', 42));
    });
  });

  describe('create', () => {
    it('defaults status to Pending and stamps both timestamps from the clock', () => {
      const order = service.create({ productName: 'Shaft', quantity: 3, dueDate: '2026-03-01' });

      expect(order).toEqual({
        id: 1,
        productName: 'Shaft',
        quantity: 3,
        dueDate: '2026-03-01',
        status: 'Pending',
        createdAt: NOW.toISOString(),
        updatedAt: NOW.toISOString(),
        priority: { score: 0, level: 'Low' },
      });
    });
  });

  describe('list', () => {
    it('returns the page and the total for the same filter', () => {
      seedOrder(repository, 'Pending');
      seedOrder(repository, 'Completed');
      seedOrder(repository, 'Completed');

      expect(service.list({ limit: 1, offset: 0, status: 'Completed' })).toEqual({
        orders: [expect.objectContaining({ status: 'Completed' })],
        total: 2,
      });
      expect(service.list({ limit: 10, offset: 0 }).total).toBe(3);
    });
  });

  describe('priority', () => {
    it('adds a priority to every listed order, null for Completed', () => {
      seedOrder(repository, 'Pending');
      seedOrder(repository, 'In Progress');
      seedOrder(repository, 'Completed');

      expect(service.list({ limit: 10, offset: 0 }).orders.map((o) => o.priority)).toEqual([
        { score: 7, level: 'Low' },
        { score: 7, level: 'Low' },
        null,
      ]);
    });

    it('scores with the injected clock, so the same order changes over time', () => {
      const order = seedOrder(repository, 'Pending');
      const onDueDate = createOrderService({
        repository,
        clock: () => new Date('2026-02-01T23:59:00.000Z'),
      });

      expect(onDueDate.getById(order.id).priority).toEqual({ score: 70, level: 'High' });
    });

    it('drops the priority when an order is completed', () => {
      const order = seedOrder(repository, 'In Progress');

      expect(service.changeStatus(order.id, 'Completed').priority).toBeNull();
    });
  });
});

describe('byPriority', () => {
  const base = {
    productName: 'Part',
    quantity: 1,
    status: 'Pending' as const,
    createdAt: CREATED,
    updatedAt: CREATED,
  };
  const order = (id: number, dueDate: string, score: number | null) => ({
    ...base,
    id,
    dueDate,
    priority: score === null ? null : { score, level: 'Low' as const },
  });

  it('sorts by score, then earlier due date, then id, with no priority last', () => {
    const orders = [
      order(1, '2026-01-10', null),
      order(2, '2026-01-20', 30),
      order(3, '2026-01-10', 30),
      order(4, '2026-01-10', 30),
      order(5, '2026-02-01', 80),
      order(6, '2026-01-01', null),
    ];

    expect([...orders].sort(byPriority).map((o) => o.id)).toEqual([5, 3, 4, 2, 6, 1]);
  });
});
