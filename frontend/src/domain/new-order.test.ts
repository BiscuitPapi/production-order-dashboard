import { describe, expect, it } from 'vitest';
import { validateNewOrder, type NewOrderValues } from './new-order';

const TODAY = '2026-12-04';
const valid: NewOrderValues = { productName: 'Gear housing', quantity: 12, dueDate: '2026-12-31' };

function errorsFor(values: Partial<NewOrderValues>) {
  const result = validateNewOrder({ ...valid, ...values }, TODAY);
  return result.ok ? {} : result.errors;
}

describe('validateNewOrder', () => {
  it('accepts valid values, trims the name and converts the quantity', () => {
    expect(validateNewOrder({ ...valid, productName: '  Gear housing  ', quantity: '12' }, TODAY)).toEqual({
      ok: true,
      input: { productName: 'Gear housing', quantity: 12, dueDate: '2026-12-31' },
    });
  });

  it('accepts today and a 100-character name', () => {
    expect(validateNewOrder({ ...valid, productName: 'x'.repeat(100), dueDate: TODAY }, TODAY).ok).toBe(true);
  });

  it.each<[string, Partial<NewOrderValues>, string, string]>([
    ['empty name', { productName: '' }, 'productName', 'Enter a product name.'],
    ['whitespace name', { productName: '   ' }, 'productName', 'Enter a product name.'],
    ['name over 100', { productName: 'x'.repeat(101) }, 'productName', 'Product name must be 100 characters or fewer.'],
    ['empty quantity', { quantity: '' }, 'quantity', 'Enter a quantity.'],
    ['quantity 0', { quantity: 0 }, 'quantity', 'Quantity must be a whole number greater than 0.'],
    ['negative quantity', { quantity: -3 }, 'quantity', 'Quantity must be a whole number greater than 0.'],
    ['decimal quantity', { quantity: 1.5 }, 'quantity', 'Quantity must be a whole number greater than 0.'],
    ['missing date', { dueDate: '' }, 'dueDate', 'Enter a due date.'],
    ['impossible date', { dueDate: '2026-02-30' }, 'dueDate', 'Enter a real date.'],
    ['past date', { dueDate: '2026-12-03' }, 'dueDate', 'Due date cannot be in the past.'],
  ])('rejects %s', (_case, values, field, message) => {
    expect(errorsFor(values)).toEqual({ [field]: message });
  });

  it('reports every invalid field at once', () => {
    expect(Object.keys(errorsFor({ productName: '', quantity: '', dueDate: '' }))).toEqual([
      'productName',
      'quantity',
      'dueDate',
    ]);
  });
});
