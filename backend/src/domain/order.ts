export const ORDER_STATUSES = ['Pending', 'In Progress', 'Completed'] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

export interface Order {
  /** Also serves as the order number. */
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
}

/** Fields a caller provides when creating an order. */
export interface NewOrderInput {
  productName: string;
  quantity: number;
  dueDate: string;
}

/** List orders: `due` (due date, then id) or `priority` (see services/priority.ts). */
export const ORDER_SORTS = ['due', 'priority'] as const;

export type OrderSort = (typeof ORDER_SORTS)[number];

export const PRIORITY_LEVELS = ['High', 'Medium', 'Low'] as const;

export type PriorityLevel = (typeof PRIORITY_LEVELS)[number];

/** Rule-based priority (see services/priority.ts). Not stored; computed on read. */
export interface Priority {
  /** 0 to 100. */
  score: number;
  level: PriorityLevel;
}

/** An order as the API returns it. Completed orders have no priority. */
export interface PrioritizedOrder extends Order {
  priority: Priority | null;
}
