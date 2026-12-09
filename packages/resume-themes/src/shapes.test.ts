import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { withoutEmptyImages } from './empty-images.ts';
import { withoutInvalidDates } from './invalid-dates.ts';
import { regionCode, withRegionCodes } from './regions.ts';
import { renderTheme, themeSlugs } from './render.ts';
import { withSchemaShapes } from './shapes.ts';

/** Every shape found stopping a hosted page or dropping a section (2026-11-18). */
const messy = {
  basics: {
    label: 'Engineer',
    location: { city: 'Farmington', countryCode: 'USA' },
    profiles: [{ url: 'https://github.com/ada' }, {}],
  },
  work: [
    {
      name: 'Acme',
      position: 'Engineer',
      highlights: [
        { name: 'Infusion pump', description: 'Built its firmware' },
        'Plain highlight',
      ],
    },
  ],
  skills: { backend: ['Node.js', 'Postgres'], frontend: ['React'] },
  references: 'Available upon request.',
  awards: { title: 'Best paper', awarder: 'ACM' },
  interests: { posts: [{ url: '/feed' }], skills: [{ kind: 'x' }] },
};

/** Ratings as numbers (a 1-5 scale) or lists (2026-11-24, elegant failed). */
const rated = {
  basics: { name: 'Ada', label: 'Engineer' },
  skills: [
    { name: 'Android', level: 5, keywords: ['Kotlin'] },
    { name: 'Go', level: ['senior'] },
  ],
  languages: [{ language: 'Polish', fluency: 5 }],
};

/** Nulls where the schema has lists, text and dates (78 resumes, 2026-12-08). */
const nulled = {
  basics: { name: 'Ada', label: null, location: null, profiles: null },
  work: [
    { name: 'Acme', position: null, endDate: null, highlights: null },
    null,
  ],
  skills: [{ name: 'Go', keywords: ['Rust', null] }],
  publications: [{ name: 'A Plug-in', releaseDate: null }],
};

