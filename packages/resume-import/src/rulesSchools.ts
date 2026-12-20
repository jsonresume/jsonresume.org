import { dates, tidy, year } from './rulesDates';
import { BULLET } from './rulesLines';

export const SCHOOL =
  /universi|college|school|institut|academy|polytechnic|école|hochschule/i;
const DEGREE =
  /^(b\.?sc?|b\.?a|m\.?sc?|m\.?a|mba|ph\.?d|bachelor|master|associate|diploma|certificate|bs|ms|ba|ma|beng|meng|high school)\b/i;
const SEP = /\s*[,•|;·]\s*/;
const HONOURS =
  /^\(?(hons?\.?|honou?rs|first class|upper second|lower second|distinction|merit|(summa |magna )?cum laude)\)?$/i;

/** "Bachelor of Science in Nursing", "BSc · Computer Science", "MBA". */
export const degreeOf = (raw: string) => {
  // "Bachelor, Culinary Arts", "LLB (Hons) · Law": the kind, then the field.
  // "Honours", "cum laude": the class of the degree, not its field.
  const [first = '', ...more] = raw
    .split(/\s*[·,|]\s*|\s+[—–]\s+/)
    .filter((p) => p && !HONOURS.test(p));
  if (more.length > 0 && !/\s+in\s+/i.test(first))
    return { studyType: first.trim(), area: more.join(', ').trim() };
  const text = raw.replace(/\s*[·,|]\s*/g, ' ').trim();
  const [kind = '', field] = text.split(/\s+in\s+/i);
  if (field) return { studyType: kind.trim(), area: field.trim() };
  // "BSc Physics", "BA of Business Administration" (not "Bachelor of Arts").
  const short =
    /^(b\.?sc?\.?|m\.?sc?\.?|b\.?a\.?|m\.?a\.?|mba|ph\.?d\.?|beng|meng|bs|ms)\s+(?:of\s+)?(.+)$/i.exec(
      text
    );
  if (short) return { studyType: short[1], area: short[2] };
  return DEGREE.test(text) ? { studyType: text } : { area: text };
};

const isDegree = (line: string | undefined): line is string =>
  line !== undefined && DEGREE.test(line) && !SCHOOL.test(line);

/**
 * Schools: each line naming one, its dates, and its degree on it, on the
 * next line, or on the line above when the section lists degrees first
 * ("Bachelor of Science in Marketing" over "Boston University, 2015").
 * A state after the school ("Georgetown, TX") is where, not the degree.
 */
export const educationOf = (listed: ReadonlyArray<string>) => {
  // "▶ B.S. in Accounting": a list mark isn't the degree's.
  const lines = listed.map((l) => l.replace(BULLET, ''));
  const degreeFirst = isDegree(lines[0]);
  return lines.flatMap((line, i) => {
    // A school without "University" in its name: a dated line over a
    // degree, with more on it than the dates, and not a degree itself.
    const dated = dates(line) ?? year(line);
    const unnamed =
      dated !== undefined &&
      (dated.before !== '' || dated.after !== '') &&
      !isDegree(line) &&
      DEGREE.test(lines[i + 1] ?? '');
    if (!SCHOOL.test(line) && !unnamed) return [];
    const range = dates(line);
    const single = range ? undefined : year(line);
    const written = range
      ? [range.before, range.after].filter(Boolean).join(', ')
      : single?.before ?? line;
    // "BA Business Administration at University of St. Gallen".
    const at = /^(.+?)\s+at\s+(.+)$/.exec(written);
    // "Teaching Assistant at Stanford University": the school, no degree.
    const atSchool =
      at?.[1] && at[2] && SCHOOL.test(at[2]) && !SCHOOL.test(at[1])
        ? { degree: DEGREE.test(at[1]) ? at[1] : undefined, school: at[2] }
        : undefined;
    const text = atSchool?.school ?? written;
    // "TX" is a state; "BA" and "MS" are degrees.
    const parts = text
      .split(SEP)
      .filter((p) => p.length > 0 && (!/^[A-Z]{2}$/.test(p) || DEGREE.test(p)));
    const institution = parts.find((p) => SCHOOL.test(p)) ?? text;
    const [prev, next, after] = [lines[i - 1], lines[i + 1], lines[i + 2]];
    // Degrees first: the line above. Else (or none there) the line below,
    // unless in such a section it heads the next school.
    const above = degreeFirst && isDegree(prev) ? prev : undefined;
    // "Master of Science 2016": its year too.
    const aboveWhen = above ? dates(above) ?? year(above) : undefined;
    const nextIsOwn =
      !above && !(degreeFirst && after !== undefined && SCHOOL.test(after));
    // The degree's own line may carry the dates: "BA in History Aug. 2018 – May 2021".
    const below =
      nextIsOwn && isDegree(next) ? dates(next) ?? year(next) : undefined;
    const plain =
      nextIsOwn &&
      next !== undefined &&
      !SCHOOL.test(next) &&
      !dates(next) &&
      year(next)?.before !== '' &&
      next.length <= 80
        ? next
        : undefined;
    const degree =
      atSchool?.degree ||
      single?.after ||
      parts.find((p) => p !== institution) ||
      aboveWhen?.before ||
      above ||
      (below ? below.before : undefined) ||
      plain;
    // Or a line of dates alone under the school or its degree, not past
    // the next school.
    const alone = (SCHOOL.test(next ?? '') ? [next] : [next, after])
      .map((l) => (l && !SCHOOL.test(l) ? dates(l) : undefined))
      .find((d) => d !== undefined && !d.before && !d.after);
    const when = range ?? single ?? aboveWhen ?? below ?? alone;
    return [
      tidy({
        institution,
        ...(degree ? degreeOf(degree) : {}),
        startDate: when && 'startDate' in when ? when.startDate : undefined,
        endDate: when?.endDate,
      }),
    ];
  });
};

