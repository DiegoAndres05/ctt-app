import { Pipe, type PipeTransform } from '@angular/core';

/**
 * Canonical date formats for the whole panel and the public pages (Spanish, day first,
 * 24-hour clock), so a date never reads as `11/12/26`:
 *
 * - `date`     → `10 dic 2026`
 * - `datetime` → `23 nov 2026, 17:33`
 *
 * Calendar dates stored as `YYYY-MM-DD` (travel dates, service dates) are read as local
 * calendar days, never as UTC midnight, so they do not move back a day in Colombia (UTC-5).
 * Timestamps are shown in the browser's local time zone.
 */
export type DateFormat = 'date' | 'datetime';

const MONTHS_SHORT = [
  'ene',
  'feb',
  'mar',
  'abr',
  'may',
  'jun',
  'jul',
  'ago',
  'sep',
  'oct',
  'nov',
  'dic',
] as const;

const CALENDAR_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

const NBSP = '\u00a0';

/** Parses a date value; `YYYY-MM-DD` becomes local midnight of that calendar day. */
export function parseDateValue(value: unknown): Date | null {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }
  if (typeof value === 'number') {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
  }
  if (typeof value !== 'string' || value.trim() === '') {
    return null;
  }
  const trimmed = value.trim();
  const calendar = CALENDAR_DATE.exec(trimmed);
  if (calendar) {
    const [, year, month, day] = calendar;
    return new Date(Number(year), Number(month) - 1, Number(day));
  }
  const date = new Date(trimmed);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** Formats a date or timestamp in one of the canonical formats; empty values render `—`. */
export function formatDate(value: unknown, format: DateFormat = 'date'): string {
  const date = parseDateValue(value);
  if (!date) {
    return '—';
  }
  // Non-breaking spaces keep «10 dic 2026» on one line in narrow table cells; a range or a
  // date-time can still wrap at « – » or after the comma.
  const day = [date.getDate(), MONTHS_SHORT[date.getMonth()], date.getFullYear()].join(NBSP);
  if (format === 'date') {
    return day;
  }
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${day}, ${hours}:${minutes}`;
}

/**
 * A calendar day stored as `YYYY-MM-DD` (service and travel dates) → `10 dic 2026`. Only the
 * date part is read, so the day never shifts with the browser's time zone.
 */
export function formatCalendarDay(value: string | null | undefined): string {
  if (!value) {
    return '—';
  }
  const day = value.trim().slice(0, 10);
  return CALENDAR_DATE.test(day) ? formatDate(day) : value;
}

/** `10 dic 2026 – 14 dic 2026`, or the single date when there is no end (or it is the same). */
export function formatDateRange(start: unknown, end?: unknown): string {
  const first = formatDate(start);
  if (end == null || end === '') {
    return first;
  }
  const last = formatDate(end);
  return last === first ? first : `${first} – ${last}`;
}

/** `{{ row.created_at | appDate: 'datetime' }}` · `{{ row.travel_start_date | appDate }}` */
@Pipe({ name: 'appDate' })
export class AppDatePipe implements PipeTransform {
  transform(value: unknown, format: DateFormat = 'date'): string {
    return formatDate(value, format);
  }
}
