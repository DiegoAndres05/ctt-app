import {
  AppDatePipe,
  formatCalendarDay,
  formatDate,
  formatDateRange,
  parseDateValue,
  type DateFormat,
} from './dates';

/** Dates use non-breaking spaces inside «10 dic 2026»; compare on plain spaces. */
const plain = (text: string) => text.replace(/\u00a0/g, ' ');
const fmt = (value: unknown, format?: DateFormat) => plain(formatDate(value, format));

describe('date formats', () => {
  it('formats a calendar date as «10 dic 2026»', () => {
    expect(fmt('2026-12-10')).toBe('10 dic 2026');
    expect(fmt('2026-01-05')).toBe('5 ene 2026');
  });

  it('keeps the day, month and year of a date on one line', () => {
    expect(formatDate('2026-12-10')).toBe('10\u00a0dic\u00a02026');
  });

  it('never moves a YYYY-MM-DD date to the previous day', () => {
    // `new Date('2026-12-01')` is UTC midnight: 30 Nov at 19:00 in Colombia (UTC-5).
    const parsed = parseDateValue('2026-12-01');
    expect(parsed?.getFullYear()).toBe(2026);
    expect(parsed?.getMonth()).toBe(11);
    expect(parsed?.getDate()).toBe(1);
    expect(parsed?.getHours()).toBe(0);
    expect(fmt('2026-12-01')).toBe('1 dic 2026');
    expect(fmt('2027-01-01')).toBe('1 ene 2027');
  });

  it('formats a timestamp with a 24-hour local time', () => {
    expect(fmt(new Date(2026, 10, 23, 17, 33), 'datetime')).toBe('23 nov 2026, 17:33');
    expect(fmt(new Date(2026, 10, 23, 9, 5), 'datetime')).toBe('23 nov 2026, 09:05');
  });

  it('reads ISO timestamps in the local time zone', () => {
    const iso = new Date(2026, 10, 23, 23, 30).toISOString();
    expect(fmt(iso, 'datetime')).toBe('23 nov 2026, 23:30');
    expect(fmt(iso)).toBe('23 nov 2026');
  });

  it('never uses English month names or a MM/DD/YY layout', () => {
    const months = Array.from({ length: 12 }, (_, month) => fmt(new Date(2026, month, 12)));
    expect(months).toEqual([
      '12 ene 2026',
      '12 feb 2026',
      '12 mar 2026',
      '12 abr 2026',
      '12 may 2026',
      '12 jun 2026',
      '12 jul 2026',
      '12 ago 2026',
      '12 sep 2026',
      '12 oct 2026',
      '12 nov 2026',
      '12 dic 2026',
    ]);
    expect(months.join(' ')).not.toMatch(/\d{1,2}\/\d{1,2}\/\d{2}/);
  });

  it('renders an em dash for empty or invalid values', () => {
    expect(formatDate(null)).toBe('—');
    expect(formatDate('')).toBe('—');
    expect(formatDate('no es fecha')).toBe('—');
  });

  it('formats calendar days from the date part only', () => {
    expect(plain(formatCalendarDay('2026-11-30'))).toBe('30 nov 2026');
    expect(plain(formatCalendarDay('2026-11-30T03:00:00+00:00'))).toBe('30 nov 2026');
    expect(formatCalendarDay(null)).toBe('—');
  });

  it('formats ranges, collapsing a missing or equal end', () => {
    expect(plain(formatDateRange('2026-12-10', '2026-12-14'))).toBe('10 dic 2026 – 14 dic 2026');
    expect(plain(formatDateRange('2026-12-10', null))).toBe('10 dic 2026');
    expect(plain(formatDateRange('2026-12-10', '2026-12-10'))).toBe('10 dic 2026');
  });

  it('is exposed as the `appDate` pipe', () => {
    const pipe = new AppDatePipe();
    expect(plain(pipe.transform('2026-12-10'))).toBe('10 dic 2026');
    expect(plain(pipe.transform(new Date(2026, 10, 23, 17, 33), 'datetime'))).toBe(
      '23 nov 2026, 17:33',
    );
  });
});
