import {
  classifySearchQuery,
  rankSearchResults,
  searchResultRoute,
  type SearchResult,
} from './global-search';

function result(overrides: Partial<SearchResult>): SearchResult {
  return {
    kind: 'reservation',
    id: 'id-1',
    title: 'RSV-00006',
    subtitle: 'Ana Pérez',
    status: 'confirmed',
    ...overrides,
  };
}

describe('classifySearchQuery', () => {
  it('ignores empty and one-letter queries', () => {
    expect(classifySearchQuery('')).toEqual({ type: 'empty' });
    expect(classifySearchQuery('   ')).toEqual({ type: 'empty' });
    expect(classifySearchQuery('a')).toEqual({ type: 'empty' });
  });

  it('reads a prefixed reference in any case and spacing', () => {
    const expected = {
      type: 'reference',
      kinds: ['reservation'],
      pattern: 'RSV-%6%',
      exact: 'RSV-00006',
    };
    expect(classifySearchQuery('RSV-6')).toEqual(expected);
    expect(classifySearchQuery('rsv 6')).toEqual(expected);
    expect(classifySearchQuery(' rsv6 ')).toEqual(expected);
  });

  it('maps every prefix to its record', () => {
    expect(classifySearchQuery('SOL-00008')).toMatchObject({
      kinds: ['request'],
      exact: 'SOL-00008',
    });
    expect(classifySearchQuery('pre-12')).toMatchObject({
      kinds: ['pre-reservation'],
      exact: 'PRE-00012',
    });
    expect(classifySearchQuery('COT')).toMatchObject({
      kinds: ['quotation'],
      pattern: 'COT-%',
      exact: null,
    });
  });

  it('keeps long numbers as typed instead of padding them', () => {
    expect(classifySearchQuery('RSV-123456')).toMatchObject({ exact: 'RSV-123456' });
  });

  it('searches the four kinds of reference for bare digits, even one digit', () => {
    const plan = classifySearchQuery('6');
    expect(plan).toMatchObject({ type: 'reference', pattern: '%-%6%', exact: null });
    expect(plan.type === 'reference' && plan.kinds).toEqual([
      'reservation',
      'quotation',
      'pre-reservation',
      'request',
    ]);
  });

  it('treats other text as a customer name, without filter-breaking characters', () => {
    expect(classifySearchQuery('Ana Pérez')).toEqual({ type: 'name', term: 'Ana Pérez' });
    expect(classifySearchQuery('ana.perez@correo.co')).toEqual({
      type: 'name',
      term: 'ana.perez@correo.co',
    });
    expect(classifySearchQuery('a,(b)*')).toEqual({ type: 'name', term: 'ab' });
    expect(classifySearchQuery('%_')).toEqual({ type: 'empty' });
  });

  it('caps the query at 80 characters', () => {
    const plan = classifySearchQuery('x'.repeat(200));
    expect(plan.type === 'name' && plan.term.length).toBe(80);
  });
});

describe('rankSearchResults', () => {
  it('puts the exact reference first', () => {
    const ranked = rankSearchResults(
      [result({ id: 'a', title: 'RSV-00016' }), result({ id: 'b', title: 'RSV-00006' })],
      'rsv-00006',
      10,
    );
    expect(ranked.map((item) => item.id)).toEqual(['b', 'a']);
  });

  it('keeps one row per reference (the newest version comes first)', () => {
    const ranked = rankSearchResults(
      [
        result({ kind: 'quotation', id: 'v2', title: 'COT-00006' }),
        result({ kind: 'quotation', id: 'v1', title: 'COT-00006' }),
        result({ kind: 'reservation', id: 'r1', title: 'COT-00006' }),
      ],
      null,
      10,
    );
    expect(ranked.map((item) => item.id)).toEqual(['v2', 'r1']);
  });

  it('caps the list', () => {
    const many = Array.from({ length: 15 }, (_, index) =>
      result({ id: `${index}`, title: `RSV-${index}` }),
    );
    expect(rankSearchResults(many, null, 10)).toHaveLength(10);
  });
});

describe('searchResultRoute', () => {
  it('opens the detail screen of each kind', () => {
    expect(searchResultRoute(result({ kind: 'request', id: 'x' }))).toEqual([
      '/sales/requests',
      'x',
    ]);
    expect(searchResultRoute(result({ kind: 'pre-reservation', id: 'x' }))).toEqual([
      '/sales/pre-reservations',
      'x',
    ]);
    expect(searchResultRoute(result({ kind: 'quotation', id: 'x' }))).toEqual([
      '/sales/quotations',
      'x',
    ]);
    expect(searchResultRoute(result({ kind: 'reservation', id: 'x' }))).toEqual([
      '/sales/reservations',
      'x',
    ]);
    expect(searchResultRoute(result({ kind: 'customer', id: 'x' }))).toEqual([
      '/sales/customers',
      'x',
    ]);
  });
});
