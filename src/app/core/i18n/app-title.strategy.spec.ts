import { APP_NAME, composeTitle } from './app-title.strategy';

describe('composeTitle', () => {
  it('appends the product name to the route title', () => {
    expect(composeTitle('Reservas')).toBe(`Reservas · ${APP_NAME}`);
    expect(composeTitle('Reservas')).toBe('Reservas · CTTAdmin');
  });

  it('falls back to the product name when the route has no title', () => {
    expect(composeTitle(undefined)).toBe('CTTAdmin');
    expect(composeTitle('  ')).toBe('CTTAdmin');
  });

  it('omits the internal product name on the traveller pages', () => {
    expect(composeTitle('Propuesta de viaje', false)).toBe('Propuesta de viaje');
  });
});
