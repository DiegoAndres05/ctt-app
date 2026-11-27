import type { PreReservationStatus } from '../../../core/pre-reservations/models/pre-reservation.model';
import type { QuotationStatus } from '../../../core/quotations/models/quotation.model';
import type { StatusDomain } from '../../../shared/components/status-badge/status-badge.model';

/** The four records a commercial case goes through, in order. */
export type CaseStage = 'request' | 'pre-reservation' | 'quotation' | 'reservation';

export const CASE_STAGES: readonly CaseStage[] = [
  'request',
  'pre-reservation',
  'quotation',
  'reservation',
];

export const CASE_STAGE_LABELS: Record<CaseStage, string> = {
  request: 'Solicitud',
  'pre-reservation': 'Pre-reserva',
  quotation: 'Cotización',
  reservation: 'Reserva',
};

const STAGE_DOMAINS: Record<CaseStage, StatusDomain> = {
  request: 'request',
  'pre-reservation': 'pre-reservation',
  quotation: 'quotation',
  reservation: 'reservation',
};

/** One known record of the case. `status` is optional: some reads do not carry it. */
export interface CaseRecord {
  id: string;
  reference: string | null;
  status?: string | null;
}

/** What the screen knows about the case; missing stages simply have not happened yet. */
export interface CaseParts {
  request?: CaseRecord | null;
  preReservation?: CaseRecord | null;
  quotation?: CaseRecord | null;
  reservation?: CaseRecord | null;
  /** Other records of the same stage that the timeline does not show («+1 más»). */
  others?: Partial<Record<CaseStage, number>>;
}

export interface CaseNode {
  stage: CaseStage;
  label: string;
  /** Null when the stage has not been reached. */
  reference: string | null;
  /** Router link to the record; null for the current page or an unreached stage. */
  link: string[] | null;
  domain: StatusDomain;
  status: string | null;
  current: boolean;
  others: number;
}

const ROUTES: Record<CaseStage, string> = {
  request: '/sales/requests',
  'pre-reservation': '/sales/pre-reservations',
  quotation: '/sales/quotations',
  reservation: '/sales/reservations',
};

const PART_OF: Record<CaseStage, keyof Omit<CaseParts, 'others'>> = {
  request: 'request',
  'pre-reservation': 'preReservation',
  quotation: 'quotation',
  reservation: 'reservation',
};

/** Builds the four nodes of the timeline, marking the page the person is on. */
export function buildCaseTrail(parts: CaseParts, current: CaseStage): CaseNode[] {
  return CASE_STAGES.map((stage) => {
    const record = parts[PART_OF[stage]] ?? null;
    const isCurrent = stage === current;
    return {
      stage,
      label: CASE_STAGE_LABELS[stage],
      reference: record ? (record.reference ?? 'Sin emitir') : null,
      link: record && !isCurrent ? [ROUTES[stage], record.id] : null,
      domain: STAGE_DOMAINS[stage],
      status: record?.status ?? null,
      current: isCurrent,
      others: Math.max(0, parts.others?.[stage] ?? 0),
    };
  });
}

/** Statuses of a quotation version that no longer represent the live proposal. */
const CLOSED_QUOTATION: readonly QuotationStatus[] = ['superseded', 'voided'];

/**
 * The quotation version that represents the case: the accepted one if any, otherwise the most
 * recent live one, otherwise the most recent. `rows` come from `quotation_list`.
 */
export function pickCaseQuotation<
  T extends { status: QuotationStatus; created_at: string; version_number: number },
>(rows: readonly T[]): T | null {
  if (rows.length === 0) {
    return null;
  }
  const accepted = rows.find((row) => row.status === 'accepted');
  if (accepted) {
    return accepted;
  }
  const newestFirst = [...rows].sort(
    (a, b) => b.created_at.localeCompare(a.created_at) || b.version_number - a.version_number,
  );
  return newestFirst.find((row) => !CLOSED_QUOTATION.includes(row.status)) ?? newestFirst[0];
}

/** The pre-reservation that represents a request: the most recent one that is not cancelled. */
export function pickCasePreReservation<
  T extends { status: PreReservationStatus; created_at: string },
>(rows: readonly T[]): T | null {
  if (rows.length === 0) {
    return null;
  }
  const newestFirst = [...rows].sort((a, b) => b.created_at.localeCompare(a.created_at));
  return newestFirst.find((row) => row.status !== 'cancelled') ?? newestFirst[0];
}

/** Quotations that still count as a proposal for the pre-reservation (for the duplicate hint). */
export function liveQuotations<T extends { status: QuotationStatus }>(rows: readonly T[]): T[] {
  return rows.filter((row) => !CLOSED_QUOTATION.includes(row.status));
}
