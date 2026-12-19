import { Predicate } from 'effect';

type Obj = Record<string, unknown>;

const obj = (v: unknown): Obj => (Predicate.isObject(v) ? (v as Obj) : {});
const list = (v: unknown): Obj[] => (Array.isArray(v) ? v.map(obj) : []);
/** Loose: no case, spacing or punctuation; a non-Latin name as written. */
const norm = (v: unknown) => {
  if (typeof v !== 'string') return '';
  const latin = v
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9@+]/g, '');
  return latin || v.trim().toLowerCase();
};
/** Dates agree to the month ("2021-03" and "2021-03-01" match). */
const month = (v: unknown) => (typeof v === 'string' ? v.slice(0, 7) : '');

/**
 * How much of an example a model's import got right: each field the
 * example has (basics, each job's company, title and dates, each school,
 * each skill, project, certificate and its issuer, language and its
 * fluency, and the job highlights in all) counts once, matched when the
 * import has the same value, read loosely (case, spacing, punctuation).
 */
export const scoreImport = (expected: unknown, got: unknown) => {
  const e = obj(expected);
  const g = obj(got);
  const misses: string[] = [];
  let expectedCount = 0;
  let matched = 0;
  const check = (label: string, want: unknown, have: unknown, same = norm) => {
    if (same(want) === '') return;
    expectedCount++;
    if (same(want) === same(have)) matched++;
    else misses.push(label);
  };
  const eb = obj(e.basics);
  const gb = obj(g.basics);
  for (const key of ['name', 'label', 'email', 'phone'])
    check(`basics.${key}`, eb[key], gb[key]);
  check('basics.location.city', obj(eb.location).city, obj(gb.location).city);

  const gotWork = list(g.work);
  let highlightsWanted = 0;
  let highlightsGot = 0;
  for (const job of list(e.work)) {
    const twin = gotWork.find((w) => norm(w.name) === norm(job.name));
    check(`work ${String(job.name)}`, job.name, twin?.name);
    check(`work ${String(job.name)} position`, job.position, twin?.position);
    check(
      `work ${String(job.name)} start`,
      job.startDate,
      twin?.startDate,
      month
    );
    check(`work ${String(job.name)} end`, job.endDate, twin?.endDate, month);
    highlightsWanted += Array.isArray(job.highlights)
      ? job.highlights.length
      : 0;
    highlightsGot += Array.isArray(twin?.highlights)
      ? twin.highlights.length
      : 0;
  }
  const gotSchools = list(g.education);
  for (const school of list(e.education)) {
    const twin = gotSchools.find(
      (s) => norm(s.institution) === norm(school.institution)
    );
    check(
      `education ${String(school.institution)}`,
      school.institution,
      twin?.institution
    );
    check(
      `education ${String(school.institution)} area`,
      school.area,
      twin?.area
    );
  }
  const gotSkills = new Set(list(g.skills).map((s) => norm(s.name)));
  for (const skill of list(e.skills)) {
    if (norm(skill.name) === '') continue;
    expectedCount++;
    if (gotSkills.has(norm(skill.name))) matched++;
    else misses.push(`skill ${String(skill.name)}`);
  }
  const named = (section: string, key: string, also?: string) => {
    const got = list(g[section]);
    for (const want of list(e[section])) {
      const twin = got.find((x) => norm(x[key]) === norm(want[key]));
      check(`${section} ${String(want[key])}`, want[key], twin?.[key]);
      if (also)
        check(
          `${section} ${String(want[key])} ${also}`,
          want[also],
          twin?.[also]
        );
    }
  };
  named('projects', 'name');
  named('certificates', 'name', 'issuer');
  named('languages', 'language', 'fluency');
  // Highlights count once each, kept or not (their wording may change).
  expectedCount += highlightsWanted;
  matched += Math.min(highlightsGot, highlightsWanted);
  return { expected: expectedCount, matched, misses };
};
