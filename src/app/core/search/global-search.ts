/**
 * Global search by reference (B-33): pure parsing and ranking, no I/O. The service turns a
 * plan into read-only queries over the list views RLS already allows.
 */

export type SearchKind = 'request' | 'pre-reservation' | 'quotation' | 'reservation' | 'customer';

/** Reference prefixes the app issues, mapped to the record they identify. */
export const REFERENCE_PREFIXES: Readonly<Record<string, SearchKind>> = {
  SOL: 'request',
  PRE: 'pre-reservation',
  COT: 'quotation',
  RSV: 'reservation',
};

export const SEARCH_KIND_LABELS: Readonly<Record<SearchKind, string>> = {
  request: 'Solicitud',
  'pre-reservation': 'Pre-reserva',
  quotation: 'Cotización',
  reservation: 'Reserva',
  customer: 'Cliente',
};

const REFERENCE_KINDS: readonly SearchKind[] = [
  'reservation',
  'quotation',
  'pre-reservation',
  'request',
];

/** Digits of a reference are zero-padded to this width (`RSV-00006`). */
export const REFERENCE_DIGITS = 5;

/** Fewer characters than this never reach the database. */
export const MIN_QUERY_LENGTH = 2;

export type SearchPlan =
  | { type: 'empty' }
  /**
   * `pattern` is an `ilike` pattern over `reference`; `exact` is the full reference the
   * person most likely means (ranked first), when the digits allow it.
   */
  | { type: 'reference'; kinds: readonly SearchKind[]; pattern: string; exact: string | null }
  | { type: 'name'; term: string };

const PREFIXED = /^(SOL|PRE|COT|RSV)\s*-?\s*(\d{0,10})$/i;
const DIGITS_ONLY = /^\d{1,10}$/;
/** Characters that would change an `ilike`/`or` filter's shape. */
const UNSAFE = /[,()*\\%_:"']/g;

function exactReference(prefix: string, digits: string): string | null {
  if (!digits || digits.length > REFERENCE_DIGITS) {
    return digits.length > REFERENCE_DIGITS ? `${prefix}-${digits}` : null;
  }
  return `${prefix}-${digits.padStart(REFERENCE_DIGITS, '0')}`;
}

/**
 * Reads what the person typed:
 * - `RSV-6`, `rsv 00006`, `cot12`, `PRE-` → that kind of reference containing those digits
 *   (`RSV-6` ranks `RSV-00006` first);
 * - `6`, `00012` → the four kinds of reference containing those digits;
 * - anything else with two or more letters → a customer name or e-mail.
 */
export function classifySearchQuery(raw: string): SearchPlan {
  const text = raw.replace(/\s+/g, ' ').trim().slice(0, 80);
  if (text.length < MIN_QUERY_LENGTH && !DIGITS_ONLY.test(text)) {
    return { type: 'empty' };
  }

  const prefixed = PREFIXED.exec(text);
  if (prefixed) {
    const prefix = prefixed[1].toUpperCase();
    const digits = prefixed[2];
    return {
      type: 'reference',
      kinds: [REFERENCE_PREFIXES[prefix]],
      pattern: digits ? `${prefix}-%${digits}%` : `${prefix}-%`,
      exact: exactReference(prefix, digits),
    };
  }

  if (DIGITS_ONLY.test(text)) {
    return {
      type: 'reference',
      kinds: REFERENCE_KINDS,
      pattern: `%-%${text}%`,
      exact: null,
    };
  }

  const term = text.replace(UNSAFE, '').trim();
  if (term.length < MIN_QUERY_LENGTH) {
    return { type: 'empty' };
  }
  return { type: 'name', term };
}

export interface SearchResult {
  kind: SearchKind;
  /** Route parameter of the detail screen (id or version id). */
  id: string;
  /** Reference for records, the customer's name for customers. */
  title: string;
  /** Second line: customer name, e-mail… */
  subtitle: string;
  /** Raw state code for `<app-status-badge>`; customers have none. */
  status: string | null;
}

/** Detail route of a result. */
export function searchResultRoute(result: SearchResult): string[] {
  switch (result.kind) {
    case 'request':
      return ['/sales/requests', result.id];
    case 'pre-reservation':
      return ['/sales/pre-reservations', result.id];
    case 'quotation':
      return ['/sales/quotations', result.id];
    case 'reservation':
      return ['/sales/reservations', result.id];
    case 'customer':
      return ['/sales/customers', result.id];
  }
}

/**
 * Keeps the newest row per reference (lists return one row per version, newest first), puts
 * the exact reference first, then keeps the kinds' order, and caps the list.
 */
export function rankSearchResults(
  results: readonly SearchResult[],
  exact: string | null,
  limit: number,
): SearchResult[] {
  const seen = new Set<string>();
  const unique: SearchResult[] = [];
  for (const result of results) {
    const key = `${result.kind}:${result.kind === 'customer' ? result.id : result.title}`;
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    unique.push(result);
  }
  const exactKey = exact?.toUpperCase() ?? null;
  const first = exactKey ? unique.filter((result) => result.title.toUpperCase() === exactKey) : [];
  const rest = unique.filter((result) => !first.includes(result));
  return [...first, ...rest].slice(0, limit);
}
