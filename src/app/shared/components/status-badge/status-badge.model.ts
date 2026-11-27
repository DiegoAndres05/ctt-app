import {
  REQUEST_STATUS_LABELS,
  type RequestStatus,
} from '../../../core/customers/models/request.model';
import {
  PRE_RESERVATION_STATUS_LABELS,
  type PreReservationStatus,
} from '../../../core/pre-reservations/models/pre-reservation.model';
import {
  AVAILABILITY_STATUS_LABELS,
  type AvailabilityStatus,
} from '../../../core/pre-reservations/models/verification.model';
import {
  QUOTATION_STATUS_LABELS,
  type QuotationStatus,
} from '../../../core/quotations/models/quotation.model';
import {
  RESERVATION_OPS_STATUS_LABELS,
  RESERVATION_STATUS_LABELS,
  type ReservationItemOpsStatus,
  type ReservationStatus,
} from '../../../core/reservations/models/reservation.model';

/**
 * Semantic tones for state (audit §8.6). The tone expresses the operational consequence,
 * not the word: «Expirada» is danger on a pre-reservation (it blocks quoting) and warning on a
 * quotation (a new version recovers it).
 *
 * - neutral  · start, nothing to do yet
 * - info     · in progress, waiting on someone else
 * - progress · moving forward as expected
 * - success  · ready or finished well
 * - warning  · needs attention or time is running out
 * - danger   · failed or blocked
 * - muted    · closed without success, or historical
 */
export type StatusTone =
  'neutral' | 'info' | 'progress' | 'success' | 'warning' | 'danger' | 'muted';

export interface StatusBadgeSpec {
  label: string;
  tone: StatusTone;
}

export type StatusDomain =
  'request' | 'pre-reservation' | 'availability' | 'quotation' | 'reservation' | 'reservation-ops';

export const REQUEST_STATUS_TONES: Record<RequestStatus, StatusTone> = {
  received: 'neutral',
  in_review: 'info',
  pre_reservation: 'progress',
  discarded: 'muted',
};

export const PRE_RESERVATION_STATUS_TONES: Record<PreReservationStatus, StatusTone> = {
  pending_verification: 'neutral',
  partially_verified: 'info',
  verified: 'success',
  requires_adjustment: 'warning',
  expired: 'danger',
  cancelled: 'muted',
};

export const AVAILABILITY_STATUS_TONES: Record<AvailabilityStatus, StatusTone> = {
  pending: 'neutral',
  available: 'success',
  unavailable: 'danger',
  alternative_suggested: 'warning',
};

export const QUOTATION_STATUS_TONES: Record<QuotationStatus, StatusTone> = {
  draft: 'neutral',
  issued: 'info',
  accepted: 'success',
  rejected: 'danger',
  expired: 'warning',
  voided: 'muted',
  superseded: 'muted',
};

export const RESERVATION_STATUS_TONES: Record<ReservationStatus, StatusTone> = {
  confirmed: 'success',
  in_progress: 'progress',
  completed: 'neutral',
  cancelled: 'muted',
  superseded: 'muted',
};

export const RESERVATION_OPS_STATUS_TONES: Record<ReservationItemOpsStatus, StatusTone> = {
  pending_provider: 'warning',
  confirmed_with_provider: 'success',
  in_service: 'progress',
  completed: 'neutral',
  provider_failed: 'danger',
};

const DOMAINS: Record<
  StatusDomain,
  { labels: Record<string, string>; tones: Record<string, StatusTone> }
> = {
  request: { labels: REQUEST_STATUS_LABELS, tones: REQUEST_STATUS_TONES },
  'pre-reservation': { labels: PRE_RESERVATION_STATUS_LABELS, tones: PRE_RESERVATION_STATUS_TONES },
  availability: { labels: AVAILABILITY_STATUS_LABELS, tones: AVAILABILITY_STATUS_TONES },
  quotation: { labels: QUOTATION_STATUS_LABELS, tones: QUOTATION_STATUS_TONES },
  reservation: { labels: RESERVATION_STATUS_LABELS, tones: RESERVATION_STATUS_TONES },
  'reservation-ops': { labels: RESERVATION_OPS_STATUS_LABELS, tones: RESERVATION_OPS_STATUS_TONES },
};

/**
 * Label and tone for a state code. An unknown code (a new enum value the UI does not know
 * yet) still renders: its raw text in the neutral tone, never an empty badge.
 */
export function statusBadge(
  domain: StatusDomain,
  status: string | null | undefined,
): StatusBadgeSpec {
  const code = status ?? '';
  const { labels, tones } = DOMAINS[domain];
  return {
    label: labels[code] ?? (code || '—'),
    tone: tones[code] ?? 'neutral',
  };
}

/** Derived flags shown as a second badge next to the state (not states themselves). */
export const DERIVED_BADGES = {
  contactReview: { label: 'Datos a revisar', tone: 'warning' },
  quoteReady: { label: 'Lista para cotizar', tone: 'success' },
  holdExpired: { label: 'Retención vencida', tone: 'warning' },
  balanceDue: { label: 'Saldo pendiente', tone: 'warning' },
} as const satisfies Record<string, StatusBadgeSpec>;
