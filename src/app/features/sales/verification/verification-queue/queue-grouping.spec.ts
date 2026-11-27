import type { VerificationQueueRow } from '../../../../core/pre-reservations/models/verification.model';
import {
  groupQueueEntries,
  isPendingLine,
  nextPendingItem,
  parseQueueGrouping,
} from './queue-grouping';

function row(id: string, overrides: Partial<VerificationQueueRow> = {}): VerificationQueueRow {
  return {
    item_id: id,
    organization_id: 'org',
    pre_reservation_id: 'pre-1',
    reference: 'PRE-00001',
    pre_reservation_status: 'pending_verification',
    is_alternative: false,
    alternative_of_item_id: null,
    item_kind: 'experience',
    item_label: `Servicio ${id}`,
    start_date: '2026-12-01',
    end_date: null,
    adults: 2,
    children: 0,
    quantity: 1,
    provider_id: 'prov-1',
    provider_name: 'Lancha Azul',
    provider_phone: null,
    provider_email: null,
    verification_status: 'pending',
    verification_started_at: null,
    verified_at: null,
    verified_by_name: null,
    provider_contact_person: null,
    hold_expires_at: null,
    hold_expired: false,
    needs_action: true,
    assigned_operator_id: null,
    assigned_operator_name: null,
    customer_first_name: 'Ana',
    customer_last_name: 'Pérez',
    customer_is_anonymized: false,
    item_created_at: '2026-11-01T10:00:00Z',
    ...overrides,
  } as VerificationQueueRow;
}

const done = { verification_status: 'available', needs_action: false } as const;

describe('queue grouping', () => {
  it('accepts only the known grouping values', () => {
    expect(parseQueueGrouping('provider')).toBe('provider');
    expect(parseQueueGrouping('pre-reservation')).toBe('pre-reservation');
    expect(parseQueueGrouping('date')).toBe('date');
    expect(parseQueueGrouping('nope')).toBe('');
    expect(parseQueueGrouping(null)).toBe('');
  });

  it('returns a flat list when grouping is off', () => {
    const entries = groupQueueEntries([row('a'), row('b')], '');
    expect(entries.map((entry) => entry.kind)).toEqual(['row', 'row']);
  });

  it('groups consecutive lines of a pre-reservation with a header and counts', () => {
    const rows = [
      row('a'),
      row('b', done),
      row('c', { pre_reservation_id: 'pre-2', reference: 'PRE-00002', customer_last_name: null }),
    ];
    const entries = groupQueueEntries(rows, 'pre-reservation');
    expect(entries.map((entry) => entry.kind)).toEqual(['group', 'row', 'row', 'group', 'row']);
    expect(entries[0]).toMatchObject({
      label: 'PRE-00001 · Ana Pérez',
      detail: '2 líneas · 1 pendiente',
    });
    expect(entries[3]).toMatchObject({ label: 'PRE-00002 · Ana', detail: '1 línea · 1 pendiente' });
  });

  it('groups by service date and by provider', () => {
    const rows = [
      row('a', done),
      row('b', { start_date: '2026-12-02', provider_id: null, provider_name: null }),
    ];
    const byDate = groupQueueEntries(rows, 'date');
    expect(byDate.filter((entry) => entry.kind === 'group')).toHaveLength(2);
    expect(byDate[0]).toMatchObject({ detail: '1 línea' });

    const byProvider = groupQueueEntries(rows, 'provider');
    expect(byProvider[0]).toMatchObject({ label: 'Lancha Azul' });
    expect(byProvider[2]).toMatchObject({ label: 'Sin proveedor' });
  });

  it('gives every header a unique key even if a key repeats out of order', () => {
    const rows = [row('a'), row('b', { pre_reservation_id: 'pre-2' }), row('c')];
    const keys = groupQueueEntries(rows, 'pre-reservation')
      .filter((entry) => entry.kind === 'group')
      .map((entry) => (entry.kind === 'group' ? entry.key : ''));
    expect(new Set(keys).size).toBe(3);
  });
});

describe('next pending line («Guardar y siguiente»)', () => {
  it('treats pending lines and lapsed holds as pending', () => {
    expect(isPendingLine(row('a'))).toBe(true);
    expect(isPendingLine(row('a', done))).toBe(false);
    expect(isPendingLine(row('a', { ...done, needs_action: true }))).toBe(true);
  });

  it('opens the first pending line after the saved one', () => {
    const before = [row('a'), row('b'), row('c'), row('d')];
    // «b» was saved and left the «requieren acción» filter; «c» was resolved meanwhile.
    const after = [row('a'), row('c', done), row('d')];
    expect(nextPendingItem(before, 'b', after)?.item_id).toBe('d');
  });

  it('wraps to the first pending line above when nothing is left below', () => {
    const before = [row('a'), row('b'), row('c')];
    const after = [row('a'), row('b', done), row('c', done)];
    expect(nextPendingItem(before, 'c', after)?.item_id).toBe('a');
  });

  it('never reopens the saved line, even if it is still listed', () => {
    const before = [row('a'), row('b')];
    const after = [row('a', done), row('b')];
    expect(nextPendingItem(before, 'b', after)).toBeNull();
  });

  it('treats lines that were not on screen before as coming after', () => {
    const before = [row('a'), row('b')];
    const after = [row('a', done), row('z')];
    expect(nextPendingItem(before, 'a', after)?.item_id).toBe('z');
  });
});