/**
 * A skills section's lines as written before a narrow column wrapped them:
 * a list that ends in a separator, or whose last item of two words or more
 * runs on in one lower-case word ("Quarterly business" / "reviews"); a
 * group name ending in a colon over its list, or wrapped onto the colon
 * ("Account" / "management:").
 */
const rewrapped = (lines: ReadonlyArray<string>) =>
  lines.reduce<string[]>((out, line) => {
    const last = out[out.length - 1];
    const items = last?.split(SEP) ?? [];
    const join =
      last !== undefined &&
      (/[,•|;·]$/.test(last) ||
        (last.endsWith(':') && SEP.test(line)) ||
        (/^\p{Ll}\S*$/u.test(line) &&
          SEP.test(last) &&
          (items[items.length - 1] ?? '').trim().includes(' ')) ||
        (/^\p{Ll}[^:]*:$/u.test(line) &&
          line.length <= 25 &&
          last.length <= 25 &&
          !SEP.test(last) &&
          !last.includes(':')));
    return join ? [...out.slice(0, -1), `${last} ${line}`] : [...out, line];
  }, []);

/**
 * Skills: "Group: a, b", "Group a · b · c" (themes drop the colon), a
 * group's name alone on the line above its list, or a plain list.
 */
export const skillsOf = (written: ReadonlyArray<string>) => {
  const lines = rewrapped(written);
  const out: Array<Record<string, unknown>> = [];
  const listed = (l: string) =>
    l
      .split(SEP)
      .map((w) => w.replace(BULLET, '').trim())
      .filter((w) => w.length > 0 && w.length <= 40);
  // Theme layouts put a group name before every list: all multi-word heads.
  const lists = lines.filter((l) => SEP.test(l) && !l.includes(':'));
  const headed =
    lists.length > 1 && lists.every((l) => (listed(l)[0] ?? '').includes(' '));
  let pending: string | undefined;
  lines.forEach((line, i) => {
    const grouped = /^([^:]{2,40}):\s*(.+)$/.exec(line);
    const parts = listed(line);
    if (grouped) {
      out.push({
        name: grouped[1]?.replace(BULLET, '').trim(),
        keywords: listed(grouped[2] ?? ''),
      });
    } else if (!SEP.test(line)) {
      const next = lines[i + 1];
      const item = line.replace(BULLET, '').trim();
      if (next && SEP.test(next) && line.length <= 40) pending = item;
      else if (pending) out.push({ name: pending, keywords: [item] });
      else out.push({ name: item });
    } else if (pending) {
      out.push({ name: pending, keywords: parts });
      pending = undefined;
    } else if (headed) {
      // The group's name is its first word: "Clinical Critical care, …".
      const [name = '', ...rest] = (parts[0] ?? '').split(' ');
      out.push({ name, keywords: [rest.join(' '), ...parts.slice(1)] });
    } else parts.forEach((name) => out.push({ name }));
  });
  return out;
};
