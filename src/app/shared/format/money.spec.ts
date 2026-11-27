import { MoneyPipe, formatMoney } from './money';

/** Intl separates the symbol with a non-breaking space; compare on plain spaces. */
const plain = (text: string) => text.replace(/\s/g, ' ');

describe('formatMoney', () => {
  it('formats COP in Colombian Spanish without decimals', () => {
    expect(plain(formatMoney(3601900, 'COP'))).toBe('$ 3.601.900');
    expect(plain(formatMoney(500950, 'COP'))).toBe('$ 500.950');
  });

  it('keeps COP cents only when the value carries them', () => {
    expect(plain(formatMoney(1001900.5, 'COP'))).toBe('$ 1.001.900,50');
  });

  it('uses the currency of the row, with its own decimals', () => {
    expect(plain(formatMoney(1234.5, 'USD'))).toBe('US$ 1.234,50');
    expect(plain(formatMoney(80, 'EUR'))).toMatch(/^(EUR|€) 80,00$/);
  });

  it('accepts numeric strings as PostgREST may send them', () => {
    expect(plain(formatMoney('3000000', 'COP'))).toBe('$ 3.000.000');
  });

  it('defaults to COP when the row has no currency and normalizes the code', () => {
    expect(plain(formatMoney(15000, null))).toBe('$ 15.000');
    expect(plain(formatMoney(15000, ' cop '))).toBe('$ 15.000');
  });

  it('formats zero and negative balances', () => {
    expect(plain(formatMoney(0, 'COP'))).toBe('$ 0');
    expect(plain(formatMoney(-25000, 'COP'))).toBe('-$ 25.000');
  });

  it('renders an em dash for empty or non-numeric values', () => {
    expect(formatMoney(null, 'COP')).toBe('—');
    expect(formatMoney(undefined, 'COP')).toBe('—');
    expect(formatMoney('', 'COP')).toBe('—');
    expect(formatMoney('abc', 'COP')).toBe('—');
    expect(formatMoney(Number.NaN, 'COP')).toBe('—');
  });

  it('keeps an unknown currency code readable instead of throwing', () => {
    expect(plain(formatMoney(1500, 'XYZ1'))).toBe('1.500 XYZ1');
  });

  it('is exposed as the `money` pipe', () => {
    expect(plain(new MoneyPipe().transform(3601900, 'COP'))).toBe('$ 3.601.900');
  });
});
