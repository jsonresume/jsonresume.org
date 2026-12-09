import { Predicate } from 'effect';
import { fromHtml, periodOf } from './reactiveText';

/* Reactive Resume's sections, each read as its JSON Resume section: the
   helpers and the table fromReactiveResume (./reactive) goes through. */

export type Entry = Record<string, unknown>;

export const record = (value: unknown): Entry =>
  Predicate.isObject(value) && !Array.isArray(value) ? (value as Entry) : {};
export const text = (...values: unknown[]): string | undefined =>
  values.find((v): v is string => Predicate.isString(v) && v.trim() !== '');
/** A link written as text, { href } (v4) or { url } (v5). */
export const link = (value: unknown) =>
  Predicate.isString(value)
    ? text(value)
    : text(record(value)['href'], record(value)['url']);
export const compact = (entry: Entry): Entry =>
  Object.fromEntries(
    Object.entries(entry).filter(
      ([, v]) =>
        v !== undefined && v !== '' && !(Array.isArray(v) && v.length === 0)
    )
  );

export const shown = (value: unknown) => {
  const v = record(value);
  return v['visible'] !== false && v['hidden'] !== true;
};
/** A section's shown items, under the first of its names that has some. */
export const items = (doc: Entry, ...names: string[]): Entry[] => {
  for (const name of names) {
    const section = record(record(doc['sections'])[name]);
    const list = section['items'];
    if (shown(section) && Array.isArray(list) && list.length > 0)
      return list.filter(shown).map(record);
  }
  return [];
};
export const dates = (item: Entry) =>
  periodOf(item['date'] ?? item['dates'] ?? item['period']);
export const keywords = (item: Entry) =>
  Array.isArray(item['keywords'])
    ? item['keywords'].filter(Predicate.isString)
    : [];
/** Its rich-text summary: the paragraphs, and bullets as highlights. */
export const story = (item: Entry) => {
  const { text: summary, items: highlights } = fromHtml(
    item['summary'] ?? item['description']
  );
  return { summary, highlights };
};

export const SECTIONS: Array<[string, string[], (item: Entry) => Entry]> = [
  [
    'work',
    ['experience', 'work'],
    (i) => ({
      name: text(i['company'], i['name']),
      position: text(i['position']),
      location: text(i['location']),
      url: link(i['url'] ?? i['website']),
      ...dates(i),
      ...story(i),
    }),
  ],
  [
    'volunteer',
    ['volunteer'],
    (i) => ({
      organization: text(i['organization'], i['name']),
      position: text(i['position']),
      url: link(i['url']),
      ...dates(i),
      ...story(i),
    }),
  ],
  [
    'education',
    ['education'],
    (i) => ({
      institution: text(i['institution'], i['school']),
      area: text(i['area'], i['degree']),
      studyType: text(i['studyType']),
      score: text(i['score'], i['grade']),
      url: link(i['url']),
      ...dates(i),
      courses: story(i).highlights,
    }),
  ],
  [
    'awards',
    ['awards'],
    (i) => ({
      title: text(i['title'], i['name']),
      awarder: text(i['awarder']),
      date: dates(i).startDate,
      summary: story(i).summary,
      url: link(i['url']),
    }),
  ],
  [
    'certificates',
    ['certifications', 'certificates'],
    (i) => ({
      name: text(i['name'], i['title']),
      issuer: text(i['issuer']),
      date: dates(i).startDate,
      url: link(i['url']),
    }),
  ],
  [
    'publications',
    ['publications'],
    (i) => ({
      name: text(i['name'], i['title']),
      publisher: text(i['publisher']),
      releaseDate: dates(i).startDate,
      url: link(i['url']),
      summary: story(i).summary,
    }),
  ],
  [
    'skills',
    ['skills'],
    (i) => ({
      name: text(i['name']),
      level: text(i['description'], i['proficiency']),
      keywords: keywords(i),
    }),
  ],
  [
    'languages',
    ['languages'],
    (i) => ({
      language: text(i['name'], i['language']),
      fluency: text(i['description'], i['fluency']),
    }),
  ],
  [
    'interests',
    ['interests'],
    (i) => ({ name: text(i['name']), keywords: keywords(i) }),
  ],
  [
    'references',
    ['references'],
    (i) => ({
      name: text(i['name']),
      reference: fromHtml(i['description'] ?? i['summary']).text,
    }),
  ],
  [
    'projects',
    ['projects'],
    (i) => {
      const { summary, highlights } = story(i);
      return {
        name: text(i['name']),
        description: text(i['description'], summary),
        highlights,
        keywords: keywords(i),
        url: link(i['url']),
        ...dates(i),
      };
    },
  ],
];
