import { describe, expect, it } from 'vitest';
import { locationsFor } from './locations.ts';

const location = { city: 'Bangkok', countryCode: 'TH' };
const resume = {
  basics: { location },
  work: [{ location }, { location: 'Remote' }],
  education: [{ location }],
  volunteer: [{ location }],
};
const render = () => '';

describe('locationsFor', () => {
  it('gives a theme that opts in the location objects', () => {
    const theme = { render, supportsStructuredLocations: true };
    expect(locationsFor(theme, resume)).toEqual(resume);
  });

  it.each([
    ['exports nothing', { render }],
    [
      'exports a truthy non-true value',
      { render, supportsStructuredLocations: 'yes' },
    ],
  ])('gives strings to a theme that %s', (_case, theme) => {
    expect(locationsFor(theme, resume)).toEqual({
      basics: { location },
      work: [{ location: 'Bangkok, TH' }, { location: 'Remote' }],
      education: [{ location: 'Bangkok, TH' }],
      volunteer: [{ location: 'Bangkok, TH' }],
    });
  });
});
