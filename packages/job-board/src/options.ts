import { sectorLabels } from '@repo/api';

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
