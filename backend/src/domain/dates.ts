/** Today's date (YYYY-MM-DD) in UTC, by the given clock. */
export function todayUtc(now: () => Date): string {
  return now().toISOString().slice(0, 10);
}
