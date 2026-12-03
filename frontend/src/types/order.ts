/**
 * Order types as returned by the API (see docs/api.md).
 *
 * These mirror backend/src/domain/order.ts by hand. A shared types package would
 * keep them in sync automatically; that is a possible later improvement.
 */

export const ORDER_STATUSES = ['Pending', 'In Progress', 'Completed'] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const PRIORITY_LEVELS = ['High', 'Medium', 'Low'] as const;

export type PriorityLevel = (typeof PRIORITY_LEVELS)[number];

/** Rule-based priority computed by the server on every read (docs/api.md, Priority). */
export interface Priority {
  /** 0 to 100. */
  score: number;
  level: PriorityLevel;
}

/** How GET /api/orders sorts: by due date (the default) or by priority. */
export const ORDER_SORTS = ['due', 'priority'] as const;

export type OrderSort = (typeof ORDER_SORTS)[number];

export interface Order {
  /** Also the order number. */
  id: number;
  productName: string;
  quantity: number;
  status: OrderStatus;
  /** Calendar date, YYYY-MM-DD. */
  dueDate: string;
  /** ISO 8601 UTC timestamp. */
  createdAt: string;
  /** ISO 8601 UTC timestamp. */
  updatedAt: string;
  /** Null for Completed orders. */
  priority: Priority | null;
}

export interface ListMeta {
  /** Orders matching the filter, across all pages. */
  total: number;
  limit: number;
  offset: number;
}

export interface OrderPage {
  data: Order[];
  meta: ListMeta;
}
