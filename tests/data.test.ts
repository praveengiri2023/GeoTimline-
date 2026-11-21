import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { sanitize, validateEvent } from '@/lib/data';

const validEvent = {
  id: 'salt-march',
  title: 'Salt March',
  year: 1930,
  dateString: '12 March 1930',
  lat: 21.7,
  lng: 72.9,
  country: 'India',
  region: 'Asia',
  category: 'politics',
  isMajor: true,
  indiaRelated: true,
  shortSummary: 'Gandhi walks to Dandi to make salt.',
  kidStory: 'A long walk to the sea.',
  titleHi: 'नमक सत्याग्रह',
  kidStoryHi: 'समुद्र तक लंबी यात्रा।',
  fullDescription: 'A non-violent protest against the British salt tax.',
  wikipediaTitle: 'Salt March',
};

describe('validateEvent', () => {
  it('accepts a valid event', () => {
    expect(validateEvent(validEvent)).toEqual([]);
  });

  it('rejects non-objects', () => {
    expect(validateEvent(null)).toEqual(['not an object']);
    expect(validateEvent('event')).toEqual(['not an object']);
  });

  it('enforces the 20th century', () => {
    expect(validateEvent({ ...validEvent, year: 1899 })).toContain(
      'year must be between 1900 and 1999 (20th century only)'
    );
    expect(validateEvent({ ...validEvent, year: 1950.5 })).toContain('year must be an integer');
  });

  it('checks coordinates, enums and the summary length', () => {
    const errors = validateEvent({
      ...validEvent,
      lat: 91,
      lng: -181,
      region: 'Mars',
      category: 'sport',
      shortSummary: 'x'.repeat(500),
    });
    expect(errors).toEqual(
      expect.arrayContaining([
        'lat must be between -90 and 90',
        'lng must be between -180 and 180',
        expect.stringContaining('region must be one of'),
        expect.stringContaining('category must be one of'),
        expect.stringContaining('shortSummary exceeds'),
      ])
    );
  });
});

describe('sanitize', () => {
  it('drops invalid and duplicate events and sorts by year', () => {
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {});
    const later = { ...validEvent, id: 'later', year: 1991 };
    const earlier = { ...validEvent, id: 'earlier', year: 1905 };
    const result = sanitize([later, { ...validEvent, year: 3000 }, earlier, { ...earlier }], 'test');
    expect(result.map((e) => e.id)).toEqual(['earlier', 'later']);
    quiet.mockRestore();
  });

  it('fills in fields that older data files lack', () => {
    const { indiaRelated: _i, kidStory: _k, titleHi: _t, kidStoryHi: _h, ...old } = validEvent;
    const [event] = sanitize([old], 'test');
    expect(event).toMatchObject({ indiaRelated: false, kidStory: '', titleHi: '', kidStoryHi: '' });
  });

  it('throws when the input is not an array or nothing is valid', () => {
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => sanitize({}, 'test')).toThrow('expected an array');
    expect(() => sanitize([{ id: 'x' }], 'test')).toThrow('failed validation');
    quiet.mockRestore();
  });

  it('accepts every event in the shipped static data', () => {
    const data: unknown = JSON.parse(readFileSync('public/data/events.json', 'utf8'));
    const events = sanitize(data, 'static');
    expect(events).toHaveLength(162);
    expect(events.filter((e) => e.indiaRelated)).toHaveLength(100);
  });
});
