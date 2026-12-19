import { TestDatabase } from '@repo/database/testing';
import { Effect, Layer } from 'effect';
import { SqlClient } from 'effect/sql';
import { describe, expect, it } from 'vitest';
import { Explore } from './explore';
import sample from '@jsonresume/sample-data/complete-resume.json';
import {
  dropTemplates,
  SAMPLE_KEYS,
  templateKey,
  toEntry,
  type Entry,
} from './listing';
import { search } from './search';

const resume = (name: string, label: string, skills: string[], city = '') => ({
  basics: { name, label, location: { city }, image: 'https://x.com/me.png' },
  skills: [{ name: 'Tech', keywords: skills }],
  work: [{ name: 'Acme', position: label }],
});

const run = <A>(f: (explore: Explore['Service']) => Effect.Effect<A>) =>
  Effect.runPromise(
    Effect.gen(function* () {
      const sql = yield* SqlClient.SqlClient;
      const json = (v: unknown) => JSON.stringify(v);
      yield* sql`
        INSERT INTO app.users (id, email, email_verified_at) VALUES
          ('00000000-0000-0000-0000-000000000001', 'ada@x.com', now()),
          ('00000000-0000-0000-0000-000000000002', 'bo@x.com', NULL),
          ('00000000-0000-0000-0000-000000000003', 'cy@x.com', now())`;
      yield* sql`
        INSERT INTO app.profiles (username, kind, user_id, source, stored_resume, stored_at) VALUES
          ('ada', 'account', '00000000-0000-0000-0000-000000000001', 'stored',
            ${json(
              resume(
                'Ada Lovelace',
                'Engineer',
                ['TypeScript', 'React'],
                'London'
              )
            )}::jsonb, now()),
          ('bo', 'account', '00000000-0000-0000-0000-000000000002', 'stored',
            ${json(
              resume('Bo Unverified', 'Engineer', ['React'])
            )}::jsonb, now()),
          ('cy', 'account', '00000000-0000-0000-0000-000000000003', 'stored',
            ${json(
              resume('Cy Private', 'Designer', ['Figma'])
            )}::jsonb, now())`;
      yield* sql`
        INSERT INTO app.profiles (username, kind, github_id, gist_id, resume, fetched_at) VALUES
          ('octo', 'ghost', 1, 'g', ${json(
            resume('Octo Cat', 'Designer', ['Figma', 'React'], 'Berlin')
          )}::jsonb, now()),
          ('blank', 'ghost', 2, 'g', ${json({
            basics: { name: 'Blank' },
          })}::jsonb, now())`;
      const explore = yield* Explore;
      return yield* f(explore);
    }).pipe(
      Effect.provide(Explore.layer.pipe(Layer.provideMerge(TestDatabase)))
    )
  );

describe('Explore', () => {
  it('lists verified accounts and ghosts with something to show', async () => {
    const all = await run((e) => e.search('', 1));
    expect(all.people.map((p) => p.username).sort()).toEqual([
      'ada',
      'cy',
      'octo',
    ]);
    expect(all.popularSkills.slice(0, 2).sort()).toEqual(['Figma', 'React']);
  });

  it('finds people by every word, skills first', async () => {
    const found = await run((e) => e.search('react berlin', 1));
    expect(found.people.map((p) => p.username)).toEqual(['octo']);
    const react = await run((e) => e.search('React', 1));
    expect(react.total).toBe(2);
    expect(react.people[0]).toMatchObject({
      name: expect.any(String),
      location: expect.any(String),
      image: 'https://x.com/me.png',
    });
  });

  it('takes an account out, and back in, at once', async () => {
    const cy = '00000000-0000-0000-0000-000000000003';
    const names = await run((e) =>
      Effect.gen(function* () {
        expect(yield* e.listed(cy)).toBe(true);
        yield* e.search('', 1); // build the index first
        expect(yield* e.setListed(cy, false)).toBe(false);
        const without = (yield* e.search('figma', 1)).people;
        yield* e.setListed(cy, true);
        const back = (yield* e.search('figma', 1)).people;
        return [without, back].map((p) => p.map((x) => x.username).sort());
      })
    );
    expect(names).toEqual([['octo'], ['cy', 'octo']]);
  });

  it('gives everyone listed, for the sitemap, and no one who opted out', async () => {
    const cy = '00000000-0000-0000-0000-000000000003';
    const names = await run((e) =>
      Effect.gen(function* () {
        const all = (yield* e.listings).map((l) => l.username).sort();
        yield* e.setListed(cy, false);
        const after = (yield* e.listings).map((l) => l.username).sort();
        return [all, after];
      })
    );
    expect(names).toEqual([
      ['ada', 'cy', 'octo'],
      ['ada', 'octo'],
    ]);
  });
});

