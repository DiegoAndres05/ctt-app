import { publicQuotationUrl, quotationShareMessage, whatsappShareUrl } from './quotation-delivery';

describe('quotation delivery (B-20)', () => {
  const link = publicQuotationUrl('https://panel.example', 'tok_123-abc');

  it('builds the public proposal link', () => {
    expect(link).toBe('https://panel.example/q/tok_123-abc');
  });

  it('appends the link to the server text on its own line, as «Copiar para WhatsApp» did', () => {
    expect(quotationShareMessage('Hola Sofía\nCOT-00006 · Total $ 3.601.900', link)).toBe(
      'Hola Sofía\nCOT-00006 · Total $ 3.601.900\nDetalle: https://panel.example/q/tok_123-abc',
    );
  });

  it('still carries the link when the server text is missing', () => {
    expect(quotationShareMessage('  ', link)).toBe('Detalle: https://panel.example/q/tok_123-abc');
  });

  it('opens WhatsApp with the message prefilled and no recipient', () => {
    const url = whatsappShareUrl(
      'Hola Sofía\nTotal: $ 1.000 & más?\nDetalle: https://x.co/q/a?b=1',
    );
    expect(url.startsWith('https://wa.me/?text=')).toBe(true);
    expect(url).not.toContain('\n');
    expect(url).not.toMatch(/wa\.me\/\d/);
    expect(decodeURIComponent(url.slice('https://wa.me/?text='.length))).toBe(
      'Hola Sofía\nTotal: $ 1.000 & más?\nDetalle: https://x.co/q/a?b=1',
    );
  });
});
