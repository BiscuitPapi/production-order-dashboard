import type { OrderStatus } from '../types/order';

/**
 * Status changes the UI offers. Mirrors the backend rules (CLAUDE.md, "Order status
 * transitions", and backend/src/domain/order-status.ts). The server stays the source
 * of truth: anything it rejects comes back as a 409.
 *
 * Each list is in button order: the forward move first.
 */
export const ALLOWED_TRANSITIONS: Readonly<Record<OrderStatus, readonly OrderStatus[]>> = {
  Pending: ['In Progress'],
  'In Progress': ['Completed', 'Pending'],
  Completed: [],
};

export function allowedTransitions(from: OrderStatus): readonly OrderStatus[] {
  return ALLOWED_TRANSITIONS[from];
}

export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  return ALLOWED_TRANSITIONS[from].includes(to);
}
