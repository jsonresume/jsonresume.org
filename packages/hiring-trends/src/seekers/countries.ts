/**
 * A country from a free-text location ("Minneapolis, MN, USA", "Pune, India
 * (UTC+5:30)", "Austin, TX"), as an ISO code, or null. The parts are read
 * from the end: country names and common short forms, then US states. "CA"
 * after a city is California; Canada is nearly always written out.
 */

const US_STATES = new Set(
  'AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY DC'.split(
    ' '
  )
);
const US_STATE_NAMES = new Set(
  (
    'alabama alaska arizona arkansas california colorado connecticut delaware florida georgia hawaii idaho illinois indiana iowa kansas kentucky louisiana maine maryland massachusetts michigan minnesota mississippi missouri montana nebraska nevada ohio oklahoma oregon pennsylvania tennessee texas utah vermont virginia washington wisconsin wyoming|' +
    'new hampshire|new jersey|new mexico|new york|north carolina|north dakota|rhode island|south carolina|south dakota|west virginia|nyc|new york city|sf bay area|bay area|silicon valley|washington dc'
  )
    .split('|')
    .flatMap((group, i) => (i === 0 ? group.split(' ') : group.split('|')))
);
const ALIASES: Readonly<Record<string, string>> = {
  usa: 'US',
  us: 'US',
  'u.s.': 'US',
  'u.s.a.': 'US',
  'united states': 'US',
  'united states of america': 'US',
  america: 'US',
  uk: 'GB',
  'u.k.': 'GB',
  england: 'GB',
  scotland: 'GB',
  wales: 'GB',
  'great britain': 'GB',
  'united kingdom': 'GB',
  uae: 'AE',
  deutschland: 'DE',
  holland: 'NL',
  'the netherlands': 'NL',
  'south korea': 'KR',
  korea: 'KR',
  russia: 'RU',
  vietnam: 'VN',
  turkey: 'TR',
  türkiye: 'TR',
  czechia: 'CZ',
  'czech republic': 'CZ',
  palestine: 'PS',
  'bosnia and herzegovina': 'BA',
  'hong kong': 'HK',
};

/** Codes the runtime still names but no longer in use ("DD": Germany). */
const RETIRED = new Set(
  'AN BU CS DD EU EZ FX NT QO SU TP UK UN XA XB YD YU ZR ZZ'.split(' ')
);

/** Every region's English name → its code, from the runtime's own list. */
const NAMES = (() => {
  const names = new Map<string, string>();
  const display = new Intl.DisplayNames(['en'], { type: 'region' });
  for (let a = 65; a <= 90; a++)
    for (let b = 65; b <= 90; b++) {
      const code = String.fromCharCode(a, b);
      try {
        const name = display.of(code);
        if (name && name !== code && !RETIRED.has(code))
          names.set(name.toLowerCase().replace(/ & /g, ' and '), code);
      } catch {
        // Not a region code.
      }
    }
  return names;
})();

const clean = (part: string) =>
  part
    .replace(/\(.*?\)/g, ' ')
    .replace(/[^\p{L}\p{N}.' -]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/** A place's code, from the whole part or its last one or two words. */
const lookup = (part: string, first: boolean): string | null => {
  const words = part.split(' ');
  for (const candidate of [
    part,
    words.slice(-2).join(' '),
    words.slice(-1).join(' '),
  ]) {
    const lower = candidate.toLowerCase().replace(/ & /g, ' and ');
    const code = ALIASES[lower] ?? NAMES.get(lower);
    if (code) return code;
    if (US_STATES.has(candidate) && (candidate !== 'CA' || !first)) return 'US';
    if (US_STATE_NAMES.has(lower)) return 'US';
  }
  return null;
};

const parts = (text: string) =>
  text
    .split(/[,/|;.]|\s[-–—]\s/)
    .map(clean)
    .filter(Boolean);

export function countryOf(location: string): string | null {
  const outside = parts(location.replace(/\(.*?\)/g, ' '));
  for (let i = outside.length - 1; i >= 0; i--) {
    const code = lookup(outside[i] ?? '', i === 0);
    if (code) return code;
  }
  // "Kyiv (Ukraine)": the country in brackets.
  for (const inside of location.match(/\((.*?)\)/g) ?? []) {
    for (const part of parts(inside.slice(1, -1))) {
      const code = lookup(part, false);
      if (code) return code;
    }
  }
  return null;
}
