import { companyKey, titleKey } from '../families';
import type { Posting } from '../posting';
import { regionCountries } from '../regions';
import { cityName } from './place';
import { skillKey } from '../skillNames';

/**
 * How a rules reading agrees with the model's, field by field: true agrees,
 * false disagrees, null when there is nothing to compare (the model left it
 * empty and so did the rules). For scripts/job-parse-eval.ts.
 */
type FieldScores = Record<string, boolean | null>;

const same = (a: string | null, b: string | null) =>
  a === null && b === null
    ? null
    : (a ?? '').toLowerCase().trim() === (b ?? '').toLowerCase().trim();

/** The model may list several offices ("NYC + Toronto"): naming one agrees. */
const cityAgrees = (model: string | null, rules: string | null) => {
  if (model === null) return rules === null ? null : false;
  const listed = model
    .replace(/\([^)]*\)/g, ' ')
    .split(/[,;/&+]|\band\b/)
    .map((c) => cityName(c.trim()).toLowerCase());
  return rules !== null && listed.includes(cityName(rules).toLowerCase());
};

const words = (t: string) => new Set(titleKey(t).split(' ').filter(Boolean));

/** Titles agree when their keys match or share most words. */
const titlesAgree = (a: string, b: string) => {
  const [x, y] = [words(a), words(b)];
  if (x.size === 0 || y.size === 0) return false;
  const shared = [...x].filter((w) => y.has(w)).length;
  return shared / Math.min(x.size, y.size) >= 0.6;
};

const countries = (p: Posting) => {
  const c = regionCountries(p.remoteRegions);
  return c === 'everywhere' ? 'everywhere' : [...c].sort().join(' ');
};

export const scoreParse = (model: Posting, rules: Posting): FieldScores => {
  const m = new Set(model.skills.map((s) => skillKey(s.name)));
  const r = new Set(rules.skills.map((s) => skillKey(s.name)));
  const shared = [...r].filter((k) => m.has(k)).length;
  return {
    company: companyKey(model.company) === companyKey(rules.company),
    title: titlesAgree(model.title, rules.title),
    remote: model.remote === rules.remote,
    remoteRegions:
      model.remote === 'remote_region' && rules.remote === 'remote_region'
        ? countries(model) === countries(rules)
        : null,
    countryCode: same(model.countryCode, rules.countryCode),
    city: cityAgrees(model.city, rules.city),
    employmentType: model.employmentType === rules.employmentType,
    seniority: model.seniority === rules.seniority,
    salaryStated: (model.salary !== null) === (rules.salary !== null),
    salaryMin:
      model.salaryMin === null && rules.salaryMin === null
        ? null
        : model.salaryMin !== null &&
          rules.salaryMin !== null &&
          Math.abs(model.salaryMin - rules.salaryMin) <= 0.15 * model.salaryMin,
    visa: model.visa === rules.visa,
    apply: same(
      model.apply?.replace(/\/$/, '') ?? null,
      rules.apply?.replace(/\/$/, '') ?? null
    ),
    skillPrecision: r.size === 0 ? null : shared / r.size >= 0.8,
    skillRecall: m.size === 0 ? null : shared / m.size >= 0.5,
  };
};
