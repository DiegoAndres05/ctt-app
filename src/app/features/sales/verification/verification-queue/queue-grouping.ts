import { customerDisplayName } from '../../../../core/customers/models/customer.model';
import type { VerificationQueueRow } from '../../../../core/pre-reservations/models/verification.model';
import { formatCalendarDay } from '../../../../shared/format/dates';
import { pluralize } from '../../../../shared/format/labels';

/**
 * How the queue groups the lines of the current page (B-32). `''` shows a flat list. The
 * value lives in the `group` query parameter; `provider` keeps its earlier meaning.
 */
export type QueueGrouping = '' | 'pre-reservation' | 'date' | 'provider';

export const QUEUE_GROUPING_OPTIONS: readonly { value: QueueGrouping; label: string }[] = [
  { value: '', label: 'Sin agrupar' },
  { value: 'pre-reservation', label: 'Pre-reserva' },
  { value: 'date', label: 'Fecha de servicio' },
  { value: 'provider', label: 'Proveedor' },
];

export function parseQueueGrouping(value: string | null | undefined): QueueGrouping {
  return QUEUE_GROUPING_OPTIONS.some((option) => option.value === value)
    ? (value as QueueGrouping)
    : '';
}

/** One rendered body entry: a data row, or a group header when grouping is on. */
export type QueueEntry =
  | { kind: 'group'; key: string; label: string; detail: string }
  | { kind: 'row'; row: VerificationQueueRow };

function groupKey(row: VerificationQueueRow, grouping: QueueGrouping): string {
  switch (grouping) {
    case 'pre-reservation':
      return row.pre_reservation_id;
    case 'date':
      return row.start_date;
    case 'provider':
      return row.provider_id ?? 'none';
    default:
      return '';
  }
}

function groupLabel(row: VerificationQueueRow, grouping: QueueGrouping): string {
  switch (grouping) {
    case 'pre-reservation': {
      const customer = customerDisplayName({
        first_name: row.customer_first_name,
        last_name: row.customer_last_name,
        is_anonymized: row.customer_is_anonymized,
      });
      return `${row.reference} · ${customer}`;
    }
    case 'date':
      return formatCalendarDay(row.start_date);
    case 'provider':
      return row.provider_name ?? 'Sin proveedor';
    default:
      return '';
  }
}

/**
 * Body entries in render order. Consecutive rows that share a key form one group (the server
 * already orders by that key), and each header says how many lines it holds and how many
 * still wait for a provider answer.
 */
export function groupQueueEntries(
  rows: readonly VerificationQueueRow[],
  grouping: QueueGrouping,
): QueueEntry[] {
  if (!grouping) {
    return rows.map((row) => ({ kind: 'row' as const, row }));
  }
  const result: QueueEntry[] = [];
  let index = 0;
  while (index < rows.length) {
    const first = rows[index];
    const key = groupKey(first, grouping);
    const members: VerificationQueueRow[] = [];
    while (index < rows.length && groupKey(rows[index], grouping) === key) {
      members.push(rows[index]);
      index += 1;
    }
    const pending = members.filter(isPendingLine).length;
    const lines = pluralize(members.length, 'línea', 'líneas');
    result.push({
      kind: 'group',
      key: `group:${grouping}:${key}:${result.length}`,
      label: groupLabel(first, grouping),
      detail: pending > 0 ? `${lines} · ${pluralize(pending, 'pendiente', 'pendientes')}` : lines,
    });
    for (const row of members) {
      result.push({ kind: 'row', row });
    }
  }
  return result;
}

/** A line still waiting for the provider's answer (or whose hold lapsed). */
export function isPendingLine(row: VerificationQueueRow): boolean {
  return row.verification_status === 'pending' || row.needs_action;
}

/**
 * «Guardar y siguiente»: after an outcome is recorded and the page re-read, the next line to
 * open is the first pending one that came after the saved line in the order the operator was
 * working through; if none is left below, the first pending one above it. The saved line is
 * never reopened. `null` when the page has no pending line left.
 */
export function nextPendingItem(
  previousRows: readonly VerificationQueueRow[],
  savedItemId: string,
  freshRows: readonly VerificationQueueRow[],
): VerificationQueueRow | null {
  const previousIndex = new Map(previousRows.map((row, index) => [row.item_id, index]));
  const savedIndex = previousIndex.get(savedItemId) ?? -1;
  const candidates = freshRows.filter((row) => row.item_id !== savedItemId && isPendingLine(row));
  const after = candidates.find(
    (row) => (previousIndex.get(row.item_id) ?? Number.POSITIVE_INFINITY) > savedIndex,
  );
  return after ?? candidates[0] ?? null;
}
