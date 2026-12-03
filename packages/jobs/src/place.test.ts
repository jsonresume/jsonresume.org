import { describe, expect, it } from 'vitest';
import { placeText } from './place';

describe('placeText', () => {
  it('names each part of a place once', () => {
    expect(placeText('Berlin', 'Berlin', 'DE')).toBe('Berlin, DE');
    expect(placeText('Long Beach', 'CA', 'US')).toBe('Long Beach, CA, US');
    expect(placeText('New York, NY', 'NY', 'US')).toBe('New York, NY, US');
    expect(placeText('Remote (US), Washington DC', 'US', 'US')).toBe(
      'Remote (US), Washington DC'
    );
    expect(placeText('Durham, NC and McLean, VA', null, 'US')).toBe(
      'Durham, NC and McLean, VA, US'
    );
    expect(placeText(null, 'CA', 'US')).toBe('CA, US');
    expect(placeText(null, null, null)).toBeNull();
  });

  it('shows a two-letter country code in capitals, other countries as written', () => {
    expect(placeText('Jalandhar', 'Punjab', 'in')).toBe(
      'Jalandhar, Punjab, IN'
    );
    expect(placeText('Paris', null, 'France')).toBe('Paris, France');
  });
});
