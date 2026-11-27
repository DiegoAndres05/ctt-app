import type { AppRole } from '../../../core/auth/models/user.model';
import type { PreReservationStatus } from '../../../core/pre-reservations/models/pre-reservation.model';
import type { QuotationStatus } from '../../../core/quotations/models/quotation.model';
import type { ReservationStatus } from '../../../core/reservations/models/reservation.model';
import {
  canAuthorizeQuoteException,
  canCreatePreReservation,
  preReservationPrimaryAction,
  preReservationWaitingNote,
  quotationPrimaryAction,
  requestPrimaryAction,
  reservationPrimaryAction,
} from './primary-action';

const ROLES: readonly AppRole[] = ['agent', 'operator', 'admin'];

describe('requestPrimaryAction (§8.7)', () => {
  it('offers «Crear pre-reserva» on open requests without pre-reservations', () => {
    for (const status of ['received', 'in_review', 'pre_reservation'] as const) {
      expect(
        requestPrimaryAction({ status, customerAnonymized: false, preReservationCount: 0 })?.id,
      ).toBe('request.create-pre-reservation');
    }
  });

  it('points to the pre-reservation once the request reached that stage', () => {
    expect(
      requestPrimaryAction({
        status: 'pre_reservation',
        customerAnonymized: false,
        preReservationCount: 1,
      }),
    ).toEqual({ id: 'request.view-pre-reservations', label: 'Ver pre-reserva' });
    expect(
      requestPrimaryAction({
        status: 'pre_reservation',
        customerAnonymized: false,
        preReservationCount: 3,
      })?.label,
    ).toBe('Ver pre-reservas');
  });

  it('has no primary on discarded requests or anonymized customers (same rule as before)', () => {
    expect(
      requestPrimaryAction({
        status: 'discarded',
        customerAnonymized: false,
        preReservationCount: 0,
      }),
    ).toBeNull();
    expect(
      requestPrimaryAction({
        status: 'received',
        customerAnonymized: true,
        preReservationCount: 0,
      }),
    ).toBeNull();
    expect(canCreatePreReservation({ status: 'discarded', customerAnonymized: false })).toBe(false);
    expect(canCreatePreReservation({ status: 'in_review', customerAnonymized: true })).toBe(false);
  });
});

describe('preReservationPrimaryAction (§8.7)', () => {
  const run = (status: PreReservationStatus, role: AppRole | null, quoteEligible = false) =>
    preReservationPrimaryAction({ status, role, quoteEligible });

  it('promotes «Crear cotización» whenever the row is quote-eligible, for every role', () => {
    for (const role of ROLES) {
      expect(run('verified', role, true)?.id).toBe('pre-reservation.create-quotation');
    }
    // An authorized exception makes an expired row eligible: quoting wins over re-authorizing.
    expect(run('expired', 'admin', true)?.id).toBe('pre-reservation.create-quotation');
  });

  it('sends operators and admins to verification while availability is being worked', () => {
    for (const status of [
      'pending_verification',
      'partially_verified',
      'requires_adjustment',
    ] as const) {
      expect(run(status, 'operator')?.id).toBe('pre-reservation.go-to-verification');
      expect(run(status, 'admin')?.id).toBe('pre-reservation.go-to-verification');
      expect(run(status, 'agent')).toBeNull();
      expect(preReservationWaitingNote({ status, role: 'agent', quoteEligible: false })).toBe(
        'Esperando verificación de disponibilidad',
      );
      expect(
        preReservationWaitingNote({ status, role: 'operator', quoteEligible: false }),
      ).toBeNull();
    }
  });

  it('opens the live quotation instead of offering a second one (H-26)', () => {
    expect(
      preReservationPrimaryAction({
        status: 'verified',
        role: 'agent',
        quoteEligible: true,
        liveQuotation: { reference: 'COT-00006' },
      }),
    ).toEqual({ id: 'pre-reservation.view-quotation', label: 'Ver cotización COT-00006' });
    expect(
      preReservationPrimaryAction({
        status: 'verified',
        role: 'agent',
        quoteEligible: true,
        liveQuotation: { reference: null },
      })?.label,
    ).toBe('Ver cotización');
    expect(
      preReservationPrimaryAction({
        status: 'cancelled',
        role: 'admin',
        quoteEligible: false,
        liveQuotation: { reference: 'COT-00006' },
      }),
    ).toBeNull();
  });

  it('lets only admins authorize the exception on an expired pre-reservation', () => {
    expect(run('expired', 'admin')?.id).toBe('pre-reservation.authorize-exception');
    expect(run('expired', 'operator')).toBeNull();
    expect(run('expired', 'agent')).toBeNull();
  });

  it('keeps the former exception rule: admins, never verified or cancelled', () => {
    expect(canAuthorizeQuoteException('expired', 'admin')).toBe(true);
    expect(canAuthorizeQuoteException('pending_verification', 'admin')).toBe(true);
    expect(canAuthorizeQuoteException('verified', 'admin')).toBe(false);
    expect(canAuthorizeQuoteException('cancelled', 'admin')).toBe(false);
    expect(canAuthorizeQuoteException('expired', 'operator')).toBe(false);
  });

  it('has nothing to promote on a cancelled pre-reservation', () => {
    for (const role of ROLES) {
      expect(run('cancelled', role, true)).toBeNull();
    }
  });
});

