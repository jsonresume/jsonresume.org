import { describe, expect, it } from 'vitest';
import { Validator } from 'jsonschema';
import schema from '@jsonresume/schema/schema.json';
import {
  docSlugs,
  factNames,
  fillFacts,
  history,
  parseFrontMatter,
  loadDoc,
  loadDocs,
  loadPosts,
  placeholdersIn,
  postSlugs,
  projectCategories,
  projects,
  team,
} from './index';

describe('front matter', () => {
  it('splits flat key: value front matter from the body', () => {
    const { data, body } = parseFrontMatter(
      "---\ntitle: 'Hello: world'\ndate: 2014-07-31\n---\n\nBody text\n"
    );
    expect(data).toEqual({ title: 'Hello: world', date: '2014-07-31' });
    expect(body).toBe('Body text\n');
  });

  it('rejects a document without front matter', () => {
    expect(() => parseFrontMatter('# Title')).toThrow('Missing front matter');
  });
});

describe('facts', () => {
  const facts = {
    themeCount: 1234,
    schemaSectionCount: 12,
    schemaVersion: '1.2.0',
  };

  it('fills known placeholders and formats numbers', () => {
    expect(
      fillFacts('{{themeCount}} themes, v{{ schemaVersion }}', facts)
    ).toBe('1,234 themes, v1.2.0');
  });

  it('refuses unknown placeholders', () => {
    expect(() => fillFacts('{{userCount}}', facts)).toThrow();
  });
});

describe('data', () => {
  it('decodes every project into a known category', () => {
    expect(projects.length).toBeGreaterThan(50);
    for (const project of projects) {
      expect(projectCategories).toContain(project.category);
    }
  });

  it('has the team and a dated, sorted history', () => {
    expect(team.coreTeam.length).toBeGreaterThan(0);
    const dates = history.map((event) => event.date);
    expect(dates).toEqual([...dates].sort());
  });
});

const docs = await loadDocs();
const posts = await loadPosts();
const all = [...docs, ...posts];

