import { dates, tidy, year } from './rulesDates';

const SCHOOL =
  /universi|college|school|institut|academy|polytechnic|école|hochschule/i;
const DEGREE =
  /^(b\.?sc?|b\.?a|m\.?sc?|m\.?a|mba|ph\.?d|bachelor|master|associate|diploma|certificate|bs|ms|ba|ma|beng|meng|high school)\b/i;
const SEP = /\s*[,•|;·]\s*/;
const BULLET = /^[•▪◦·*\-–]\s*/;

/** "Bachelor of Science in Nursing", "BSc · Computer Science", "MBA". */
const degreeOf = (raw: string) => {
  // "Bachelor, Culinary Arts", "LLB (Hons) · Law": the kind, then the field.
  const [first = '', ...more] = raw.split(/\s*[·,|]\s*/).filter(Boolean);
  if (more.length > 0 && !/\s+in\s+/i.test(first))
    return { studyType: first.trim(), area: more.join(', ').trim() };
  const text = raw.replace(/\s*[·,|]\s*/g, ' ').trim();
  const [kind = '', field] = text.split(/\s+in\s+/i);
  if (field) return { studyType: kind.trim(), area: field.trim() };
  const short =
    /^(b\.?sc?\.?|m\.?sc?\.?|b\.?a\.?|m\.?a\.?|mba|ph\.?d\.?|beng|meng|bs|ms)\s+(.+)$/i.exec(
      text
    );
  if (short) return { studyType: short[1], area: short[2] };
  return DEGREE.test(text) ? { studyType: text } : { area: text };
};

/** Schools: each line naming one, its dates, and its degree on it or next. */
export const educationOf = (lines: ReadonlyArray<string>) =>
  lines.flatMap((line, i) => {
    // A school without "University" in its name: a dated line over a degree.
    const unnamed =
      (dates(line) ?? year(line)) !== undefined &&
      DEGREE.test(lines[i + 1] ?? '');
    if (!SCHOOL.test(line) && !unnamed) return [];
    const range = dates(line);
    const single = range ? undefined : year(line);
    const text = range
      ? `${range.before}, ${range.after}`
      : single?.before ?? line;
    const parts = text.split(SEP).filter(Boolean);
    const institution = parts.find((p) => SCHOOL.test(p)) ?? text;
    const next = lines[i + 1];
    const degree =
      single?.after ||
      parts.find((p) => p !== institution) ||
      (next && !SCHOOL.test(next) && next.length <= 80 ? next : undefined);
    return [
      tidy({
        institution,
        ...(degree ? degreeOf(degree) : {}),
        startDate: range?.startDate,
        endDate: range?.endDate ?? single?.endDate,
      }),
    ];
  });

/**
 * Skills: "Group: a, b", "Group a · b · c" (themes drop the colon), a
 * group's name alone on the line above its list, or a plain list.
 */
export const skillsOf = (lines: ReadonlyArray<string>) => {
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
        name: grouped[1]?.trim(),
        keywords: listed(grouped[2] ?? ''),
      });
    } else if (!SEP.test(line)) {
      const next = lines[i + 1];
      if (next && SEP.test(next) && line.length <= 40) pending = line;
      else if (pending) out.push({ name: pending, keywords: [line] });
      else out.push({ name: line });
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
