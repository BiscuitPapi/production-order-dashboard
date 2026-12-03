import { afterEach, describe, expect, it, vi } from 'vitest';
import { formatDueDate, isCalendarDate, localToday } from './date';

afterEach(() => {
  vi.useRealTimers();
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

describe('localToday', () => {
  /** Freezes the clock at an instant and sets the timezone it is read in. */
  function at(instant: string, timeZone: string): void {
    vi.stubEnv('TZ', timeZone);
    vi.useFakeTimers();
    vi.setSystemTime(new Date(instant));
  }

  it('uses the local date when local time is already past midnight but UTC is not', () => {
    at('2026-12-03T16:30:00Z', 'Asia/Kuala_Lumpur'); // 4 Dec 00:30 local (UTC+8)

    expect(localToday()).toBe('2026-12-04');
  });

  it('uses the local date when UTC is already past midnight but local time is not', () => {
    at('2026-12-04T07:30:00Z', 'America/Los_Angeles'); // 3 Dec 23:30 local (UTC-8)

    expect(localToday()).toBe('2026-12-03');
  });

  it.each([
    ['2026-12-03T15:59:59Z', '2026-12-03'], // 23:59:59 local
    ['2026-12-03T16:00:00Z', '2026-12-04'], // 00:00:00 local
    ['2026-12-03T16:00:01Z', '2026-12-04'], // 00:00:01 local
  ])('around local midnight in UTC+8, %s is %s', (instant, expected) => {
    at(instant, 'Asia/Kuala_Lumpur');

    expect(localToday()).toBe(expected);
  });

  it.each([
    ['2026-12-31T12:00:00Z', '2026-12-31'],
    ['2027-01-01T00:30:00Z', '2027-01-01'],
    ['2026-03-05T12:00:00Z', '2026-03-05'],
  ])('handles year rollover and zero padding in UTC: %s is %s', (instant, expected) => {
    at(instant, 'UTC');

    expect(localToday()).toBe(expected);
  });

  it('accepts an explicit date', () => {
    vi.stubEnv('TZ', 'UTC');

    expect(localToday(new Date('2026-07-09T08:00:00Z'))).toBe('2026-07-09');
  });
});

describe('isCalendarDate', () => {
  it.each(['2026-12-31', '2026-01-01', '2028-02-29', '2026-04-30'])('%s is a real date', (value) => {
    expect(isCalendarDate(value)).toBe(true);
  });

  it.each(['2026-02-30', '2026-02-29', '2026-04-31', '2026-13-01', '2026-00-10', '2026-01-00', '', '2026-1-1', '31/12/2026'])(
    '%j is not a real date',
    (value) => {
      expect(isCalendarDate(value)).toBe(false);
    },
  );
});
