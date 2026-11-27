import {
  AUDIT_EVENT_TYPE_LABELS,
  AUDIT_RESOURCE_TYPE_LABELS,
  AUDIT_RESULT_LABELS,
  auditLabel,
} from '../../../core/audit/models/audit-event.model';
import { REQUEST_STATUS_LABELS } from '../../../core/customers/models/request.model';
import { PRE_RESERVATION_STATUS_LABELS } from '../../../core/pre-reservations/models/pre-reservation.model';
import { AVAILABILITY_STATUS_LABELS } from '../../../core/pre-reservations/models/verification.model';
import { QUOTATION_STATUS_LABELS } from '../../../core/quotations/models/quotation.model';
import {
  PAYMENT_METHOD_LABELS,
  RESERVATION_OPS_STATUS_LABELS,
  RESERVATION_STATUS_LABELS,
} from '../../../core/reservations/models/reservation.model';
import { STALE_KIND_LABELS, staleItemRoute } from '../../../core/analytics/models/analytics.model';
import {
  AVAILABILITY_STATUS_TONES,
  DERIVED_BADGES,
  PRE_RESERVATION_STATUS_TONES,
  QUOTATION_STATUS_TONES,
  REQUEST_STATUS_TONES,
  RESERVATION_OPS_STATUS_TONES,
  RESERVATION_STATUS_TONES,
  statusBadge,
  type StatusDomain,
  type StatusTone,
} from './status-badge.model';

const TONES: readonly StatusTone[] = [
  'neutral',
  'info',
  'progress',
  'success',
  'warning',
  'danger',
  'muted',
];

const DOMAINS: readonly [StatusDomain, Record<string, string>, Record<string, StatusTone>][] = [
  ['request', REQUEST_STATUS_LABELS, REQUEST_STATUS_TONES],
  ['pre-reservation', PRE_RESERVATION_STATUS_LABELS, PRE_RESERVATION_STATUS_TONES],
  ['availability', AVAILABILITY_STATUS_LABELS, AVAILABILITY_STATUS_TONES],
  ['quotation', QUOTATION_STATUS_LABELS, QUOTATION_STATUS_TONES],
  ['reservation', RESERVATION_STATUS_LABELS, RESERVATION_STATUS_TONES],
  ['reservation-ops', RESERVATION_OPS_STATUS_LABELS, RESERVATION_OPS_STATUS_TONES],
];

describe('status badge maps', () => {
  it.each(DOMAINS)(
    'gives every %s state a Spanish label and a known tone',
    (domain, labels, tones) => {
      expect(Object.keys(tones).sort()).toEqual(Object.keys(labels).sort());
      for (const code of Object.keys(labels)) {
        const spec = statusBadge(domain, code);
        expect(spec.label).toBe(labels[code]);
        expect(spec.label).not.toMatch(/_/);
        expect(TONES).toContain(spec.tone);
      }
    },
  );

  it('follows the tone rules of the audit (§8.6)', () => {
    expect(statusBadge('request', 'received')).toEqual({ label: 'Recibida', tone: 'neutral' });
    expect(statusBadge('request', 'discarded').tone).toBe('muted');
    expect(statusBadge('pre-reservation', 'verified')).toEqual({
      label: 'Totalmente verificada',
      tone: 'success',
    });
    // «Expirada» blocks quoting on a pre-reservation but is recoverable on a quotation.
    expect(statusBadge('pre-reservation', 'expired').tone).toBe('danger');
    expect(statusBadge('quotation', 'expired').tone).toBe('warning');
    expect(statusBadge('quotation', 'superseded').tone).toBe('muted');
    expect(statusBadge('reservation', 'confirmed').tone).toBe('success');
    expect(statusBadge('reservation', 'in_progress').tone).toBe('progress');
    expect(statusBadge('reservation-ops', 'provider_failed').tone).toBe('danger');
    expect(statusBadge('availability', 'alternative_suggested').tone).toBe('warning');
  });

  it('distinguishes states that used to look the same in the lists', () => {
    expect(statusBadge('pre-reservation', 'expired').tone).not.toBe(
      statusBadge('pre-reservation', 'verified').tone,
    );
    expect(statusBadge('availability', 'pending').tone).not.toBe(DERIVED_BADGES.holdExpired.tone);
  });

  it('still shows an unknown state as text instead of an empty badge', () => {
    expect(statusBadge('reservation', 'on_hold')).toEqual({ label: 'on_hold', tone: 'neutral' });
    expect(statusBadge('reservation', null)).toEqual({ label: '—', tone: 'neutral' });
  });

  it('labels derived flags', () => {
    expect(DERIVED_BADGES.contactReview).toEqual({ label: 'Datos a revisar', tone: 'warning' });
    expect(DERIVED_BADGES.quoteReady.label).toBe('Lista para cotizar');
    expect(DERIVED_BADGES.balanceDue.label).toBe('Saldo pendiente');
  });
});

describe('enum translations shown in reports and audit', () => {
  it('translates payment methods', () => {
    expect(PAYMENT_METHOD_LABELS).toEqual({
      bank_transfer: 'Transferencia',
      cash: 'Efectivo',
      card_manual: 'Tarjeta (manual)',
      other: 'Otro',
    });
  });

  it('translates the stale-queue kinds and links to the record', () => {
    expect(STALE_KIND_LABELS).toEqual({ request: 'Solicitud', pre_reservation: 'Pre-reserva' });
    const base = { reference: 'X', age_hours: 1, status: 'received' };
    expect(staleItemRoute({ ...base, kind: 'request', id: 'r1' })).toEqual([
      '/sales/requests',
      'r1',
    ]);
    expect(staleItemRoute({ ...base, kind: 'pre_reservation', id: 'p1' })).toEqual([
      '/sales/pre-reservations',
      'p1',
    ]);
  });

  it('translates audit events that used to appear raw', () => {
    for (const raw of [
      'pre_reservation_status_changed',
      'public_listing_published',
      'reservation_payment_recorded',
      'quotation_voided',
    ]) {
      expect(auditLabel(AUDIT_EVENT_TYPE_LABELS, raw)).not.toBe(raw);
      expect(auditLabel(AUDIT_EVENT_TYPE_LABELS, raw)).not.toMatch(/_/);
    }
    expect(Object.values(AUDIT_EVENT_TYPE_LABELS).every((label) => !label.includes('_'))).toBe(
      true,
    );
  });

  it('translates audit results and resource types', () => {
    expect(auditLabel(AUDIT_RESULT_LABELS, 'success')).toBe('Correcto');
    expect(auditLabel(AUDIT_RESULT_LABELS, 'failure')).toBe('Rechazado');
    expect(auditLabel(AUDIT_RESOURCE_TYPE_LABELS, 'user_profile')).toBe('Usuario');
    expect(auditLabel(AUDIT_RESOURCE_TYPE_LABELS, 'quotation_version')).toBe('Cotización');
    expect(auditLabel(AUDIT_RESOURCE_TYPE_LABELS, null)).toBe('—');
    expect(auditLabel(AUDIT_RESOURCE_TYPE_LABELS, 'new_thing')).toBe('new_thing');
  });
});
