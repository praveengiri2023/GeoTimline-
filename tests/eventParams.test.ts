import { describe, expect, it } from 'vitest';
import { parseEventParams } from '@/lib/eventParams';

const parse = (query: string) => parseEventParams(new URLSearchParams(query));

describe('parseEventParams', () => {
  it('accepts no parameters', () => {
    expect(parse('')).toEqual({ ok: true, filters: {} });
  });

  it('parses a full valid query', () => {
    expect(parse('from=1947&to=1960&region=Asia&category=politics&india=1&importance=major&q=nehru')).toEqual({
      ok: true,
      filters: {
        minYear: 1947,
        maxYear: 1960,
        region: 'Asia',
        category: 'politics',
        indiaOnly: true,
        importance: 'major',
        search: 'nehru',
      },
    });
  });

  it('treats year as an upper bound', () => {
    expect(parse('year=1945')).toEqual({ ok: true, filters: { maxYear: 1945 } });
  });

  it('defaults a missing from or to', () => {
    expect(parse('to=1950')).toEqual({ ok: true, filters: { minYear: 1900, maxYear: 1950 } });
    expect(parse('from=1990')).toEqual({ ok: true, filters: { minYear: 1990, maxYear: 1999 } });
  });

  it.each(['year=1899', 'year=2000', 'year=19.5', 'year=abc', 'year='])('rejects %s', (q) => {
    expect(parse(q)).toEqual({ ok: false, error: 'year must be an integer between 1900 and 1999' });
  });

  it.each(['from=1960&to=1950', 'from=1800', 'to=2001', 'from=x'])('rejects range %s', (q) => {
    expect(parse(q).ok).toBe(false);
  });

  it('rejects unknown region, category and importance', () => {
    expect(parse('region=Mars')).toMatchObject({ ok: false, error: expect.stringContaining('region must be one of') });
    expect(parse('category=sport')).toMatchObject({ ok: false, error: expect.stringContaining('category must be one of') });
    expect(parse('importance=huge')).toEqual({ ok: false, error: 'importance must be major, minor or all' });
  });

  it('treats All and all as no filter', () => {
    expect(parse('region=All&category=All&importance=all')).toEqual({ ok: true, filters: {} });
  });

  it('ignores india values other than 1 or true', () => {
    expect(parse('india=0')).toEqual({ ok: true, filters: {} });
    expect(parse('india=true')).toEqual({ ok: true, filters: { indiaOnly: true } });
  });

  it('caps search text at 100 characters', () => {
    const result = parse(`q=${'a'.repeat(500)}`);
    expect(result.ok && result.filters.search?.length).toBe(100);
  });
});
