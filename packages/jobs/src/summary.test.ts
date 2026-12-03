import { describe, expect, it } from 'vitest';
import { placeOf, titleOf, toSummary } from './summary';
import { posting } from './test/fixtures';

describe('a job as listed', () => {
  it('names a post without a title, rather than showing the placeholder', () => {
    const row = (title: string) => ({
      id: 1,
      posting: posting({ title }),
      postedAt: new Date('2026-11-01T00:00:00Z'),
      months: 1,
    });
    expect(titleOf(posting({ title: 'unspecified' }))).toBe('');
    expect(toSummary(row('')).title).toBe('Open roles');
    expect(toSummary(row(' Staff Engineer ')).title).toBe('Staff Engineer');
  });

  it('names each part of a place once', () => {
    const at = (
      city: string | null,
      region: string | null,
      countryCode: string | null
    ) => placeOf(posting({ city, region, countryCode }));
    expect(at('Berlin', 'Berlin', 'DE')).toBe('Berlin, DE');
    expect(at('Long Beach', 'CA', 'US')).toBe('Long Beach, CA, US');
    expect(at('New York, NY', 'NY', 'US')).toBe('New York, NY, US');
    expect(at('Remote (US), Washington DC', 'US', 'US')).toBe(
      'Remote (US), Washington DC'
    );
    expect(at('Durham, NC and McLean, VA', null, 'US')).toBe(
      'Durham, NC and McLean, VA, US'
    );
    expect(at(null, 'CA', 'US')).toBe('CA, US');
    expect(at(null, null, null)).toBeNull();
  });
});
