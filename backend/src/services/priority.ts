import type { Order, Priority, PriorityLevel } from '../domain/order.js';

/*
 * Priority score: a rule-based heuristic, not machine learning.
 * The formula and the reasons for the weights are in CLAUDE.md, "Priority formula".
 * Change these constants only with the project owner's approval.
 */

/** Share of the score that comes from how soon the order is due. */
export const URGENCY_WEIGHT = 0.7;
/** Share of the score that comes from the order's size. */
export const QUANTITY_WEIGHT = 0.3;
/** Urgency falls from 1 (due today or overdue) to 0 over this many days. */
export const URGENCY_WINDOW_DAYS = 30;
/** Quantities at or above this count as the largest size. */
export const QUANTITY_CAP = 500;
/** Lowest score for each level. Below MEDIUM_MIN is Low. */
export const HIGH_MIN = 70;
export const MEDIUM_MIN = 40;

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/** Days from `from` to `to` (both YYYY-MM-DD), using only the date parts in UTC. */
export function daysBetween(from: string, to: string): number {
  return (toUtcMs(to) - toUtcMs(from)) / MS_PER_DAY;
}

function toUtcMs(date: string): number {
  const year = Number(date.slice(0, 4));
  const month = Number(date.slice(5, 7));
  const day = Number(date.slice(8, 10));
  return Date.UTC(year, month - 1, day);
}

export function priorityLevel(score: number): PriorityLevel {
  if (score >= HIGH_MIN) return 'High';
  if (score >= MEDIUM_MIN) return 'Medium';
  return 'Low';
}

/**
 * Priority of an order on `today` (YYYY-MM-DD, the clock's UTC date).
 * Completed orders have none.
 */
export function calculatePriority(
  order: Pick<Order, 'status' | 'quantity' | 'dueDate'>,
  today: string,
): Priority | null {
  if (order.status === 'Completed') {
    return null;
  }
  const daysUntilDue = daysBetween(today, order.dueDate);
  const urgency = daysUntilDue <= 0 ? 1 : Math.max(0, 1 - daysUntilDue / URGENCY_WINDOW_DAYS);
  const quantityFactor = Math.min(order.quantity / QUANTITY_CAP, 1);
  const raw = 100 * (URGENCY_WEIGHT * urgency + QUANTITY_WEIGHT * quantityFactor);
  // Round to 6 decimals first so float noise (1.4999999… for 1.5) can't flip the rounding.
  const score = Math.round(Number(raw.toFixed(6)));
  return { score, level: priorityLevel(score) };
}
