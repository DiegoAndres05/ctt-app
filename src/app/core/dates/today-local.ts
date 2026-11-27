/**
 * Today's calendar date in the browser's local time zone, as `YYYY-MM-DD`.
 *
 * Do not use `new Date().toISOString().slice(0, 10)` for "today": that is the UTC date,
 * which in Colombia (UTC-5) is already tomorrow from 19:00 local time.
 */
export function todayLocal(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
