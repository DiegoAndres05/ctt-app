import {
  CHARGE_TYPE_LABELS,
  chargeBasisLabel,
  formatHours,
  formatParty,
  formatQuantity,
  pluralize,
} from './labels';

describe('presentation labels', () => {
  it('labels every charge type in Spanish', () => {
    expect(CHARGE_TYPE_LABELS).toEqual({
      per_person: 'Por persona',
      per_night: 'Por noche',
      per_group: 'Por grupo',
    });
  });

  it('turns charge_basis into a readable multiplier, never the raw column', () => {
    expect(chargeBasisLabel('per_person', 3)).toBe('× 3 personas');
    expect(chargeBasisLabel('per_person', 1)).toBe('× 1 persona');
    expect(chargeBasisLabel('per_night', 6)).toBe('× 6 noches');
    expect(chargeBasisLabel('per_group', 2)).toBe('× 2 unidades');
    expect(chargeBasisLabel(null, 2.5)).toBe('× 2,5');
  });

  it('formats quantities with Spanish separators', () => {
    expect(formatQuantity(1250)).toBe('1.250');
    expect(formatQuantity(19)).toBe('19');
    expect(formatQuantity('2.5')).toBe('2,5');
    expect(formatQuantity(null)).toBe('—');
  });

  it('formats measured hours as minutes, hours or days', () => {
    expect(formatHours(0.01)).toBe('1 min');
    expect(formatHours(0.004)).toBe('< 1 min');
    expect(formatHours(0)).toBe('0 min');
    expect(formatHours(6.54)).toBe('6,5 h');
    expect(formatHours(850.2)).toBe('35 días');
    expect(formatHours(null)).toBe('—');
  });

  it('pluralizes counts with the singular only for exactly one', () => {
    expect(pluralize(1, 'adulto', 'adultos')).toBe('1 adulto');
    expect(pluralize(0, 'niño', 'niños')).toBe('0 niños');
    expect(pluralize(2, 'solicitud', 'solicitudes')).toBe('2 solicitudes');
    expect(pluralize(1500, 'viajero', 'viajeros')).toBe('1.500 viajeros');
  });

  it('describes the party size, children only when there are any', () => {
    expect(formatParty(1, 0)).toBe('1 adulto');
    expect(formatParty(2, 1)).toBe('2 adultos · 1 niño');
    expect(formatParty(1, 3)).toBe('1 adulto · 3 niños');
  });
});