describe('quotationPrimaryAction (§8.7)', () => {
  const run = (
    status: QuotationStatus,
    linkedReservation: { reference: string } | null = null,
    reservationChecked = true,
  ) => quotationPrimaryAction({ status, linkedReservation, reservationChecked });

  it('maps each live state to its next step', () => {
    expect(run('draft')).toEqual({ id: 'quotation.issue', label: 'Emitir cotización' });
    expect(run('issued')?.id).toBe('quotation.record-response');
    expect(run('accepted')?.id).toBe('quotation.confirm-reservation');
  });

  it('replaces «Confirmar reserva» with the existing reservation', () => {
    expect(run('accepted', { reference: 'RSV-00006' })).toEqual({
      id: 'quotation.view-reservation',
      label: 'Ver reserva RSV-00006',
    });
  });

  it('waits for the reservation check before offering anything on an accepted version', () => {
    expect(run('accepted', null, false)).toBeNull();
  });

  it('has no primary on closed versions', () => {
    for (const status of ['rejected', 'expired', 'voided', 'superseded'] as const) {
      expect(run(status)).toBeNull();
    }
  });
});

describe('reservationPrimaryAction (§8.7)', () => {
  const run = (status: ReservationStatus, role: AppRole) =>
    reservationPrimaryAction({ status, role });

  it('lets operators and admins move the trip forward', () => {
    for (const role of ['operator', 'admin'] as const) {
      expect(run('confirmed', role)).toEqual({
        id: 'reservation.start',
        label: 'Pasar a en ejecución',
      });
      expect(run('in_progress', role)).toEqual({ id: 'reservation.complete', label: 'Completar' });
    }
  });

  it('gives agents «Registrar abono» while the reservation is active', () => {
    expect(run('confirmed', 'agent')?.id).toBe('reservation.record-payment');
    expect(run('in_progress', 'agent')?.id).toBe('reservation.record-payment');
  });

  it('has no primary on finished reservations', () => {
    for (const status of ['completed', 'cancelled', 'superseded'] as const) {
      for (const role of ROLES) {
        expect(run(status, role)).toBeNull();
      }
    }
  });

  it('never returns more than one action', () => {
    const statuses: ReservationStatus[] = [
      'confirmed',
      'in_progress',
      'completed',
      'cancelled',
      'superseded',
    ];
    for (const status of statuses) {
      for (const role of ROLES) {
        const result = run(status, role);
        expect(result === null || typeof result.id === 'string').toBe(true);
      }
    }
  });
});
