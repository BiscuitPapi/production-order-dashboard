import type { OrderStatus } from '../src/domain/order.js';
import {
  HIGH_MIN,
  MEDIUM_MIN,
  calculatePriority,
  daysBetween,
  priorityLevel,
} from '../src/services/priority.js';

const TODAY = '2026-12-04';

/** Due date `days` from TODAY. */
function dueIn(days: number): string {
  const date = new Date(Date.UTC(2026, 11, 4 + days));
  return date.toISOString().slice(0, 10);
}

function score(days: number, quantity: number, status: OrderStatus = 'Pending') {
  return calculatePriority({ status, quantity, dueDate: dueIn(days) }, TODAY);
}

describe('daysBetween', () => {
  it('counts calendar days from the date parts', () => {
    expect(daysBetween('2026-12-04', '2026-12-04')).toBe(0);
    expect(daysBetween('2026-12-04', '2026-12-19')).toBe(15);
    expect(daysBetween('2026-12-04', '2026-11-30')).toBe(-4);
    expect(daysBetween('2026-12-30', '2027-01-02')).toBe(3);
    // Across the March DST change in Europe and the US.
    expect(daysBetween('2027-03-27', '2027-03-29')).toBe(2);
    expect(daysBetween('2028-02-28', '2028-03-01')).toBe(2);
  });
});

describe('calculatePriority: urgency', () => {
  // Quantity 0 is not a valid order, but it isolates the urgency part.
  it('overdue: full urgency', () => {
    expect(score(-5, 0)).toEqual({ score: 70, level: 'High' });
  });

  it('due today: full urgency', () => {
    expect(score(0, 0)).toEqual({ score: 70, level: 'High' });
  });

  it('due in 15 days: half urgency', () => {
    expect(score(15, 0)).toEqual({ score: 35, level: 'Low' });
  });

  it('due in 30 days: no urgency', () => {
    expect(score(30, 0)).toEqual({ score: 0, level: 'Low' });
  });

  it('due in 31 days: no urgency, never negative', () => {
    expect(score(31, 0)).toEqual({ score: 0, level: 'Low' });
    expect(score(365, 0)).toEqual({ score: 0, level: 'Low' });
  });
});

describe('calculatePriority: quantity', () => {
  it('quantity 500 gives the full quantity part', () => {
    expect(score(30, 500)).toEqual({ score: 30, level: 'Low' });
  });

  it('quantity 5000 is capped like 500', () => {
    expect(score(30, 5000)).toEqual({ score: 30, level: 'Low' });
  });

  it('a large order far in the future cannot outrank an urgent one', () => {
    expect(score(30, 1_000_000)?.score).toBe(30);
    expect(score(0, 1)).toEqual({ score: 70, level: 'High' });
  });

  it('any overdue or due-today order is High, even quantity 1', () => {
    expect(score(-1, 1)).toEqual({ score: 70, level: 'High' });
    expect(score(0, 1)).toEqual({ score: 70, level: 'High' });
  });
});

describe('priority levels', () => {
  it('splits at 40 and 70', () => {
    expect(MEDIUM_MIN).toBe(40);
    expect(HIGH_MIN).toBe(70);
    expect(priorityLevel(0)).toBe('Low');
    expect(priorityLevel(39)).toBe('Low');
    expect(priorityLevel(40)).toBe('Medium');
    expect(priorityLevel(69)).toBe('Medium');
    expect(priorityLevel(70)).toBe('High');
    expect(priorityLevel(100)).toBe('High');
  });

  it('crosses 39/40 from real inputs', () => {
    // 70 * 5/30 + 30 * 460/500 = 39.27 ; with 475: 40.17
    expect(score(25, 460)).toEqual({ score: 39, level: 'Low' });
    expect(score(25, 475)).toEqual({ score: 40, level: 'Medium' });
  });

  it('crosses 69/70 from real inputs', () => {
    // 70 * 29/30 + 30 * 25/500 = 69.17 ; with 40: 70.07
    expect(score(1, 25)).toEqual({ score: 69, level: 'Medium' });
    expect(score(1, 40)).toEqual({ score: 70, level: 'High' });
  });
});

describe('calculatePriority: rounding', () => {
  it('rounds an exact .5 up despite float noise', () => {
    // Exactly 77.5, but plain floating point gives 77.49999999999999.
    expect(score(-3, 125)).toEqual({ score: 78, level: 'High' });
  });
});

describe('calculatePriority: status', () => {
  it('Completed orders have no priority', () => {
    expect(score(-10, 250, 'Completed')).toBeNull();
  });

  it('Pending and In Progress are scored the same way', () => {
    expect(score(10, 40, 'In Progress')).toEqual(score(10, 40, 'Pending'));
  });
});

describe('the seed orders on a fixed date', () => {
  // Same data as src/db/seed.ts: status, quantity, due in days.
  const seed: [OrderStatus, number, number, number | null][] = [
    ['Completed', 250, -10, null],
    ['In Progress', 120, -7, 77],
    ['Pending', 80, -2, 75],
    ['In Progress', 40, 10, 49],
    ['Pending', 60, 30, 4],
    ['Pending', 1000, 60, 30],
  ];

  it.each(seed)('%s, quantity %i, due in %i days scores %p', (status, quantity, days, expected) => {
    expect(score(days, quantity, status)?.score ?? null).toBe(expected);
  });
});
