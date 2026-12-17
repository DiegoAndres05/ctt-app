import { emptyPublicDraft } from './listing-draft';
import { initialStatusChoice, publishGates } from './publish-gates';

describe('initialStatusChoice', () => {
  it('starts a draft product on «Activo», the step that unlocks publishing', () => {
    expect(initialStatusChoice('draft')).toBe('active');
  });

  it('keeps an active product on «Activo»', () => {
    expect(initialStatusChoice('active')).toBe('active');
  });

  it('keeps an inactive product on «Inactivo»', () => {
    expect(initialStatusChoice('inactive')).toBe('inactive');
  });

  it('starts on «Activo» before the product loads', () => {
    expect(initialStatusChoice(null)).toBe('active');
    expect(initialStatusChoice(undefined)).toBe('active');
  });
});

describe('publishGates active gate', () => {
  const gate = (productStatus: 'draft' | 'active' | 'inactive') =>
    publishGates({
      productStatus,
      hasTariff: true,
      hasCover: true,
      draft: emptyPublicDraft('catalog'),
    }).find((item) => item.id === 'active')!;

  it('tells how to activate a product that is not active', () => {
    expect(gate('draft').ok).toBe(false);
    expect(gate('draft').hint).toContain('Actualizar estado');
    expect(gate('inactive').ok).toBe(false);
  });

  it('passes for an active product', () => {
    expect(gate('active').ok).toBe(true);
  });
});
