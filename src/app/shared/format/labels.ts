import type { ChargeType } from '../../core/catalog/models/pricing.model';

const quantityFormatter = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 2 });

/** A plain quantity (people, nights, units) with Spanish separators: `1.250`, `2,5`. */
export function formatQuantity(value: unknown): string {
  const number = typeof value === 'string' ? Number(value) : value;
  return typeof number === 'number' && Number.isFinite(number)
    ? quantityFormatter.format(number)
    : '—';
}

export const CHARGE_TYPE_LABELS: Record<ChargeType, string> = {
  per_person: 'Por persona',
  per_night: 'Por noche',
  per_group: 'Por grupo',
};

const CHARGE_BASIS_UNITS: Record<ChargeType, [singular: string, plural: string]> = {
  per_person: ['persona', 'personas'],
  per_night: ['noche', 'noches'],
  per_group: ['unidad', 'unidades'],
};

/**
 * `charge_basis` is the quantity the unit price is multiplied by (people for per-person,
 * nights × units for per-night, units for per-group). Shown as «× 3 personas», never as the
 * raw column name.
 */
export function chargeBasisLabel(
  chargeType: ChargeType | null | undefined,
  basis: unknown,
): string {
  const quantity = formatQuantity(basis);
  if (!chargeType || !(chargeType in CHARGE_BASIS_UNITS)) {
    return `× ${quantity}`;
  }
  const [singular, plural] = CHARGE_BASIS_UNITS[chargeType];
  return `× ${quantity} ${Number(basis) === 1 ? singular : plural}`;
}

const hoursFormatter = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 1 });

/**
 * A duration the server measured in hours, in words a person scans: `45 min`, `6,5 h`,
 * `35 días` (from two days on). Empty values render `—`.
 */
export function formatHours(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) {
    return '—';
  }
  if (value < 1) {
    const minutes = Math.round(value * 60);
    // A measured but sub-minute average reads as «< 1 min», never as a misleading «0 min».
    return minutes === 0 && value > 0 ? '< 1 min' : `${minutes} min`;
  }
  if (value < 48) {
    return `${hoursFormatter.format(value)} h`;
  }
  const days = Math.round(value / 24);
  return `${days} días`;
}

/** `1 adulto`, `2 adultos`, `0 niños`: the count with the singular only for exactly one. */
export function pluralize(count: number, singular: string, plural: string): string {
  return `${formatQuantity(count)} ${count === 1 ? singular : plural}`;
}

/** Party size as people read it: `1 adulto`, `2 adultos · 1 niño` (children only when any). */
export function formatParty(adults: number, children: number): string {
  const grown = pluralize(adults, 'adulto', 'adultos');
  return children > 0 ? `${grown} · ${pluralize(children, 'niño', 'niños')}` : grown;
}
