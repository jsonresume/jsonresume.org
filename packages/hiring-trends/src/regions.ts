import { countryCodeOf, EVERYWHERE, REGIONS } from '@repo/jobs/regions';
import { countryOf } from './seekers/countries';

/**
 * Whether a remote post limited to these regions ("US", "Europe", "LATAM",
 * "Worldwide") is open to someone in the country with this ISO code.
 * Regions it can't place (time zones, cities) open it to no one.
 */
export function openIn(regions: ReadonlyArray<string>, code: string): boolean {
  return regions.some((region) => {
    const lower = region.trim().toLowerCase();
    if (EVERYWHERE.has(lower)) return true;
    if (lower === 'non-us') return code !== 'US';
    const countries = REGIONS.get(lower);
    if (countries) return countries.includes(code);
    return (countryCodeOf(region) ?? countryOf(region.trim())) === code;
  });
}
