import { sectorLabels } from '@repo/api';
import type { JobFilters } from './filters';
import { seniorityLabels } from './format';

/**
 * Countries the board's "Open to people in" filter offers: where people
 * posting in "Who wants to be hired?" live most, and where jobs are based.
 */
const CODES =
  'US CA MX BR AR CO CL GB IE DE FR ES PT IT NL BE CH AT SE NO DK FI PL RO UA GE TR IL AE EG MA NG KE ZA IN PK BD SG PH ID VN JP KR AU NZ'.split(
    ' '
  );

const names = new Intl.DisplayNames(['en'], { type: 'region' });

/** The options, by name: { value: "IN", label: "India" }. */
export const countryOptions = CODES.map((code) => ({
  value: code,
  label: names.of(code) ?? code,
})).sort((a, b) => a.label.localeCompare(b.label, 'en'));

/** The industries the "Industry" filter offers, by name. */
export const industryOptions = Object.entries(sectorLabels)
  .map(([value, label]) => ({ value, label }))
  .sort((a, b) => a.label.localeCompare(b.label, 'en'));

export const whereOptions = [
  { value: 'remote', label: 'Remote' },
  { value: 'anywhere', label: 'Remote, anywhere' },
  { value: 'onsite', label: 'On-site or hybrid' },
];

export const levelOptions = Object.entries(seniorityLabels)
  .filter(([, label]) => label)
  .map(([value, label]) => ({ value, label }));

export const payOptions = [80, 100, 150, 200, 250].map((k) => ({
  value: String(k * 1000),
  label: `$${k}k+`,
}));

export const labelOf = (
  options: ReadonlyArray<{ value: string; label: string }>,
  value: string | null
) => options.find((o) => o.value === value)?.label ?? value ?? '';

/** A filter in use, named as its chip names it: “rust”, Remote, Open to India. */
export const filterLabel = (key: keyof JobFilters, f: JobFilters): string => {
  switch (key) {
    case 'query':
      return `“${f.query}”`;
    case 'where':
      return labelOf(whereOptions, f.where);
    case 'seniority':
      return labelOf(levelOptions, f.seniority);
    case 'minSalary':
      return labelOf(
        payOptions,
        f.minSalary === null ? null : `${f.minSalary}`
      );
    case 'openTo':
      return `Open to ${labelOf(countryOptions, f.openTo)}`;
    case 'industry':
      return labelOf(industryOptions, f.industry);
  }
};
