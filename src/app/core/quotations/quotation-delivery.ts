/**
 * Delivery of an issued proposal (audit B-20): the same text «Copiar para WhatsApp» always
 * copied — the server-built body plus a `Detalle:` line with the public link — and a
 * `wa.me` link that only opens WhatsApp with that text ready. Nothing is ever sent by the panel:
 * the agent chooses the chat and presses send in WhatsApp.
 */

/** Public proposal link (`/q/<token>`). */
export function publicQuotationUrl(origin: string, token: string): string {
  return `${origin}/q/${token}`;
}

/** Body of the WhatsApp message: the server text, then the link on its own line. */
export function quotationShareMessage(body: string, link: string): string {
  const text = body.trim();
  return text ? `${text}\nDetalle: ${link}` : `Detalle: ${link}`;
}

/**
 * Click-to-chat link with the message prefilled and no recipient: WhatsApp asks which chat to
 * use. `encodeURIComponent` keeps line breaks, accents and the `?`/`&` of the link intact.
 */
export function whatsappShareUrl(message: string): string {
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}
