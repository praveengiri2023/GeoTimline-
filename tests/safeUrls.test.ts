import { describe, expect, it } from 'vitest';
import { safeWikimediaImageUrl, safeWikipediaPageUrl } from '@/lib/safeUrls';

describe('safeWikimediaImageUrl', () => {
  it.each([
    'https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/Salt_March.jpg/320px-Salt_March.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ab/Salt_March.jpg/330px-Salt_March.jpg?utm_source=en.wikipedia.org',
  ])('accepts %s', (url) => {
    expect(safeWikimediaImageUrl(url)).toBe(url);
  });

  it.each([
    'https://wikimedia.org/x.jpg',
    'https://commons.wikimedia.org/x.jpg',
    'http://upload.wikimedia.org/x.jpg',
    'https://evil.example/x.jpg',
    'https://upload.wikimedia.org.evil.example/x.jpg',
    'https://user:pw@upload.wikimedia.org/x.jpg',
    'https://upload.wikimedia.org:8443/x.jpg',
    'javascript:alert(1)',
    'data:image/svg+xml,<svg/>',
    '//upload.wikimedia.org/x.jpg',
    'not a url',
    '',
  ])('rejects %s', (url) => {
    expect(safeWikimediaImageUrl(url)).toBeNull();
  });

  it('rejects non-strings', () => {
    expect(safeWikimediaImageUrl(undefined)).toBeNull();
    expect(safeWikimediaImageUrl(42)).toBeNull();
    expect(safeWikimediaImageUrl({ href: 'https://upload.wikimedia.org/x.jpg' })).toBeNull();
  });
});

describe('safeWikipediaPageUrl', () => {
  it('accepts https pages on en.wikipedia.org', () => {
    const url = 'https://en.wikipedia.org/wiki/Salt_March';
    expect(safeWikipediaPageUrl(url)).toBe(url);
  });

  it.each([
    'http://en.wikipedia.org/wiki/Salt_March',
    'https://hi.wikipedia.org/wiki/x',
    'https://en.wikipedia.org.evil.example/wiki/x',
    'https://evil.example/https://en.wikipedia.org/',
    'javascript:alert(1)//https://en.wikipedia.org/',
    'https://user@en.wikipedia.org/wiki/x',
    '',
  ])('rejects %s', (url) => {
    expect(safeWikipediaPageUrl(url)).toBeNull();
  });

  it('rejects non-strings', () => {
    expect(safeWikipediaPageUrl(null)).toBeNull();
  });
});
