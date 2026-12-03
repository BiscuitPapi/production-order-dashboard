import { z } from 'zod';
import { todayUtc } from '../domain/dates.js';
import { ORDER_SORTS, ORDER_STATUSES } from '../domain/order.js';
import type { Clock } from '../services/order.service.js';

export const MAX_PRODUCT_NAME_LENGTH = 100;
export const DEFAULT_LIMIT = 20;
export const MAX_LIMIT = 100;

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** True if a YYYY-MM-DD string names a real calendar day (rejects 2026-02-30). */
function isCalendarDate(value: string): boolean {
  const year = Number(value.slice(0, 4));
  const month = Number(value.slice(5, 7));
  const day = Number(value.slice(8, 10));
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.toISOString().slice(0, 10) === value;
}

const statusSchema = z.enum(ORDER_STATUSES, {
  error: `status must be one of: ${ORDER_STATUSES.join(', ')}`,
});

/** A whole number written only with digits, so '', '1e1', '-1' and '2.5' are rejected. */
function wholeNumberParam(name: string) {
  return z
    .string({ error: `${name} must be a whole number` })
    .regex(/^\d+$/, { error: `${name} must be a whole number`, abort: true })
    .transform(Number);
}

/** Body of POST /api/orders. Built per app because "today" comes from the injected clock. */
export function createOrderBodySchema(now: Clock) {
  return z.strictObject({
    productName: z
      .string({ error: 'productName must be a string' })
      .trim()
      .min(1, { error: 'productName must not be empty' })
      .max(MAX_PRODUCT_NAME_LENGTH, {
        error: `productName must be at most ${MAX_PRODUCT_NAME_LENGTH} characters`,
      }),
    quantity: z
      .number({ error: 'quantity must be a number' })
      .int({ error: 'quantity must be a whole number' })
      .positive({ error: 'quantity must be greater than 0' }),
    dueDate: z
      .string({ error: 'dueDate must be a string' })
      .regex(DATE_PATTERN, { error: 'dueDate must use the format YYYY-MM-DD', abort: true })
      .refine(isCalendarDate, { error: 'dueDate must be a real calendar date', abort: true })
      .refine((value) => value >= todayUtc(now), {
        error: 'dueDate must not be before today (UTC)',
      }),
  });
}

/** Body of PATCH /api/orders/:id. Status only. */
export const updateStatusBodySchema = z.strictObject({
  status: statusSchema,
});

/** Route params with an order id. */
export const idParamsSchema = z.object({
  id: z
    .string()
    .regex(/^[1-9]\d*$/, { error: 'id must be a positive integer', abort: true })
    .transform(Number)
    .pipe(z.number().int({ error: 'id must be a positive integer' })),
});

/** Query of GET /api/orders. Unknown params are ignored. */
export const listQuerySchema = z.object({
  limit: wholeNumberParam('limit')
    .pipe(
      z
        .number()
        .int()
        .min(1, { error: 'limit must be at least 1' })
        .max(MAX_LIMIT, { error: `limit must be at most ${MAX_LIMIT}` }),
    )
    .default(DEFAULT_LIMIT),
  offset: wholeNumberParam('offset')
    .pipe(z.number().int({ error: 'offset is too large' }).min(0))
    .default(0),
  status: statusSchema.optional(),
  sort: z
    .enum(ORDER_SORTS, { error: `sort must be one of: ${ORDER_SORTS.join(', ')}` })
    .default('due'),
});

export type CreateOrderBody = z.infer<ReturnType<typeof createOrderBodySchema>>;
export type UpdateStatusBody = z.infer<typeof updateStatusBodySchema>;
export type ListQuery = z.infer<typeof listQuerySchema>;
