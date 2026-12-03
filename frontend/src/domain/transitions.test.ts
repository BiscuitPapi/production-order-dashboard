import { describe, expect, it } from 'vitest';
import { ORDER_STATUSES, type OrderStatus } from '../types/order';
import { allowedTransitions, canTransition } from './transitions';

describe('status transitions', () => {
  it.each<[OrderStatus, OrderStatus[]]>([
    ['Pending', ['In Progress']],
    ['In Progress', ['Completed', 'Pending']],
    ['Completed', []],
  ])('%s can move to %j', (from, targets) => {
    expect(allowedTransitions(from)).toEqual(targets);
  });

  it('matches the backend rules for every pair, including the same status', () => {
    const allowed = new Set(['Pending>In Progress', 'In Progress>Pending', 'In Progress>Completed']);
    for (const from of ORDER_STATUSES) {
      for (const to of ORDER_STATUSES) {
        expect(canTransition(from, to), `${from} -> ${to}`).toBe(allowed.has(`${from}>${to}`));
      }
    }
  });
});
