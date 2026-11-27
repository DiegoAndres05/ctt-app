import type { QuotationStatus } from '../../../core/quotations/models/quotation.model';
import {
  buildCaseTrail,
  liveQuotations,
  pickCasePreReservation,
  pickCaseQuotation,
} from './case-trail';

describe('buildCaseTrail', () => {
  it('builds the four stages in order and links every reached stage but the current one', () => {
    const nodes = buildCaseTrail(
      {
        request: { id: 'r1', reference: 'SOL-00007' },
        preReservation: { id: 'p1', reference: 'PRE-00006', status: 'verified' },
        quotation: { id: 'q1', reference: 'COT-00006 v1', status: 'accepted' },
        reservation: { id: 'v1', reference: 'RSV-00006', status: 'confirmed' },
      },
      'quotation',
    );
    expect(nodes.map((node) => node.label)).toEqual([
      'Solicitud',
      'Pre-reserva',
      'Cotización',
      'Reserva',
    ]);
    expect(nodes.map((node) => node.link)).toEqual([
      ['/sales/requests', 'r1'],
      ['/sales/pre-reservations', 'p1'],
      null,
      ['/sales/reservations', 'v1'],
    ]);
    expect(nodes[2].current).toBe(true);
    expect(nodes[0].status).toBeNull();
    expect(nodes[1]).toMatchObject({ domain: 'pre-reservation', status: 'verified' });
  });

  it('leaves unreached stages empty and counts other records', () => {
    const nodes = buildCaseTrail(
      {
        request: { id: 'r1', reference: 'SOL-00009', status: 'in_review' },
        preReservation: { id: 'p1', reference: 'PRE-00010', status: 'pending_verification' },
        others: { 'pre-reservation': 2, quotation: -1 },
      },
      'request',
    );
    expect(nodes[1].others).toBe(2);
    expect(nodes[2]).toMatchObject({ reference: null, link: null, others: 0 });
    expect(nodes[3].reference).toBeNull();
  });

  it('names an unissued quotation instead of showing an empty reference', () => {
    const [, , quotation] = buildCaseTrail(
      { quotation: { id: 'q1', reference: null, status: 'draft' } },
      'pre-reservation',
    );
    expect(quotation.reference).toBe('Sin emitir');
  });
});

describe('pickCaseQuotation', () => {
  const row = (status: QuotationStatus, created_at: string, version_number = 1) => ({
    status,
    created_at,
    version_number,
  });

  it('prefers the accepted version', () => {
    const accepted = row('accepted', '2026-01-01');
    expect(pickCaseQuotation([row('issued', '2026-02-01'), accepted])).toBe(accepted);
  });

  it('otherwise takes the newest live version, skipping superseded and voided', () => {
    const live = row('issued', '2026-01-02', 2);
    expect(
      pickCaseQuotation([row('superseded', '2026-01-01'), live, row('voided', '2026-01-03')]),
    ).toBe(live);
  });

  it('falls back to the newest version when none is live', () => {
    const newest = row('voided', '2026-03-01');
    expect(pickCaseQuotation([row('superseded', '2026-01-01'), newest])).toBe(newest);
    expect(pickCaseQuotation([])).toBeNull();
  });

  it('keeps only live quotations for the duplicate hint', () => {
    expect(
      liveQuotations([
        row('draft', 'a'),
        row('superseded', 'b'),
        row('voided', 'c'),
        row('accepted', 'd'),
      ]).map((item) => item.status),
    ).toEqual(['draft', 'accepted']);
  });
});

describe('pickCasePreReservation', () => {
  it('takes the newest pre-reservation that is not cancelled', () => {
    const rows = [
      { status: 'verified' as const, created_at: '2026-01-01' },
      { status: 'cancelled' as const, created_at: '2026-02-01' },
    ];
    expect(pickCasePreReservation(rows)).toBe(rows[0]);
    expect(pickCasePreReservation([rows[1]])).toBe(rows[1]);
    expect(pickCasePreReservation([])).toBeNull();
  });
});
