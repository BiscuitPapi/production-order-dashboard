const MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
] as const;

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Formats a YYYY-MM-DD calendar date as "31 Dec 2026".
 *
 * Works from the string parts only. `new Date('2026-01-01')` is read as UTC
 * midnight and shows as 31 Dec 2025 in timezones west of UTC, so it is avoided.
 * Input that is not YYYY-MM-DD is returned unchanged.
 */
export function formatDueDate(value: string): string {
  const match = DATE_PATTERN.exec(value);
  if (match === null) {
    return value;
  }
  const [, year, month, day] = match;
  const monthName = MONTHS[Number(month) - 1];
  if (monthName === undefined || day === undefined) {
    return value;
  }
  return `${Number(day)} ${monthName} ${year}`;
}

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

/**
 * Today's date (YYYY-MM-DD) in the user's local timezone. Uses the local
 * getFullYear/getMonth/getDate; toISOString would give the UTC date, which is a
 * day off near midnight in most timezones.
 */
export function localToday(now: Date = new Date()): string {
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
}

/** True if a string is YYYY-MM-DD and names a real calendar day (2026-02-30 is not). */
export function isCalendarDate(value: string): boolean {
  const match = DATE_PATTERN.exec(value);
  if (match === null) {
    return false;
  }
  const [, year, month, day] = match.map(Number);
  if (year === undefined || month === undefined || day === undefined) {
    return false;
  }
  if (month < 1 || month > 12 || day < 1) {
    return false;
  }
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return day <= daysInMonth;
}
