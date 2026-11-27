import { hasRoleAtLeast, type AppRole } from '../../../core/auth/models/user.model';
import type { RequestStatus } from '../../../core/customers/models/request.model';
import type { PreReservationStatus } from '../../../core/pre-reservations/models/pre-reservation.model';
import type { QuotationStatus } from '../../../core/quotations/models/quotation.model';
import type { ReservationStatus } from '../../../core/reservations/models/reservation.model';

/**
 * The one primary action of each commercial detail, by state and role (audit §8.7).
 *
 * These functions only choose *which* already-available action is promoted to the header.
 * Every condition is the one the screen used before (and the server still enforces): when the
 * person may not do anything that moves the case forward, the answer is `null` and the
 * header shows no primary button.
 */
export type PrimaryActionId =
  | 'request.create-pre-reservation'
  | 'request.view-pre-reservations'
  | 'pre-reservation.create-quotation'
  | 'pre-reservation.view-quotation'
  | 'pre-reservation.go-to-verification'
  | 'pre-reservation.authorize-exception'
  | 'quotation.issue'
  | 'quotation.record-response'
  | 'quotation.confirm-reservation'
  | 'quotation.view-reservation'
  | 'reservation.start'
  | 'reservation.complete'
  | 'reservation.record-payment';

export interface PrimaryAction {
  id: PrimaryActionId;
  label: string;
}

const action = (id: PrimaryActionId, label: string): PrimaryAction => ({ id, label });

export interface RequestActionInput {
  status: RequestStatus;
  customerAnonymized: boolean;
  /** Pre-reservations already linked to the request (read from `pre_reservation_list`). */
  preReservationCount: number;
}

/** Same rule as the former «Crear pre-reserva» link: open request, real customer. */
export function canCreatePreReservation(
  input: Omit<RequestActionInput, 'preReservationCount'>,
): boolean {
  return (
    !input.customerAnonymized &&
    (input.status === 'received' ||
      input.status === 'in_review' ||
      input.status === 'pre_reservation')
  );
}

export function requestPrimaryAction(input: RequestActionInput): PrimaryAction | null {
  if (input.status === 'pre_reservation' && input.preReservationCount > 0) {
    return action(
      'request.view-pre-reservations',
      input.preReservationCount === 1 ? 'Ver pre-reserva' : 'Ver pre-reservas',
    );
  }
  if (canCreatePreReservation(input)) {
    return action('request.create-pre-reservation', 'Crear pre-reserva');
  }
  return null;
}

export interface PreReservationActionInput {
  status: PreReservationStatus;
  /** `quote_eligible` from `pre_reservation_list`: the rule behind «Crear cotización». */
  quoteEligible: boolean;
  role: AppRole | null;
  /**
   * A quotation of this pre-reservation that is still live (not superseded or voided). When
   * there is one, opening it is the next step and «Crear cotización» moves to the menu (H-26):
   * it stays available, the server keeps deciding.
   */
  liveQuotation?: { reference: string | null } | null;
}

/** States in which the availability is still being worked with the providers. */
const VERIFYING: readonly PreReservationStatus[] = [
  'pending_verification',
  'partially_verified',
  'requires_adjustment',
];

/** Same rule as before: admins, never on verified or cancelled pre-reservations. */
export function canAuthorizeQuoteException(
  status: PreReservationStatus,
  role: AppRole | null,
): boolean {
  return hasRoleAtLeast(role, 'admin') && status !== 'verified' && status !== 'cancelled';
}

export function preReservationPrimaryAction(
  input: PreReservationActionInput,
): PrimaryAction | null {
  if (input.status === 'cancelled') {
    return null;
  }
  if (input.liveQuotation) {
    const reference = input.liveQuotation.reference;
    return action(
      'pre-reservation.view-quotation',
      reference ? `Ver cotización ${reference}` : 'Ver cotización',
    );
  }
  if (input.quoteEligible) {
    return action('pre-reservation.create-quotation', 'Crear cotización');
  }
  if (input.status === 'expired' && canAuthorizeQuoteException(input.status, input.role)) {
    return action('pre-reservation.authorize-exception', 'Autorizar excepción');
  }
  if (VERIFYING.includes(input.status) && hasRoleAtLeast(input.role, 'operator')) {
    return action('pre-reservation.go-to-verification', 'Ir a verificación');
  }
  return null;
}

/** An agent can only wait while operators verify: said in the header instead of a button. */
export function preReservationWaitingNote(input: PreReservationActionInput): string | null {
  if (preReservationPrimaryAction(input) || !VERIFYING.includes(input.status)) {
    return null;
  }
  return 'Esperando verificación de disponibilidad';
}

export interface QuotationActionInput {
  status: QuotationStatus;
  /** False until the «is there a reservation already?» read finished. */
  reservationChecked: boolean;
  linkedReservation: { reference: string } | null;
}

export function quotationPrimaryAction(input: QuotationActionInput): PrimaryAction | null {
  switch (input.status) {
    case 'draft':
      return action('quotation.issue', 'Emitir cotización');
    case 'issued':
      return action('quotation.record-response', 'Registrar respuesta');
    case 'accepted':
      if (!input.reservationChecked) {
        return null;
      }
      return input.linkedReservation
        ? action('quotation.view-reservation', `Ver reserva ${input.linkedReservation.reference}`)
        : action('quotation.confirm-reservation', 'Confirmar reserva');
    default:
      return null;
  }
}

export interface ReservationActionInput {
  status: ReservationStatus;
  role: AppRole | null;
}

/**
 * Operators move the trip forward; agents register the money. «Registrar abono» stays
 * reachable in every state from the payments panel, exactly as before.
 */
export function reservationPrimaryAction(input: ReservationActionInput): PrimaryAction | null {
  if (input.status !== 'confirmed' && input.status !== 'in_progress') {
    return null;
  }
  if (hasRoleAtLeast(input.role, 'operator')) {
    return input.status === 'confirmed'
      ? action('reservation.start', 'Pasar a en ejecución')
      : action('reservation.complete', 'Completar');
  }
  return action('reservation.record-payment', 'Registrar abono');
}
