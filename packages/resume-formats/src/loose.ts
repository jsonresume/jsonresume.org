import { Predicate } from 'effect';
import { isoDate, periodOf } from './reactiveText';

/* A resume written without the schema's names: "experience" for work,
   "role" for position, "duration": "Jun 2020 – Present", contact details
   under "personal_information". Many come from asking a chatbot for a
   resume.json. Themes read only the schema's names, so these sections
   showed nothing: 31 of 4,063 hosted resumes on 2026-12-09. Each name is filled
   only when the schema's own is empty, so a schema resume is unchanged.
   Names some themes already read (company, gpa, a job's description, a
   project's summary: see
   @repo/resume-themes entryNames) are left to them. */

type Entry = Record<string, unknown>;

const record = (value: unknown): Entry | undefined =>
  Predicate.isObject(value) && !Array.isArray(value)
    ? (value as Entry)
    : undefined;
const str = (value: unknown) =>
  Predicate.isString(value) && value.trim() !== ''
    ? value
    : Predicate.isNumber(value)
    ? String(value)
    : undefined;
const filled = (e: Entry, key: string) =>
  str(e[key]) !== undefined ||
  (Array.isArray(e[key]) && (e[key] as unknown[]).length > 0);

/** `now` from the first of `aliases` with text, when `now` has none. */
const fill = (e: Entry, now: string, ...aliases: string[]) => {
  if (filled(e, now)) return;
  const value = aliases.map((a) => str(e[a])).find(Boolean);
  if (value) e[now] = value;
};
/** A list of text from the first alias that is one. */
const fillList = (e: Entry, now: string, ...aliases: string[]) => {
  if (filled(e, now)) return;
  const list = aliases
    .map((a) => e[a])
    .find((v) => Array.isArray(v) && v.some(Predicate.isString));
  if (Array.isArray(list)) e[now] = list.filter(Predicate.isString);
};
/** Dates from one field ("2019 – 2021"); a lone date is `single`. */
const fillDates = (
  e: Entry,
  single: 'startDate' | 'endDate',
  ...aliases: string[]
) => {
  // As the schema writes dates: "08/2020" as written showed Invalid date.
  for (const [now, ...names] of [
    ['startDate', 'start_date'],
    ['endDate', 'end_date', 'completion_date', 'graduation_date'],
  ] as const) {
    if (filled(e, now)) continue;
    const date = names.map((a) => str(e[a])).find(Boolean);
    const iso = date ? isoDate(date) : undefined;
    if (iso) e[now] = iso;
  }
  if (filled(e, 'startDate') || filled(e, 'endDate')) return;
  for (const alias of aliases) {
    const written = str(e[alias]);
    if (!written) continue;
    const { startDate, endDate } = periodOf(written);
    if (!startDate && !endDate) continue;
    const range = /[-–—]|\bto\b/i.test(written.replace(/^\d{4}-\d{2}/, ''));
    if (startDate && !endDate && !range) e[single] = startDate;
    else
      Object.assign(
        e,
        startDate ? { startDate } : {},
        endDate ? { endDate } : {}
      );
    return;
  }
};

const ENTRIES: Record<string, (e: Entry) => void> = {
  work: (e) => {
    fill(e, 'name', 'organization', 'employer');
    fill(e, 'position', 'role', 'title', 'job_title');
    fillList(
      e,
      'highlights',
      'responsibilities',
      'achievements',
      'accomplishments'
    );
    fillDates(e, 'startDate', 'duration', 'period', 'dates');
  },
  volunteer: (e) => {
    fill(e, 'organization', 'company');
    fill(e, 'position', 'role', 'title');
    fillDates(e, 'startDate', 'duration', 'period', 'dates');
  },
  education: (e) => {
    fill(e, 'studyType', 'degree', 'qualification');
    fill(e, 'area', 'field', 'major', 'concentration');
    fill(e, 'score', 'grade', 'percentage', 'marks');
    fillDates(e, 'endDate', 'duration', 'period', 'years', 'year', 'dates');
  },
  certificates: (e) => {
    fill(e, 'name', 'title', 'certification');
    fill(e, 'issuer', 'institution', 'organization', 'authority');
    fill(e, 'date', 'year');
  },
  projects: (e) => {
    fill(e, 'name', 'title');
    fillList(e, 'highlights', 'achievements');
    fillDates(e, 'startDate', 'duration', 'period', 'dates');
  },
};

/** The schema's section, and the names people give it instead. */
const SECTIONS: Record<string, string[]> = {
  work: [
    'experience',
    'professional_experience',
    'work_experience',
    'workExperience',
    'employment',
    'employment_history',
  ],
  education: ['education_and_training'],
  certificates: ['certifications', 'licenses_and_certifications'],
  projects: ['personal_projects', 'academic_and_research_projects'],
  volunteer: ['volunteering', 'community_service', 'communityService'],
  interests: ['personal_interests', 'hobbies'],
};

const asEntry = (item: unknown): Entry | undefined =>
  Predicate.isString(item) && item.trim() ? { name: item } : record(item);

const CONTACT = [
  'personal_information',
  'contact',
  'personal_info',
  'contact_information',
  'contact_info',
];

/** Contact details given beside basics instead of in them. */
const withBasics = (doc: Entry, out: Entry) => {
  const basics: Entry = { ...(record(doc['basics']) ?? {}) };
  const given = CONTACT.map((k) => record(doc[k])).find(Boolean);
  const contact = { ...record(given?.['contact']), ...given };
  for (const [now, ...aliases] of [
    ['name', 'name', 'full_name'],
    ['label', 'title', 'headline'],
    ['email', 'email'],
    ['phone', 'phone'],
    ['url', 'website', 'portfolio'],
    ['summary', 'summary'],
  ] as const) {
    if (filled(basics, now)) continue;
    const value = aliases.map((a) => str(contact[a])).find(Boolean);
    if (value) basics[now] = value;
  }
  const place = str(contact['location']) ?? str(contact['address']);
  if (!basics['location'] && place) basics['location'] = { city: place };
  if (!filled(basics, 'summary')) {
    const summary = ['summary', 'objective', 'profile']
      .map((k) => str(doc[k]))
      .find(Boolean);
    if (summary) basics['summary'] = summary;
  }
  if (!filled(basics, 'profiles') && Array.isArray(doc['profiles']))
    basics['profiles'] = doc['profiles'];
  if (Object.keys(basics).length > 0) out['basics'] = basics;
};

/** The resume with the schema's names where it used others; itself when nothing changes. */
export const withSchemaNames = (doc: Entry): Entry => {
  const out: Entry = { ...doc };
  for (const [section, aliases] of Object.entries(SECTIONS)) {
    const current = out[section];
    if (Array.isArray(current) && current.length > 0) continue;
    const alias = aliases.find(
      (a) => Array.isArray(doc[a]) && (doc[a] as unknown[]).length > 0
    );
    if (alias) out[section] = doc[alias];
  }
  for (const [section, read] of Object.entries(ENTRIES)) {
    const list = out[section];
    if (!Array.isArray(list)) continue;
    out[section] = list.map((item) => {
      const entry = record(item);
      if (!entry) return item;
      const copy = { ...entry };
      read(copy);
      return copy;
    });
  }
  if (Array.isArray(out['interests']))
    out['interests'] = out['interests'].map((i) => asEntry(i) ?? i);
  withBasics(doc, out);
  return JSON.stringify(out) === JSON.stringify(doc) ? doc : out;
};
