import { afterEach, describe, expect, it, vi } from 'vitest';
import { formatDueDate } from './date';

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('formatDueDate', () => {
  it.each([
    ['2026-12-31', '31 Dec 2026'],
    ['2026-01-01', '1 Jan 2026'],
    ['2026-06-09', '9 Jun 2026'],
    ['2026-10-15', '15 Oct 2026'],
    ['2028-02-29', '29 Feb 2028'],
    ['2026-03-01', '1 Mar 2026'],
  ])('formats %s as %s', (input, expected) => {
    expect(formatDueDate(input)).toBe(expected);
  });

  it.each(['', '2026-13-01', '2026-00-10', '31/12/2026', '2026-12-31T00:00:00Z'])(
    'returns %j unchanged when it is not a YYYY-MM-DD date',
    (input) => {
      expect(formatDueDate(input)).toBe(input);
    },
  );

  it.each(['America/Los_Angeles', 'Pacific/Kiritimati', 'UTC'])(
    'does not drift a day in timezone %s',
    (timeZone) => {
      vi.stubEnv('TZ', timeZone);

      expect(formatDueDate('2026-01-01')).toBe('1 Jan 2026');
      expect(formatDueDate('2026-12-31')).toBe('31 Dec 2026');
    },
  );

  it('would catch drift: the stubbed timezone really applies', () => {
    vi.stubEnv('TZ', 'America/Los_Angeles');

    // The naive approach this formatter avoids shows the previous day here.
    expect(new Date('2026-01-01').getDate()).toBe(31);
  });
});
