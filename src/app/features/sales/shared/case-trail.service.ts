import { Injectable, inject } from '@angular/core';
import { customerDisplayName } from '../../../core/customers/models/customer.model';
import type { PreReservationListRow } from '../../../core/pre-reservations/models/pre-reservation.model';
import { PreReservationService } from '../../../core/pre-reservations/services/pre-reservation.service';
import type { QuotationListRow } from '../../../core/quotations/models/quotation.model';
import { QuotationService } from '../../../core/quotations/services/quotation.service';
import { ReservationService } from '../../../core/reservations/services/reservation.service';
import {
  pickCasePreReservation,
  pickCaseQuotation,
  type CaseParts,
  type CaseRecord,
} from './case-trail';

export interface CaseCustomer {
  id: string;
  name: string;
}

export interface LoadedCase {
  parts: CaseParts;
  customer: CaseCustomer | null;
}

/**
 * Reads the rest of a commercial case from the page's own record, only through the list views
 * the screens already use (`pre_reservation_list`, `quotation_list`, `reservation_list`), so
 * Row Level Security applies as everywhere else. Each read is secondary: a failure leaves the
 * stage empty instead of breaking the detail page.
 */
@Injectable({ providedIn: 'root' })
export class CaseTrailService {
  private readonly preReservations = inject(PreReservationService);
  private readonly quotations = inject(QuotationService);
  private readonly reservations = inject(ReservationService);

  /** From a reservation: its quotation version → pre-reservation → request. */
  async fromReservation(reservation: {
    version_id: string;
    reference: string;
    status: string;
    quotation_version_id: string;
  }): Promise<LoadedCase> {
    const quotation = await quiet(() =>
      this.quotations.getListRow(reservation.quotation_version_id),
    );
    const preReservation = quotation
      ? await quiet(() => this.preReservations.getListRow(quotation.pre_reservation_id))
      : null;
    return {
      parts: {
        request: preReservation ? requestOf(preReservation) : null,
        preReservation: preReservation ? preReservationRecord(preReservation) : null,
        quotation: quotation ? quotationRecord(quotation) : null,
        reservation: {
          id: reservation.version_id,
          reference: reservation.reference,
          status: reservation.status,
        },
      },
      customer: quotation ? customerOf(quotation) : null,
    };
  }

  /** From a quotation version: its pre-reservation → request, plus the reservation if known. */
  async fromQuotation(
    versionId: string,
    reservation: { version_id: string; reference: string } | null,
  ): Promise<LoadedCase> {
    const quotation = await quiet(() => this.quotations.getListRow(versionId));
    const preReservation = quotation
      ? await quiet(() => this.preReservations.getListRow(quotation.pre_reservation_id))
      : null;
    return {
      parts: {
        request: preReservation ? requestOf(preReservation) : null,
        preReservation: preReservation ? preReservationRecord(preReservation) : null,
        quotation: quotation ? quotationRecord(quotation) : { id: versionId, reference: null },
        reservation: reservation
          ? { id: reservation.version_id, reference: reservation.reference }
          : null,
      },
      customer: quotation ? customerOf(quotation) : null,
    };
  }

  /** From a pre-reservation: its quotations (already read by the page) → reservation. */
  async fromPreReservation(
    preReservation: CaseRecord,
    request: CaseRecord | null,
    quotations: readonly QuotationListRow[],
  ): Promise<LoadedCase> {
    const quotation = pickCaseQuotation(quotations);
    const reservation = quotation ? await this.reservationOf(quotation.version_id) : null;
    return {
      parts: {
        request,
        preReservation,
        quotation: quotation ? quotationRecord(quotation) : null,
        reservation,
        others: { quotation: countFamilies(quotations) - (quotation ? 1 : 0) },
      },
      customer: null,
    };
  }

  /** From a request: its pre-reservations (already read by the page) → quotation → reservation. */
  async fromRequest(
    request: CaseRecord,
    preReservations: readonly PreReservationListRow[],
  ): Promise<LoadedCase> {
    const preReservation = pickCasePreReservation(preReservations);
    const quotations = preReservation
      ? ((await quiet(() => this.quotations.listForPreReservation(preReservation.id))) ?? [])
      : [];
    const quotation = pickCaseQuotation(quotations);
    const reservation = quotation ? await this.reservationOf(quotation.version_id) : null;
    return {
      parts: {
        request,
        preReservation: preReservation ? preReservationRecord(preReservation) : null,
        quotation: quotation ? quotationRecord(quotation) : null,
        reservation,
        others: {
          'pre-reservation': preReservations.length - (preReservation ? 1 : 0),
          quotation: countFamilies(quotations) - (quotation ? 1 : 0),
        },
      },
      customer: null,
    };
  }

  private async reservationOf(quotationVersionId: string): Promise<CaseRecord | null> {
    const rows = await quiet(() =>
      this.reservations.listForQuotationVersions([quotationVersionId]),
    );
    const latest = rows?.[0];
    return latest
      ? { id: latest.version_id, reference: latest.reference, status: latest.status }
      : null;
  }
}

async function quiet<T>(read: () => Promise<T>): Promise<T | null> {
  try {
    return await read();
  } catch {
    return null;
  }
}

/** Versions of one family are one proposal: «+N más» counts other families only. */
function countFamilies(rows: readonly QuotationListRow[]): number {
  return new Set(rows.map((row) => row.family_id)).size;
}

function requestOf(row: PreReservationListRow): CaseRecord {
  return { id: row.request_id, reference: row.request_reference };
}

function preReservationRecord(row: PreReservationListRow): CaseRecord {
  return { id: row.id, reference: row.reference, status: row.status };
}

function quotationRecord(row: QuotationListRow): CaseRecord {
  const reference = row.reference ? `${row.reference} v${row.version_number}` : null;
  return { id: row.version_id, reference, status: row.status };
}

function customerOf(row: QuotationListRow): CaseCustomer {
  return {
    id: row.customer_id,
    name: customerDisplayName({
      first_name: row.customer_first_name,
      last_name: row.customer_last_name,
      is_anonymized: row.customer_is_anonymized,
    }),
  };
}
