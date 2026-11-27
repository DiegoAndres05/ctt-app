import { describe, expect, it } from 'vitest';
import { formatProviderOrder } from './provider-order-text';

describe('formatProviderOrder', () => {
  it('builds a readable message with dates, quantity and passengers', () => {
    const message = formatProviderOrder(
      {
        item_label: 'Tour Islas del Rosario',
        start_date: '2026-12-10',
        end_date: '2026-12-12',
        quantity: 2,
        passengers: [
          { first_name: 'Ana', last_name: 'Pérez', special_requirements: 'Vegetariana' },
          { first_name: 'Luis', last_name: 'Gómez', special_requirements: null },
        ],
      },
      'RSV-00006',
    );

    expect(message).toBe(
      [
        'Orden de servicio · RSV-00006',
        '',
        'Servicio: Tour Islas del Rosario',
        'Fechas: 10/12/2026 al 12/12/2026',
        'Cantidad: 2',
        '',
        'Pasajeros (2):',
        '1. Ana Pérez · Requerimientos: Vegetariana',
        '2. Luis Gómez',
      ].join('\n'),
    );
  });

  it('uses a single date when there is no end date', () => {
    const message = formatProviderOrder({ item_label: 'Traslado', start_date: '2026-12-10' });
    expect(message).toContain('Fecha: 10/12/2026');
    expect(message).not.toContain('Fechas:');
  });

  it('never prints JSON', () => {
    const message = formatProviderOrder({ item_label: 'Traslado', passengers: [] });
    expect(message).not.toMatch(/[{}]/);
  });
});
