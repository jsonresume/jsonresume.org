import { describe, expect, it } from 'vitest';
import { countryCodeOf, regionCountries } from './regions';

describe('regionCountries', () => {
  it('reads codes, names and regions as countries, each once', () => {
    expect(regionCountries(['US', 'Canada'])).toEqual(['US', 'CA']);
    expect(regionCountries(['UK', 'United States'])).toEqual(['GB', 'US']);
    expect(regionCountries(['North America', 'US'])).toEqual([
      'US',
      'CA',
      'MX',
    ]);
    expect(regionCountries(['EU'])).toContain('DE');
    expect(regionCountries(['EU'])).not.toContain('GB');
    expect(regionCountries(['Europe'])).toContain('GB');
  });

  it('says everywhere for anywhere, and places nothing it cannot', () => {
    expect(regionCountries(['US', 'Worldwide'])).toBe('everywhere');
    expect(regionCountries(['GMT-8 to GMT+2', 'London'])).toEqual([]);
  });

  it('knows countries, not the runtime’s other codes', () => {
    expect(countryCodeOf('CA')).toBe('CA');
    expect(countryCodeOf('ZZ')).toBeUndefined();
    expect(countryCodeOf('EU')).toBeUndefined();
  });
});
