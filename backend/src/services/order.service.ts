import { todayUtc } from '../domain/dates.js';
import { InvalidTransitionError, NotFoundError } from '../domain/errors.js';
import type {
  NewOrderInput,
  Order,
  OrderSort,
  OrderStatus,
  PrioritizedOrder,
} from '../domain/order.js';
import { canTransition } from '../domain/order-status.js';
import type { ListOptions, OrderRepository } from '../repositories/order.repository.js';
import { calculatePriority } from './priority.js';

export type Clock = () => Date;

export interface ListQuery extends ListOptions {
  /** Defaults to `due`. */
  sort?: OrderSort;
}

export interface OrderPage {
  orders: PrioritizedOrder[];
  total: number;
}

/** Every order the service returns carries its priority, computed on read. */
export interface OrderService {
  list(query: ListQuery): OrderPage;
  getById(id: number): PrioritizedOrder;
  create(input: NewOrderInput): PrioritizedOrder;
  changeStatus(id: number, status: OrderStatus): PrioritizedOrder;
}

export interface OrderServiceDeps {
  repository: OrderRepository;
  clock?: Clock;
}

/**
 * Highest score first, then the earlier due date, then the lower id.
 * Orders without a priority (Completed) go last, by due date then id.
 */
export function byPriority(a: PrioritizedOrder, b: PrioritizedOrder): number {
  const scoreA = a.priority?.score ?? -1;
  const scoreB = b.priority?.score ?? -1;
  if (scoreA !== scoreB) return scoreB - scoreA;
  if (a.dueDate !== b.dueDate) return a.dueDate < b.dueDate ? -1 : 1;
  return a.id - b.id;
}

export function createOrderService({
  repository,
  clock = () => new Date(),
}: OrderServiceDeps): OrderService {
  /** Adds the priority for the clock's UTC date. Nothing is stored. */
  function withPriority(order: Order, today = todayUtc(clock)): PrioritizedOrder {
    return { ...order, priority: calculatePriority(order, today) };
  }

  function findOrThrow(id: number): Order {
    const order = repository.findById(id);
    if (order === undefined) {
      throw new NotFoundError('Order', id);
    }
    return order;
  }

  return {
    list({ sort = 'due', ...options }) {
      const filter = options.status === undefined ? {} : { status: options.status };
      const today = todayUtc(clock);
      const total = repository.count(filter);
      if (sort === 'due') {
        return {
          orders: repository.findAll(options).map((order) => withPriority(order, today)),
          total,
        };
      }
      // The score depends on today's date, so it can't be sorted in SQL as is. Load
      // every matching order, score, sort, then page. Fine for thousands of orders;
      // for far more, see docs/api.md ("Sorting by priority: limits").
      const sorted = repository
        .findAllMatching(filter)
        .map((order) => withPriority(order, today))
        .sort(byPriority);
      return { orders: sorted.slice(options.offset, options.offset + options.limit), total };
    },

    getById(id) {
      return withPriority(findOrThrow(id));
    },

    create(input) {
      const now = clock().toISOString();
      return withPriority(
        repository.create({
          ...input,
          status: 'Pending',
          createdAt: now,
          updatedAt: now,
        }),
      );
    },

    changeStatus(id, status) {
      const order = findOrThrow(id);
      if (!canTransition(order.status, status)) {
        throw new InvalidTransitionError(order.status, status);
      }
      const updated = repository.updateStatus(id, status, clock().toISOString());
      if (updated === undefined) {
        throw new NotFoundError('Order', id);
      }
      return withPriority(updated);
    },
  };
}
