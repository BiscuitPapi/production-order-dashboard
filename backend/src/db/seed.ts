import type { OrderStatus } from '../domain/order.js';
import { createOrderRepository } from '../repositories/order.repository.js';
import type { Db } from './database.js';

interface SeedOrder {
  productName: string;
  quantity: number;
  status: OrderStatus;
  /** Due date relative to today, in days. Negative means past due. */
  dueInDays: number;
}

const SEED_ORDERS: readonly SeedOrder[] = [
  { productName: 'Stainless steel valve body', quantity: 250, status: 'Completed', dueInDays: -10 },
  { productName: 'Hydraulic pump housing', quantity: 120, status: 'In Progress', dueInDays: -7 },
  { productName: 'Aluminium gearbox cover', quantity: 80, status: 'Pending', dueInDays: -2 },
  { productName: 'Conveyor drive shaft', quantity: 40, status: 'In Progress', dueInDays: 10 },
  { productName: 'Control panel enclosure', quantity: 60, status: 'Pending', dueInDays: 30 },
  { productName: 'Brass pipe fitting', quantity: 1000, status: 'Pending', dueInDays: 60 },
];

function addDays(date: Date, days: number): string {
  const result = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  result.setUTCDate(result.getUTCDate() + days);
  return result.toISOString().slice(0, 10);
}

export interface SeedResult {
  inserted: number;
  existing: number;
}

/** Inserts sample orders only when the table is empty. Safe to run repeatedly. */
export function seedIfEmpty(db: Db, today: Date = new Date()): SeedResult {
  const repository = createOrderRepository(db);
  const existing = repository.count();
  if (existing > 0) {
    return { inserted: 0, existing };
  }

  const now = today.toISOString();
  for (const order of SEED_ORDERS) {
    repository.create({
      productName: order.productName,
      quantity: order.quantity,
      status: order.status,
      dueDate: addDays(today, order.dueInDays),
      createdAt: now,
      updatedAt: now,
    });
  }
  return { inserted: SEED_ORDERS.length, existing: 0 };
}