describe('schema shapes', () => {
  const fixed = withSchemaShapes(messy);

  it('leaves out nulls, which themes print or stop on', async () => {
    const shaped = withSchemaShapes(nulled);
    expect(shaped['work']).toEqual([{ name: 'Acme' }]);
    expect(shaped['skills']).toEqual([{ name: 'Go', keywords: ['Rust'] }]);
    expect(shaped['publications']).toEqual([{ name: 'A Plug-in' }]);
    const elegant = await Effect.runPromise(renderTheme('elegant', nulled));
    expect(elegant).not.toMatch(/\bnull\b/);
  });

  it('reads ratings as text, and drops one that isn’t', () => {
    const shaped = withSchemaShapes(rated);
    expect(shaped['skills']).toEqual([
      { name: 'Android', level: '5', keywords: ['Kotlin'] },
      { name: 'Go' },
    ]);
    expect(shaped['languages']).toEqual([{ language: 'Polish', fluency: '5' }]);
  });

  it('moves a list of languages written in basics to the languages section', () => {
    const shaped = withSchemaShapes({
      basics: {
        name: 'Ada',
        languages: [{ language: 'French', fluency: 'Native' }],
      },
    });
    expect(shaped['languages']).toEqual([
      { language: 'French', fluency: 'Native' },
    ]);
    expect(shaped['basics']).not.toHaveProperty('languages');
    const text = withSchemaShapes({
      basics: { name: 'Ada', languages: 'English, French' },
    });
    expect(text['basics']).toMatchObject({ languages: 'English, French' });
  });

  it('reads awards written with name and issuer, and never says undefined', () => {
    const shaped = withSchemaShapes({
      basics: { name: 'Ada' },
      awards: [
        { name: 'Annual Award', issuer: 'The Institute' },
        { awarder: 'Company', summary: 'Two years running' },
      ],
    });
    expect(shaped['awards']).toEqual([
      {
        name: 'Annual Award',
        issuer: 'The Institute',
        title: 'Annual Award',
        awarder: 'The Institute',
      },
      { awarder: 'Company', summary: 'Two years running', title: '' },
    ]);
  });

  it('takes dates a theme could not read out of its HTML', () => {
    const none = '<div><time datetime="">Invalid Date</time> – Present</div>';
    expect(withoutInvalidDates(none)).toBe('<div></div>');
    const endOnly =
      '<div><time datetime="">Invalid Date</time> – <time datetime="2006-01-01">Jan 2006</time></div>';
    expect(withoutInvalidDates(endOnly)).toBe(
      '<div><time datetime="2006-01-01">Jan 2006</time></div>'
    );
    const undated =
      '<li><p class="text-muted"><small>Published on: undefined</small></p><p class="text-muted"><small>Issued on: </small></p></li>';
    expect(withoutInvalidDates(undated)).toBe('<li></li>');
    expect(
      withoutInvalidDates('<p><strong>undefined, </strong>Welcome</p>')
    ).toBe('<p>Welcome</p>');
    const dated = '<p class="text-muted"><small>Issued on: 2019-04</small></p>';
    expect(withoutInvalidDates(dated)).toBe(dated);
  });

  it('takes the dates elegant could not read out of its HTML', () => {
    const line = (text: string, extra = '') =>
      `<p class="text-muted${extra}"><small>${text}</small></p>`;
    for (const text of [
      'Published on: Invalid date',
      'Issued on: Invalid date',
      'Awarded on: Invalid date',
      'Invalid date - Invalid date',
      'Invalid date - Present',
    ])
      expect(
        withoutInvalidDates(`<li>${line(text, ' clear-margin')}</li>`)
      ).toBe('<li></li>');
    expect(withoutInvalidDates(line('Dec, 1988 - Invalid date'))).toBe(
      line('Dec, 1988')
    );
    expect(withoutInvalidDates(line('Invalid date - Dec, 2014'))).toBe(
      line('Dec, 2014')
    );
    const read = line('Sep, 2004 - Present');
    expect(withoutInvalidDates(read)).toBe(read);
  });

  it('takes the dates macchiato could not read out of its HTML', () => {
    const start = (d: string) => `<span class="startDate">${d}</span>`;
    const end = (d: string) => `<span class="endDate"> - ${d}</span>`;
    expect(
      withoutInvalidDates(
        `<h5>${start('02/2022')}\n${end('Invalid date')}</h5>`
      )
    ).toBe(`<h5>${start('02/2022')}\n</h5>`);
    expect(
      withoutInvalidDates(`<h5>${start('Invalid date')} ${end('Present')}</h5>`)
    ).toBe('<h5></h5>');
    expect(
      withoutInvalidDates(
        `<h5>${start('Invalid date')}${end('Invalid date')}</h5>`
      )
    ).toBe('<h5></h5>');
    expect(
      withoutInvalidDates(`<h5>${start('Invalid date')} ${end('12/2014')}</h5>`)
    ).toBe('<h5><span class="endDate">12/2014</span></h5>');
    const read = `<h5>${start('02/2022')} ${end('Present')}</h5>`;
    expect(withoutInvalidDates(read)).toBe(read);
  });

  it('takes images with no source out of the HTML', () => {
    expect(
      withoutEmptyImages('<p><img src= alt="avatar" class="a" /></p>')
    ).toBe('<p></p>');
    expect(withoutEmptyImages('<p><img src="" alt="avatar" /></p>')).toBe(
      '<p></p>'
    );
    expect(withoutEmptyImages("<p><img alt='x' src=''></p>")).toBe('<p></p>');
    const kept = '<img src="a.jpg" alt=""><img data-src="" src=b.png>';
    expect(withoutEmptyImages(kept)).toBe(kept);
    // holder.js placeholders, which no theme loads, go; the photo stays.
    expect(
      withoutEmptyImages(
        '<img class="a" data-src="holder.js/100x100" alt="Ada" src="https://x.test/a.png">'
      )
    ).toBe('<img class="a" alt="Ada" src="https://x.test/a.png">');
  });

  it('reads a photo written as an object (Reactive Resume) as its URL', () => {
    const shaped = withSchemaShapes({
      basics: {
        name: 'Ada',
        picture: { url: 'https://x.test/ada.png', size: 64 },
        image: { url: '', size: 64 },
        photo: 'https://x.test/kept.png',
      },
    });
    expect(shaped['basics']).toMatchObject({
      picture: 'https://x.test/ada.png',
      photo: 'https://x.test/kept.png',
    });
    expect(shaped['basics']).not.toHaveProperty('image');
  });

  it('drops a LinkedIn photo link past its expiry', () => {
    const photo = (e: number) =>
      `https://media.licdn.com/dms/image/C4D03AQH/profile-displayphoto-shrink_200_200/0/1?e=${e}&v=beta&t=x`;
    const shaped = withSchemaShapes({
      basics: {
        name: 'Ada',
        image: photo(1_600_000_000),
        photo: photo(4_102_444_800),
      },
    });
    expect(shaped['basics']).not.toHaveProperty('image');
    expect(shaped['basics']).toMatchObject({ photo: photo(4_102_444_800) });
  });

  it('drops a photo on a domain kept for examples', () => {
    const shaped = withSchemaShapes({
      basics: {
        name: 'Ada',
        picture: 'https://example.com/photo.jpg',
        image: 'http://photos.example/ada.png',
        photo: 'https://example.community/ada.png',
      },
    });
    expect(shaped['basics']).not.toHaveProperty('picture');
    expect(shaped['basics']).not.toHaveProperty('image');
    expect(shaped['basics']).toMatchObject({
      photo: 'https://example.community/ada.png',
    });
  });

  it('drops a photo given as a path, which only loads on its own site', () => {
    const shaped = withSchemaShapes({
      basics: {
        name: 'Ada',
        picture: './images/ada.jpg',
        image: 'file:///C:/Users/ada/photo.jpg',
        photo: '//cdn.ada.dev/ada.png',
      },
    });
    expect(shaped['basics']).not.toHaveProperty('picture');
    expect(shaped['basics']).not.toHaveProperty('image');
    expect(shaped['basics']).toMatchObject({ photo: '//cdn.ada.dev/ada.png' });
    expect(
      withSchemaShapes({
        basics: { name: 'Ada', image: 'data:image/png;base64,iVBORw0KGgo=' },
      })['basics']
    ).toMatchObject({ image: 'data:image/png;base64,iVBORw0KGgo=' });
  });

  it('names profiles from their address and drops empty ones', () => {
    expect(fixed['basics']).toMatchObject({
      name: '',
      profiles: [
        { url: 'https://github.com/ada', network: 'GitHub', username: 'ada' },
      ],
    });
    const named = withSchemaShapes({
      basics: {
        profiles: [
          { network: 'LinkedIn', url: 'https://www.linkedin.com/in/ada-l/' },
          { network: 'Blog', url: 'https://ada.github.io/' },
          { network: 'X', url: 'https://x.com/a', username: 'kept' },
          { network: 'LinkedIn' },
        ],
      },
    });
    expect(named['basics']).toMatchObject({
      profiles: [
        { username: 'ada-l' },
        { username: 'ada.github.io' },
        { username: 'kept' },
      ],
    });
  });

  it('reads the names fields had before schema 1.0', () => {
    const old = withSchemaShapes({
      basics: { picture: 'https://x.test/me.png', website: 'https://ada.dev' },
      work: [{ company: 'Engines', website: 'https://engines.test' }],
      education: [{ institution: 'U', gpa: '3.9' }],
      volunteer: [{ organization: 'O', website: 'https://o.test' }],
      publications: [{ name: 'P', website: 'https://p.test' }],
    });
    expect(old['basics']).toMatchObject({
      image: 'https://x.test/me.png',
      url: 'https://ada.dev',
    });
    expect(old['work']).toMatchObject([
      { name: 'Engines', url: 'https://engines.test' },
    ]);
    expect(old['education']).toMatchObject([{ score: '3.9' }]);
    expect(old['volunteer']).toMatchObject([{ url: 'https://o.test' }]);
    expect(old['publications']).toMatchObject([{ url: 'https://p.test' }]);
    const more = withSchemaShapes({
      basics: { headline: 'Engineer' },
      work: [{ name: 'W', start: '2020-01', end: '2021-02' }],
      projects: [{ name: 'P', website: 'https://p.test' }],
      certificates: [{ name: 'C', startDate: '2019-05' }],
      education: [{ institution: 'U', startDate: '2010' }],
    });
    expect(more['basics']).toMatchObject({ label: 'Engineer' });
    expect(more['work']).toMatchObject([
      { startDate: '2020-01', endDate: '2021-02' },
    ]);
    expect(more['projects']).toMatchObject([{ url: 'https://p.test' }]);
    expect(more['certificates']).toMatchObject([{ date: '2019-05' }]);
    // A certificate's start is its date; a school's isn't.
    expect(more['education']).not.toMatchObject([{ date: '2010' }]);
    // The current name wins when both are there.
    const both = withSchemaShapes({ work: [{ name: 'New', company: 'Old' }] });
    expect(both['work']).toMatchObject([{ name: 'New' }]);
  });

  it('gives links written without https:// their scheme', () => {
    const out = withSchemaShapes({
      basics: {
        url: 'www.ada.dev',
        profiles: [{ network: 'GitHub', url: 'github.com/ada' }],
      },
      projects: [
        { name: 'P', url: 'ada.dev/engine?v=1' },
        { name: 'Q', url: 'https://kept.test' },
        { name: 'R', url: 'not a link' },
      ],
    });
    expect(out['basics']).toMatchObject({
      url: 'https://www.ada.dev',
      profiles: [{ url: 'https://github.com/ada' }],
    });
    expect(out['projects']).toMatchObject([
      { url: 'https://ada.dev/engine?v=1' },
      { url: 'https://kept.test' },
      { url: 'not a link' },
    ]);
    // `website`, as older resumes write it, the same way.
    const older = withSchemaShapes({
      basics: { website: 'www.linkedin.com/in/ada/' },
      work: [{ name: 'Engines', website: 'engines.test' }],
    });
    expect(older['basics']).toMatchObject({
      website: 'https://www.linkedin.com/in/ada/',
    });
    expect(older['work']).toMatchObject([{ website: 'https://engines.test' }]);
  });

  it('puts right a scheme typed wrong', () => {
    const out = withSchemaShapes({
      basics: {
        url: 'hhttps://ada.dev',
        profiles: [{ url: 'htttps://gitlab.com/ada' }],
      },
      projects: [
        { name: 'A', url: 'https:/ada.dev/a' },
        { name: 'B', url: 'http//ada.dev' },
        { name: 'C', url: 'HTTPS://ada.dev' },
        { name: 'D', url: 'https://ada.dev' },
        { name: 'E', url: 'Private' },
      ],
    });
    expect(out['basics']).toMatchObject({
      url: 'https://ada.dev',
      profiles: [{ url: 'https://gitlab.com/ada' }],
    });
    expect(out['projects']).toMatchObject([
      { url: 'https://ada.dev/a' },
      { url: 'http://ada.dev' },
      { url: 'HTTPS://ada.dev' },
      { url: 'https://ada.dev' },
      { url: 'Private' },
    ]);
  });

  it('reads an end written as a word as none, and drops blank dates', () => {
    const dated = withSchemaShapes({
      basics: { name: 'Ada' },
      work: [
        { name: 'A', startDate: '2020-01', endDate: 'Present' },
        { name: 'B', startDate: '', endDate: ' current ' },
        { name: 'C', startDate: '2006-03-01T00:00:00.000Z', endDate: '2010' },
      ],
      publications: [{ name: 'P', releaseDate: '' }],
    });
    expect(dated['work']).toEqual([
      { name: 'A', startDate: '2020-01' },
      { name: 'B' },
      { name: 'C', startDate: '2006-03-01', endDate: '2010' },
    ]);
    expect(dated['publications']).toEqual([{ name: 'P' }]);
    const ranged = withSchemaShapes({
      education: [
        { institution: 'U', endDate: '2012-2014' },
        { institution: 'V', startDate: '2001 – 2004', endDate: '2005' },
      ],
      awards: [{ title: 'A', date: '2021-2022' }],
    });
    expect(ranged['education']).toEqual([
      { institution: 'U', startDate: '2012', endDate: '2014' },
      { institution: 'V', startDate: '2001', endDate: '2005' },
    ]);
    expect(ranged['awards']).toEqual([{ title: 'A', date: '2021-2022' }]);
  });

  it('reads present in other languages as none, and keeps a date with a note', () => {
    const dated = withSchemaShapes({
      work: [
        { name: 'A', startDate: '2020-01', endDate: 'Presente' },
        { name: 'B', startDate: '2019', endDate: 'actualmente' },
      ],
      education: [
        { institution: 'U', startDate: '2024', endDate: '2026 - Maestrando' },
        { institution: 'V', endDate: '2020-05 (expected)' },
        { institution: 'W', startDate: '2020-05 - 2021-06' },
      ],
      awards: [{ title: 'A', date: '2019, 2020' }],
      certificates: [{ name: 'C', date: 'Recent' }],
    });
    expect(dated['work']).toEqual([
      { name: 'A', startDate: '2020-01' },
      { name: 'B', startDate: '2019' },
    ]);
    expect(dated['education']).toEqual([
      { institution: 'U', startDate: '2024', endDate: '2026' },
      { institution: 'V', endDate: '2020-05' },
      { institution: 'W', startDate: '2020-05', endDate: '2021-06' },
    ]);
    expect(dated['awards']).toEqual([{ title: 'A', date: '2019' }]);
    expect(dated['certificates']).toEqual([{ name: 'C' }]);
  });

  it('reads entries in highlights as text', () => {
    expect(fixed['work']).toMatchObject([
      {
        highlights: ['Infusion pump: Built its firmware', 'Plain highlight'],
      },
    ]);
  });

  it('turns a map of skills into groups, a sentence into a reference, one entry into a list', () => {
    expect(fixed['skills']).toEqual([
      { name: 'backend', keywords: ['Node.js', 'Postgres'] },
      { name: 'frontend', keywords: ['React'] },
    ]);
    expect(fixed['references']).toEqual([
      { name: '', reference: 'Available upon request.' },
    ]);
    expect(fixed['awards']).toEqual([{ title: 'Best paper', awarder: 'ACM' }]);
    // Not an entry: renders as nothing rather than stopping the page.
    expect(fixed['interests']).toEqual([]);
  });

  it.each(themeSlugs)(
    'renders %s with them',
    { timeout: 30_000 },
    async (theme) => {
      for (const resume of [messy, rated, nulled]) {
        const html = await Effect.runPromise(renderTheme(theme, resume));
        expect(html).toMatch(/<meta[^>]+charset/i);
      }
    }
  );
});

describe('country codes', () => {
  it('reads codes, names and the usual abbreviations', () => {
    expect(regionCode('us')).toBe('US');
    expect(regionCode('USA')).toBe('US');
    expect(regionCode('India')).toBe('IN');
    expect(regionCode('Poland (Open to relocation)')).toBe('PL');
    expect(regionCode('Deutschland')).toBe('DE');
    expect(regionCode('XQ')).toBeUndefined();
    expect(regionCode('Planet Earth')).toBeUndefined();
  });

  it('gives themes that read codes a code, keeping what no code fits as the region', () => {
    const at = (countryCode: string) =>
      withRegionCodes('even', {
        basics: { location: { city: 'X', countryCode } },
      })['basics'];
    expect(at('USA')).toEqual({ location: { city: 'X', countryCode: 'US' } });
    expect(at('Planet Earth')).toEqual({
      location: { city: 'X', region: 'Planet Earth' },
    });
    // Other themes print what was written.
    expect(
      withRegionCodes('elegant', {
        basics: { location: { countryCode: 'USA' } },
      })
    ).toEqual({ basics: { location: { countryCode: 'USA' } } });
  });
});
