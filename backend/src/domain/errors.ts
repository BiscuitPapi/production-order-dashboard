import type { OrderStatus } from './order.js';

/** Base class for expected business errors. The HTTP layer maps these to status codes. */
export abstract class DomainError extends Error {
  protected constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}

export class NotFoundError extends DomainError {
  constructor(
    readonly resource: string,
    readonly id: number,
  ) {
    super(`${resource} ${id} not found`);
  }
}

export class InvalidTransitionError extends DomainError {
  constructor(
    readonly from: OrderStatus,
    readonly to: OrderStatus,
  ) {
    super(`Cannot change status from ${from} to ${to}`);
  }
}

/** Missing or rejected credentials or token. The HTTP layer maps this to 401. */
export class AuthenticationError extends DomainError {
  constructor(message: string) {
    super(message);
  }
}
