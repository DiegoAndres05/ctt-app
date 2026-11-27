/**
 * Plain-text service order for a provider, built from the `reservation_provider_order_text`
 * RPC payload (service, dates, quantity and passengers; never sale prices).
 *
 * The RPC returns JSON; operators paste this text into WhatsApp or e-mail, so it must read
 * as a message, not as an object.
 */
export interface ProviderOrderPayload {
  item_label?: unknown;
  start_date?: unknown;
  end_date?: unknown;
  quantity?: unknown;
  passengers?: unknown;
}

interface OrderPassenger {
  first_name?: unknown;
  last_name?: unknown;
  special_requirements?: unknown;
}

export function formatProviderOrder(payload: ProviderOrderPayload, reference?: string): string {
  const lines: string[] = [];
  lines.push(reference ? `Orden de servicio · ${reference}` : 'Orden de servicio');
  lines.push('');
  lines.push(`Servicio: ${text(payload.item_label) || '—'}`);

  const start = formatDate(payload.start_date);
  const end = formatDate(payload.end_date);
  if (start && end && end !== start) {
    lines.push(`Fechas: ${start} al ${end}`);
  } else if (start) {
    lines.push(`Fecha: ${start}`);
  }

  const quantity = Number(payload.quantity);
  if (Number.isFinite(quantity) && quantity > 0) {
    lines.push(`Cantidad: ${quantity}`);
  }

  const passengers = Array.isArray(payload.passengers)
    ? (payload.passengers as OrderPassenger[])
    : [];
  if (passengers.length > 0) {
    lines.push('');
    lines.push(`Pasajeros (${passengers.length}):`);
    passengers.forEach((pax, index) => {
      const name = [text(pax.first_name), text(pax.last_name)].filter(Boolean).join(' ') || '—';
      const needs = text(pax.special_requirements);
      lines.push(`${index + 1}. ${name}${needs ? ` · Requerimientos: ${needs}` : ''}`);
    });
  }

  return lines.join('\n');
}

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

/** `YYYY-MM-DD` → `DD/MM/YYYY` (the day-first format of the market), without time zones. */
function formatDate(value: unknown): string {
  const raw = text(value);
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(raw);
  return match ? `${match[3]}/${match[2]}/${match[1]}` : raw;
}
