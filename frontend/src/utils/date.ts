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
