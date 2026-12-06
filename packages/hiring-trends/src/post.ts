import type { CompanyStage, RemoteMix, Sector } from '@repo/api';

/** One job post as the trends read it: parsed facts, no text. */
export interface TrendPost {
  id: number;
  /** The thread's month, "2026-11". */
  month: string;
  /** Whole days after the thread opened that the post was made. */
  day: number;
  /** The company as written, '' when the post names none. */
  company: string;
  remote: string;
  seniority: string;
  /** Annual USD, from numbers the post states. */
  salaryMin: number | null;
  salaryMax: number | null;
  visa: string;
  countryCode: string | null;
  /** Where a remote post is open, as the post says ("US", "Europe"). */
  remoteRegions?: ReadonlyArray<string>;
  /** Skill keys (skillKey), each once. */
  skills: ReadonlyArray<string>;
  /** What the company works on; absent until the post's facts are read. */
  sectors?: ReadonlyArray<Sector>;
  /** How far along the company is, with the sectors. */
  stage?: CompanyStage;
  /** Deleted by its author since: still counted, but its page is gone. */
  removed?: boolean;
}

/** The middle of the stated range, or the one number stated. */
export const payOf = (post: TrendPost): number | null => {
  const { salaryMin: min, salaryMax: max } = post;
  if (min !== null && max !== null) return (min + max) / 2;
  return min ?? max;
};

/** A company compared across months: case and punctuation aside. */
export const companyKey = (name: string) =>
  name
    .toLowerCase()
    .replace(/\b(inc|llc|ltd|gmbh|corp|co)\b\.?/g, '')
    .replace(/[^a-z0-9]+/g, '');

/** The value at quantile q (0..1) of numbers sorted ascending. */
export const quantile = (sorted: ReadonlyArray<number>, q: number): number => {
  if (sorted.length === 0) return 0;
  const at = (sorted.length - 1) * q;
  const low = Math.floor(at);
  const high = Math.ceil(at);
  const a = sorted[low] ?? 0;
  const b = sorted[high] ?? a;
  return Math.round(a + (b - a) * (at - low));
};

/** Median, quartiles and count, or null under `min` numbers. */
export const payStats = (values: ReadonlyArray<number>, min = 10) => {
  if (values.length < min) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return {
    median: quantile(sorted, 0.5),
    p25: quantile(sorted, 0.25),
    p75: quantile(sorted, 0.75),
    n: sorted.length,
  };
};

export const emptyMix = (): { -readonly [K in keyof RemoteMix]: number } => ({
  onsite: 0,
  hybrid: 0,
  region: 0,
  anywhere: 0,
  unspecified: 0,
});

/** Count posts by where the work is. */
export const remoteMix = (posts: ReadonlyArray<TrendPost>): RemoteMix => {
  const mix = emptyMix();
  for (const post of posts) {
    if (post.remote === 'onsite') mix.onsite += 1;
    else if (post.remote === 'hybrid') mix.hybrid += 1;
    else if (post.remote === 'remote_region') mix.region += 1;
    else if (post.remote === 'remote_global') mix.anywhere += 1;
    else mix.unspecified += 1;
  }
  return mix;
};

/** "2026-11" moved by `delta` months. */
export const addMonths = (month: string, delta: number) => {
  const [y, m] = month.split('-').map(Number);
  const index = (y ?? 0) * 12 + ((m ?? 1) - 1) + delta;
  const year = Math.floor(index / 12);
  return `${year}-${String((index % 12) + 1).padStart(2, '0')}`;
};

/** Every month from `from` to `to`, inclusive. */
export const monthRange = (from: string, to: string): string[] => {
  const out: string[] = [];
  for (let m = from; m <= to; m = addMonths(m, 1)) out.push(m);
  return out;
};