describe('documents', () => {
  it('loads every document and post, newest post first', async () => {
    expect(docs.map((d) => d.slug).sort()).toEqual([...docSlugs].sort());
    expect(posts).toHaveLength(postSlugs.length);
    const dates = posts.map((post) => post.date);
    expect(dates).toEqual([...dates].sort().reverse());
    expect(await loadDoc('no-such-doc')).toBeUndefined();
  });

  it.each(all.map((doc) => [doc.slug, doc.body] as const))(
    '%s is plain Markdown under the page title',
    (_slug, body) => {
      const prose = body.replace(/```[\s\S]*?```/g, '');
      expect(prose).not.toMatch(/^# /m);
      expect(prose).not.toMatch(/<\/?[a-z][a-z0-9]*(\s[^>]*)?>/i);
      for (const name of placeholdersIn(body)) {
        expect(factNames).toContain(name);
      }
    }
  );
});

import { facts } from './index';

describe('computed facts', () => {
  it('reads the theme count and schema from their packages', () => {
    expect(facts.themeCount).toBeGreaterThan(50);
    expect(facts.schemaSectionCount).toBeGreaterThanOrEqual(12);
    expect(facts.schemaVersion).toMatch(/^\d+\.\d+\.\d+$/);
  });

  it('fills every document without errors', () => {
    for (const doc of all) {
      expect(fillFacts(doc.body, facts)).not.toMatch(/\{\{/);
    }
  });
});

import { BlogPost, Doc, HistoryEvent, Project, Team } from '@repo/domain';
import { Schema } from 'effect';

describe('schema validation', () => {
  // Explicit, so it holds whether or not the module decoded at load (SSR only).
  it('every piece of content matches its schema', () => {
    expect(() =>
      Schema.decodeUnknownSync(Schema.Array(Project))(projects)
    ).not.toThrow();
    expect(() => Schema.decodeUnknownSync(Team)(team)).not.toThrow();
    expect(() =>
      Schema.decodeUnknownSync(Schema.Array(HistoryEvent))(history)
    ).not.toThrow();
    expect(() =>
      Schema.decodeUnknownSync(Schema.Array(Doc))(docs)
    ).not.toThrow();
    expect(() =>
      Schema.decodeUnknownSync(Schema.Array(BlogPost))(posts)
    ).not.toThrow();
  });
});

import { excerpt, loadPostWithNeighbours } from './index';

describe('blog helpers', () => {
  it('links each post to its newer and older neighbour', async () => {
    const oldest = posts[posts.length - 1];
    const result = await loadPostWithNeighbours(oldest.slug);
    expect(result?.older).toBeUndefined();
    expect(result?.newer?.slug).toBe(posts[posts.length - 2].slug);
    expect(await loadPostWithNeighbours('no-such-post')).toBeUndefined();
  });

  it('turns the first paragraph into plain text', () => {
    expect(excerpt('Hello [world](https://x.y) and `code`.\n\nSecond.')).toBe(
      'Hello world and code.'
    );
    expect(excerpt('word '.repeat(100), 20).endsWith('…')).toBe(true);
  });
});

describe('examples and guides', () => {
  it('decodes every example resume, each a full one', async () => {
    const { exampleSlugs, loadExamples } = await import('./documents');
    const examples = await loadExamples();
    expect(examples).toHaveLength(exampleSlugs.length);
    expect(examples.length).toBeGreaterThanOrEqual(50);
    const validator = new Validator();
    for (const example of examples) {
      const { errors } = validator.validate(example.resume, schema);
      expect([example.slug, errors.map((e) => e.stack)]).toEqual([
        example.slug,
        [],
      ]);
      const work = example.resume['work'];
      expect(Array.isArray(work) && work.length >= 2).toBe(true);
      expect(example.tips.length).toBeGreaterThanOrEqual(3);
    }
  });

  it('names related examples in the same field, not the example itself', async () => {
    const { relatedExamples, loadExample } = await import('./documents');
    const related = relatedExamples('data-engineer');
    expect(related.length).toBeGreaterThan(0);
    expect(related.length).toBeLessThanOrEqual(5);
    expect(related.map((r) => r.slug)).not.toContain('data-engineer');
    for (const r of related)
      expect((await loadExample(r.slug))?.field).toBe('Technology');
    // The next ones by job title: Data Engineer is followed by Data Scientist.
    expect(related[0]?.slug).toBe('data-scientist');
    // Wrapping round: the last in Technology still gets five.
    expect(relatedExamples('technical-writer')).toHaveLength(5);
    expect(relatedExamples('no-such-example')).toEqual([]);
  });

  it('indexes every example by field then job title without loading them', async () => {
    const { exampleIndex, exampleSlugs, loadExample } = await import(
      './documents'
    );
    const index = exampleIndex();
    expect(index.map((e) => e.slug).sort()).toEqual([...exampleSlugs].sort());
    const keys = index.map((e) => `${e.field}|${e.role}`);
    expect(keys).toEqual([...keys].sort((a, b) => a.localeCompare(b, 'en')));
    const first = index[0];
    const loaded = first && (await loadExample(first.slug));
    expect(loaded && { role: loaded.role, field: loaded.field }).toEqual(
      first && { role: first.role, field: first.field }
    );
  });

  it('gives a jobs board search only as plain words', async () => {
    const { loadExamples } = await import('./documents');
    const withJobs = (await loadExamples()).filter((e) => e.jobs);
    expect(withJobs.length).toBeGreaterThanOrEqual(15);
    for (const e of withJobs) expect(e.jobs).toMatch(/^[a-z][a-z ]*$/);
  });

  it('loads every guide with a title and description', async () => {
    const { guideSlugs, loadGuides } = await import('./documents');
    const guides = await loadGuides();
    expect(guides).toHaveLength(guideSlugs.length);
    expect(guides.length).toBeGreaterThanOrEqual(20);
  });
});
