import { todayUtc } from '../domain/dates.js';
import { InvalidTransitionError, NotFoundError } from '../domain/errors.js';
import type { NewOrderInput, Order, OrderStatus, PrioritizedOrder } from '../domain/order.js';
import { canTransition } from '../domain/order-status.js';
import type { ListOptions, OrderRepository } from '../repositories/order.repository.js';
import { calculatePriority } from './priority.js';

export type Clock = () => Date;

export interface OrderPage {
  orders: PrioritizedOrder[];
  total: number;
}

/** Every order the service returns carries its priority, computed on read. */
export interface OrderService {
  list(options: ListOptions): OrderPage;
  getById(id: number): PrioritizedOrder;
  create(input: NewOrderInput): PrioritizedOrder;
  changeStatus(id: number, status: OrderStatus): PrioritizedOrder;
}

export interface OrderServiceDeps {
  repository: OrderRepository;
  clock?: Clock;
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
    list(options) {
      const filter = options.status === undefined ? {} : { status: options.status };
      const today = todayUtc(clock);
      return {
        orders: repository.findAll(options).map((order) => withPriority(order, today)),
        total: repository.count(filter),
      };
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
