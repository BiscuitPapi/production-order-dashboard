import type { OrderStatus } from './order.js';

/** Allowed status changes. Completed is final. See CLAUDE.md, Project decisions. */
export const ALLOWED_TRANSITIONS: Readonly<Record<OrderStatus, readonly OrderStatus[]>> = {
  Pending: ['In Progress'],
  'In Progress': ['Pending', 'Completed'],
  Completed: [],
};

export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  return ALLOWED_TRANSITIONS[from].includes(to);
}
