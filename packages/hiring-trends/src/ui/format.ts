import type { RemoteMix } from '@repo/api';

const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

/** "2026-11" → "Nov 2026". */
export const monthLabel = (month: string) => {
  const [y, m] = month.split('-');
  return `${MONTHS[Number(m) - 1] ?? ''} ${y ?? ''}`.trim();
};

/** "2026-11-01" → "Nov 2026", for charts keyed by day. */
export const monthOfDate = (date: string) => monthLabel(date.slice(0, 7));

/** 0.247 → "25%"; under 1% keeps a decimal. */
export const percent = (share: number) => {
  const p = share * 100;
  return `${p > 0 && p < 1 ? p.toFixed(1) : Math.round(p)}%`;
};

/** A percentage already scaled (24.2), as "24.2%", free of float noise. */
export const percentValue = (v: number) => `${Math.round(v * 10) / 10}%`;

/** "2026-11" → "Nov ’26", for axes with many months. */
export const monthShort = (month: string) => {
  const [y, m] = month.split('-');
  return `${MONTHS[Number(m) - 1] ?? ''} ’${(y ?? '').slice(2)}`;
};

/** A change in share as percentage points: "+4 pts". */
export const points = (now: number, before: number) => {
  const d = Math.round((now - before) * 100);
  return `${d > 0 ? '+' : d < 0 ? '−' : '±'}${Math.abs(d)} pts`;
};

/** 140000 → "$140k". */
export const usd = (n: number) => `$${Math.round(n / 1000)}k`;

export const remoteLabels: Record<keyof RemoteMix, string> = {
  onsite: 'On-site',
  hybrid: 'Hybrid',
  region: 'Remote, within a region',
  anywhere: 'Remote, anywhere',
  unspecified: 'Not stated',
};

export const seniorityLabels: Record<string, string> = {
  intern: 'Intern',
  junior: 'Junior',
  mid: 'Mid-level',
  senior: 'Senior',
  staff_plus: 'Staff+',
  lead_management: 'Lead / manager',
};

/** Posts that say where the work is: the base for remote shares. */
export const stated = (mix: RemoteMix) =>
  mix.onsite + mix.hybrid + mix.region + mix.anywhere;

export { countryName } from '../slug';

/**
 * "45% more than usual by this day": a month in progress's seekers against
 * the months before by the same day (both counted from the posts read).
 */
export const againstUsual = (pace: { now: number; usual: number }) => {
  const d = Math.round(((pace.now - pace.usual) / pace.usual) * 100);
  if (Math.abs(d) < 5) return 'about as many as usual by this day';
  return `${Math.abs(d)}% ${d > 0 ? 'more' : 'fewer'} than usual by this day`;
};