describe('search', () => {
  const entries = Array.from({ length: 30 }, (_, i) =>
    toEntry({
      username: `p${i}`,
      resume: resume(`Person ${i}`, 'Dev', ['Go']),
      updatedAt: new Date(2026, 0, i + 1),
    })
  ).filter((e): e is Entry => e !== undefined);

  it('pages, keeping the page in range', () => {
    const first = search(entries, [], 'go', 1);
    expect(first).toMatchObject({ total: 30, pageCount: 2, page: 1 });
    expect(first.people).toHaveLength(24);
    expect(search(entries, [], 'go', 9).page).toBe(2);
    expect(search(entries, [], 'go', Number.NaN).page).toBe(1);
    // Newest first among equals.
    expect(first.people[0]?.username).toBe('p29');
  });

  it('lists a resume written in another shape as its page reads it', () => {
    const loose = toEntry({
      username: 'grace',
      resume: {
        personal_information: { name: 'Grace Hopper', title: 'Admiral' },
        experience: [{ company: 'Navy', role: 'Officer' }],
      },
      updatedAt: null,
    });
    expect(loose?.listing).toMatchObject({
      name: 'Grace Hopper',
      label: 'Admiral',
    });
  });

  it('keeps one of many copies of a template: the owner’s', () => {
    const copy = (username: string) =>
      toEntry({
        username,
        resume: resume('Thomas Davis', 'Engineer', ['Go']),
        updatedAt: null,
      });
    const kept = dropTemplates(
      [copy('a1'), copy('b2'), copy('thomasdavis'), copy('c3')].filter(
        (e): e is Entry => e !== undefined
      )
    );
    expect(kept.map((e) => e.listing.username)).toEqual(['thomasdavis']);
    expect(dropTemplates(entries.slice(0, 2))).toHaveLength(2);
  });

  it('drops the editor example even when only one person saved it', () => {
    expect(
      SAMPLE_KEYS.has(templateKey(sample.basics.name, sample.basics.label))
    ).toBe(true);
    const entry = toEntry({
      username: 'tester',
      resume: sample,
      updatedAt: null,
    });
    expect(entry).toBeDefined();
    expect(dropTemplates(entry ? [entry] : [])).toEqual([]);
  });

  it('ignores http images and empty templates', () => {
    const entry = toEntry({
      username: 'x',
      resume: {
        basics: { name: 'X', label: 'Y', image: 'http://a/b.png' },
        skills: [{ name: 'Go' }],
      },
      updatedAt: null,
    });
    expect(entry?.listing.image).toBeNull();
    const placeholder = toEntry({
      username: 'z',
      resume: {
        basics: {
          name: 'Z',
          label: 'Y',
          picture: 'https://example.com/photo.jpg',
        },
        education: [{ institution: 'Uni' }],
      },
      updatedAt: null,
    });
    expect(placeholder?.listing.image).toBeNull();
    expect(
      toEntry({
        username: 'y',
        resume: { basics: { name: 'Y' } },
        updatedAt: null,
      })
    ).toBeUndefined();
  });

  it('leaves out a name, a tagline and a link with no sections', () => {
    const advert = {
      basics: {
        name: 'Quiz',
        label: 'Free online quiz',
        url: 'https://q.example',
      },
    };
    expect(
      toEntry({ username: 'q', resume: advert, updatedAt: null })
    ).toBeUndefined();
    expect(
      toEntry({
        username: 'q',
        resume: { ...advert, projects: [{ name: 'Q' }] },
        updatedAt: null,
      })
    ).toBeDefined();
    expect(
      toEntry({
        username: 'q',
        resume: {
          ...advert,
          projects: [{ name: 'Q', url: advert.basics.url }],
        },
        updatedAt: null,
      })
    ).toBeUndefined();
  });
});
