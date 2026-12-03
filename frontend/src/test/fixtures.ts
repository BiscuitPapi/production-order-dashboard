import type { Order, OrderPage } from '../types/order';

export function makeOrder(overrides: Partial<Order> = {}): Order {
  return {
    id: 1,
    productName: 'Steel bracket',
    quantity: 50,
    status: 'Pending',
    dueDate: '2026-12-31',
    createdAt: '2026-12-01T09:00:00.000Z',
    updatedAt: '2026-12-01T09:00:00.000Z',
    priority: { score: 30, level: 'Low' },
    ...overrides,
  };
}

/** `count` orders with ids starting at `firstId`. */
export function makeOrders(count: number, firstId = 1): Order[] {
  return Array.from({ length: count }, (_, i) =>
    makeOrder({ id: firstId + i, productName: `Part ${firstId + i}` }),
  );
}

export function makePage(data: Order[], total: number, offset = 0, limit = 20): OrderPage {
  return { data, meta: { total, limit, offset } };
}

export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

/**
 * Stores a signed-in session with a fake token, as the auth store would after a
 * sign-in. Call it before the store is first used (before mounting).
 */
export function storeTestSession(username = 'test-user'): void {
  sessionStorage.setItem(
    'pod.auth',
    JSON.stringify({ token: 'test-token', username, expiresAt: '2999-01-01T00:00:00.000Z' }),
  );
}
