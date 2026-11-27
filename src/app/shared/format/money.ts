import { Pipe, type PipeTransform } from '@angular/core';

/** Locale every amount is shown in: Colombian Spanish (`$ 3.601.900`). */
export const MONEY_LOCALE = 'es-CO';

/** Currency assumed when a row carries none (the agency default). */
export const DEFAULT_CURRENCY = 'COP';

/** Currencies that are quoted in whole units unless the value itself carries cents. */
const WHOLE_UNIT_CURRENCIES = new Set(['COP', 'CLP', 'JPY', 'PYG']);

const formatters = new Map<string, Intl.NumberFormat>();

function formatterFor(currency: string, fractionDigits: number | null): Intl.NumberFormat {
  const key = `${currency}|${fractionDigits ?? 'default'}`;
  let formatter = formatters.get(key);
  if (!formatter) {
    formatter = new Intl.NumberFormat(MONEY_LOCALE, {
      style: 'currency',
      currency,
      ...(fractionDigits === null
        ? {}
        : { minimumFractionDigits: fractionDigits, maximumFractionDigits: fractionDigits }),
    });
    formatters.set(key, formatter);
  }
  return formatter;
}

function toNumber(value: unknown): number | null {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null;
  }
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

/**
 * Formats an amount the server already computed, in the currency of its own row.
 *
 * Presentation only: it never adds, rounds for business purposes or converts currency (the
 * quotation and reservation contracts keep every sum on the server). COP and other whole-unit
 * currencies show no decimals unless the value has cents; the rest keep their ISO decimals.
 * Empty or non-numeric values render as `—`.
 */
export function formatMoney(amount: unknown, currency?: string | null): string {
  const value = toNumber(amount);
  if (value === null) {
    return '—';
  }
  const code = (currency ?? '').trim().toUpperCase() || DEFAULT_CURRENCY;
  const fractionDigits = WHOLE_UNIT_CURRENCIES.has(code) ? (Number.isInteger(value) ? 0 : 2) : null;
  try {
    return formatterFor(code, fractionDigits).format(value);
  } catch {
    // Unknown ISO code: keep the number readable and show the code as given.
    return `${new Intl.NumberFormat(MONEY_LOCALE).format(value)} ${code}`;
  }
}

/** `{{ row.total | money: row.currency }}` */
@Pipe({ name: 'money' })
export class MoneyPipe implements PipeTransform {
  transform(amount: unknown, currency?: string | null): string {
    return formatMoney(amount, currency);
  }
}
