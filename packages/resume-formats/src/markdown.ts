import {
  place,
  period,
  text,
  texts,
  entries,
  prose,
  proseList,
  workTitle,
  employer,
  type Entry,
} from './read';
import { withCurrentNames } from './names';

type Lines = ReadonlyArray<string | undefined>;

/** The resume's own words as Markdown text, not markup. */
const md = (value: string | undefined) =>
  value === undefined ? undefined : value.replace(/([\\`*_[\]<>#|])/g, '\\$1');

const joined = (parts: Lines, separator = ' · ') => {
  const present = parts.filter((part) => part !== undefined);
  return present.length > 0 ? present.join(separator) : undefined;
};

const section = (title: string, blocks: Lines): string | undefined => {
  const present = blocks.filter((b) => b !== undefined && b !== '');
  return present.length === 0
    ? undefined
    : [`## ${title}`, '', present.join('\n\n')].join('\n');
};

/** A line of its own: Markdown joins adjacent lines into one paragraph. */
const line = (value: string | undefined) =>
  value === undefined ? undefined : `${value}  `;

const list = (values: Lines) => {
  const present = values.filter((v) => v !== undefined);
  return present.length > 0
    ? present.map((v) => `- ${v}`).join('\n')
    : undefined;
};

/** An entry: a heading, dates and place, a link, a summary, bullet points. */
const entry = (heading: Lines, item: Entry, summaryKey = 'summary') => {
  const when = joined([period(item), md(place(item['location']))]);
  const summary = md(prose(item[summaryKey]));
  const points = list(
    [...proseList(item['highlights']), ...texts(item['courses'])].map(md)
  );
  return [
    `### ${joined(heading.map(md), ', ') ?? 'Untitled'}`,
    '',
    line(when && `*${when}*`),
    line(text(item['url'])),
    summary && `\n${summary}`,
    points && `\n${points}`,
  ]
    .filter((l) => l !== undefined)
    .join('\n');
};

const header = (basics: Entry) => {
  const label = md(text(basics['label']));
  const profiles = entries(basics['profiles']).map((p) =>
    joined(
      [md(text(p['network'])), text(p['url']) ?? md(text(p['username']))],
      ': '
    )
  );
  const contact = joined([
    text(basics['email']),
    md(text(basics['phone'])),
    text(basics['url']),
  ]);
  return [
    `# ${md(text(basics['name'])) ?? 'Resume'}`,
    '',
    line(label && `**${label}**`),
    line(contact),
    line(md(place(basics['location']))),
    list(profiles),
  ]
    .filter((l) => l !== undefined)
    .join('\n')
    .trim();
};

/** A short entry with a link after its details, if it has one. */
const linked = (details: Lines, url: unknown) =>
  joined([md(joined(details)), text(url)], ' — ');

/** The sections listed one line per item, in the plain text's order. */
const SHORT: ReadonlyArray<[string, string, (e: Entry) => string | undefined]> =
  [
    [
      'Awards',
      'awards',
      (a) =>
        md(joined([text(a['title']), text(a['awarder']), text(a['date'])])),
    ],
    [
      'Certificates',
      'certificates',
      (c) =>
        linked([text(c['name']), text(c['issuer']), text(c['date'])], c['url']),
    ],
    [
      'Publications',
      'publications',
      (p) =>
        linked(
          [text(p['name']), text(p['publisher']), text(p['releaseDate'])],
          p['url']
        ),
    ],
    [
      'Skills',
      'skills',
      (s) => {
        const name = md(joined([text(s['name']), text(s['level'])], ' '));
        const words = md(joined(texts(s['keywords']), ', '));
        return joined([name && `**${name}**`, words], ': ');
      },
    ],
    [
      'Languages',
      'languages',
      (l) => md(joined([text(l['language']), text(l['fluency'])], ': ')),
    ],
    [
      'Interests',
      'interests',
      (i) =>
        md(joined([text(i['name']), joined(texts(i['keywords']), ', ')], ': ')),
    ],
  ];

/**
 * A resume as Markdown (/@name.md): a heading per section, the same
 * sections and order as the plain text, absent fields left out. For
 * people pasting it somewhere and for AI tools reading it.
 */
export function toMarkdown(input: Entry): string {
  const resume = withCurrentNames(input);
  const basics = entries([resume['basics']])[0] ?? {};
  const of = (key: string) => entries(resume[key]);
  const summary = md(prose(basics['summary']));
  const study = (e: Entry) =>
    joined([text(e['studyType']), text(e['area']), text(e['score'])], ', ');
  return [
    header(basics),
    summary && section('Summary', [summary]),
    section(
      'Work',
      of('work').map((w) => entry([workTitle(w), employer(w)], w))
    ),
    section(
      'Volunteer',
      of('volunteer').map((v) =>
        entry([text(v['position']), text(v['organization'])], v)
      )
    ),
    section(
      'Projects',
      of('projects').map((p) => entry([text(p['name'])], p, 'description'))
    ),
    section(
      'Education',
      of('education').map((e) => entry([study(e), text(e['institution'])], e))
    ),
    ...SHORT.map(([title, key, row]) =>
      section(title, [list(of(key).map(row))])
    ),
    section(
      'References',
      of('references').map((r) =>
        joined(
          [
            text(r['reference']) && `> ${md(text(r['reference']))}`,
            text(r['name']) && `>\n> — ${md(text(r['name']))}`,
          ],
          '\n'
        )
      )
    ),
  ]
    .filter((part) => part !== undefined && part !== '')
    .join('\n\n')
    .concat('\n');
}
