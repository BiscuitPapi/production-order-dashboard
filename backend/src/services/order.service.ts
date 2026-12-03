import { InvalidTransitionError, NotFoundError } from '../domain/errors.js';
import type { NewOrderInput, Order, OrderStatus } from '../domain/order.js';
import { canTransition } from '../domain/order-status.js';
import type { ListOptions, OrderRepository } from '../repositories/order.repository.js';

export type Clock = () => Date;

export interface OrderPage {
  orders: Order[];
  total: number;
}

export interface OrderService {
  list(options: ListOptions): OrderPage;
  getById(id: number): Order;
  create(input: NewOrderInput): Order;
  changeStatus(id: number, status: OrderStatus): Order;
}

export interface OrderServiceDeps {
  repository: OrderRepository;
  clock?: Clock;
}

export function createOrderService({
  repository,
  clock = () => new Date(),
}: OrderServiceDeps): OrderService {
  function getById(id: number): Order {
    const order = repository.findById(id);
    if (order === undefined) {
      throw new NotFoundError('Order', id);
    }
    return order;
  }

  return {
    list(options) {
      const filter = options.status === undefined ? {} : { status: options.status };
      return {
        orders: repository.findAll(options),
        total: repository.count(filter),
      };
    },

    getById,

    create(input) {
      const now = clock().toISOString();
      return repository.create({
        ...input,
        status: 'Pending',
        createdAt: now,
        updatedAt: now,
      });
    },

    changeStatus(id, status) {
      const order = getById(id);
      if (!canTransition(order.status, status)) {
        throw new InvalidTransitionError(order.status, status);
      }
      const updated = repository.updateStatus(id, status, clock().toISOString());
      if (updated === undefined) {
        throw new NotFoundError('Order', id);
      }
      return updated;
    },
  };
}
