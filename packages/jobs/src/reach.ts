import { eligibility, type Placed } from './eligibility';

/**
 * Where most visitors to job pages are (Google landings 12-07..12-13: US
 * 120 of 227, India 46, then Pakistan, the UK, Canada, Nigeria, Germany),
 * plus the rest of the big markets: enough to tell whether two jobs can be
 * taken from the same country.
 */
const PROBES = [
  'US',
  'IN',
  'GB',
  'CA',
  'DE',
  'FR',
  'NL',
  'ES',
  'IT',
  'IE',
  'PL',
  'PT',
  'SE',
  'UA',
  'RO',
  'TR',
  'BR',
  'MX',
  'AR',
  'CO',
  'NG',
  'KE',
  'ZA',
  'EG',
  'PK',
  'ID',
  'PH',
  'SG',
  'JP',
  'AU',
];

const reaches = new WeakMap<object, ReadonlySet<string> | 'anywhere'>();

/**
 * The countries someone can take a job from, among the probes and its own;
 * "anywhere" when it is open worldwide or where can't be told.
 */
export const reachOf = (job: Placed): ReadonlySet<string> | 'anywhere' => {
  const known = reaches.get(job);
  if (known) return known;
  const probes = job.countryCode
    ? [...PROBES, job.countryCode.toUpperCase()]
    : PROBES;
  const read = probes.map((c) => [c, eligibility(job, c)] as const);
  const reach =
    job.remote === 'remote_global' || read.every(([, e]) => e === 'unclear')
      ? 'anywhere'
      : new Set(read.filter(([, e]) => e === 'yes').map(([c]) => c));
  reaches.set(job, reach);
  return reach;
};

/** Whether someone could take both jobs from the same country. */
export const sameReach = (a: Placed, b: Placed) => {
  const [x, y] = [reachOf(a), reachOf(b)];
  return x === 'anywhere' || y === 'anywhere' || [...x].some((c) => y.has(c));
};
