import type { NewOrderInput } from '../api/orders';
import { isCalendarDate } from '../utils/date';

/** Mirrors the backend's productName limit (backend/src/validation/order.schemas.ts). */
export const MAX_PRODUCT_NAME_LENGTH = 100;

export const NEW_ORDER_FIELDS = ['productName', 'quantity', 'dueDate'] as const;
export type NewOrderField = (typeof NEW_ORDER_FIELDS)[number];

export type FieldErrors = Partial<Record<NewOrderField, string>>;

/** Raw form values. A number input's v-model gives a number, or a string when empty. */
export interface NewOrderValues {
  productName: string;
  quantity: string | number;
  dueDate: string;
}

export type ValidationResult =
  | { ok: true; input: NewOrderInput }
  | { ok: false; errors: FieldErrors };

export function isNewOrderField(path: string): path is NewOrderField {
  return (NEW_ORDER_FIELDS as readonly string[]).includes(path);
}

/**
 * Client-side checks that mirror the server's rules, so most mistakes are caught
 * before a request. The server still validates (and uses UTC for "today").
 *
 * @param today YYYY-MM-DD in the user's local timezone (see localToday).
 */
export function validateNewOrder(values: NewOrderValues, today: string): ValidationResult {
  const errors: FieldErrors = {};

  const productName = values.productName.trim();
  if (productName === '') {
    errors.productName = 'Enter a product name.';
  } else if (productName.length > MAX_PRODUCT_NAME_LENGTH) {
    errors.productName = `Product name must be ${MAX_PRODUCT_NAME_LENGTH} characters or fewer.`;
  }

  const quantityText = String(values.quantity).trim();
  if (quantityText === '') {
    errors.quantity = 'Enter a quantity.';
  } else if (!/^\d+$/.test(quantityText) || Number(quantityText) < 1) {
    errors.quantity = 'Quantity must be a whole number greater than 0.';
  }

  const dueDate = values.dueDate.trim();
  if (dueDate === '') {
    errors.dueDate = 'Enter a due date.';
  } else if (!isCalendarDate(dueDate)) {
    errors.dueDate = 'Enter a real date.';
  } else if (dueDate < today) {
    errors.dueDate = 'Due date cannot be in the past.';
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }
  return { ok: true, input: { productName, quantity: Number(quantityText), dueDate } };
}
