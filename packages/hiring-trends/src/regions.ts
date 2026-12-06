import { eligibility } from '@repo/jobs/eligibility';

/**
 * Whether a remote post limited to these regions ("US", "Europe", "LATAM",
 * "Worldwide") is open to someone in the country with this ISO code: as
 * job matching and the board's "Open to people in" read it, so the trends'
 * counts and the board's lists agree. "non-US" is everywhere but the US.
 */
export function openIn(regions: ReadonlyArray<string>, code: string): boolean {
  if (regions.some((r) => r.trim().toLowerCase() === 'non-us'))
    return code !== 'US';
  return (
    eligibility({ remote: 'remote_region', remoteRegions: regions }, code) ===
    'yes'
  );
}
