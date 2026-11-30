import { Effect, Schema } from 'effect';
import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import { THEME_NAMES } from '@jsonresume/theme-metadata';
import { ensureHtmlCharset } from './charset.ts';
import { renderTheme, ResumeDocument, themeSlugs } from './render.ts';

const resume = Schema.decodeUnknownSync(ResumeDocument)(
  createRequire(import.meta.url)('@jsonresume/sample-data/complete-resume.json')
);

const render = (theme: string) => Effect.runPromise(renderTheme(theme, resume));
const name = 'Jane Developer';

describe('renderTheme', () => {
  it('knows every gallery theme', () => {
    expect([...themeSlugs].sort()).toEqual([...THEME_NAMES].sort());
    expect(themeSlugs).toContain('elegant');
  });

  it.each(themeSlugs)('renders %s', { timeout: 30_000 }, async (theme) => {
    const html = await render(theme);
    expect(html).toMatch(/<meta[^>]+charset/i);
    expect(html).toContain(name);
  });

  it.each(themeSlugs)('renders %s with only a name', async (theme) => {
    const html = await Effect.runPromise(
      renderTheme(theme, { basics: { name: 'Ada Lovelace' } })
    );
    expect(html).toContain('Ada Lovelace');
  });

  it.each(themeSlugs)(
    'shows the title, email, employer and role in %s',
    async (theme) => {
      const html = await Effect.runPromise(
        renderTheme(theme, {
          basics: {
            name: 'Ada Lovelace',
            label: 'Mathematician',
            email: 'ada@engines.example',
          },
          work: [
            { name: 'Analytical Engines', position: 'Programmer' },
            // The schema's name for it before 1.0, still in 24% of jobs.
            { company: 'Difference Engines', position: 'Engineer' },
          ],
        })
      );
      expect(html).toContain('Analytical Engines');
      expect(html).toContain('Difference Engines');
      expect(html).toContain('Programmer');
      // Five themes passed core's ContactInfo the wrong props and showed no
      // contact line; professional never showed the label (2026-11-30).
      expect(html).toContain('ada@engines.example');
      expect(html).toContain('Mathematician');
    }
  );

  // kendall and jacrys hid Languages for everyone (2026-11-30).
  it.each(['kendall', 'jacrys'])('shows languages in %s', async (theme) => {
    const html = await Effect.runPromise(
      renderTheme(theme, {
        basics: { name: 'Ada Lovelace' },
        languages: [{ language: 'Esperanto', fluency: 'Fluent' }],
      })
    );
    expect(html).toContain('Esperanto');
    expect(html).toContain('Fluent');
  });

  it('renders Handlebars themes again after others load', async () => {
    await render('macchiato');
    await render('pumpkin');
    expect(await render('macchiato')).toContain(name);
  });
  it('renders a supplied photo and website in the actual Tan template', async () => {
    const html = await Effect.runPromise(
      renderTheme('tan-responsive', {
        basics: {
          name: 'Sample',
          image: 'https://example.com/photo.jpg',
          url: 'https://example.com',
        },
      })
    );
    // Mustache entity-escapes slashes in attribute values.
    const decoded = html.replace(/&#x2f;/gi, '/');
    expect(decoded).toContain('src="https://example.com/photo.jpg"');
    expect(decoded).toContain('href="https://example.com"');
  });
  it('leaves the photo out of minyma and Tan when the resume has none', async () => {
    for (const theme of ['minyma', 'tan-responsive']) {
      const without = await Effect.runPromise(
        renderTheme(theme, { basics: { name } })
      );
      expect(without, theme).not.toContain('alt="avatar"');
      const html = await Effect.runPromise(
        renderTheme(theme, {
          basics: { name, image: 'https://example.com/photo.jpg' },
        })
      );
      expect(html.replace(/&#x2f;/gi, '/'), theme).toContain(
        'https://example.com/photo.jpg'
      );
    }
  });
  it('preserves achievement bullets and current employer names in Claude', async () => {
    const html = await Effect.runPromise(
      renderTheme('claude', {
        basics: { name: 'Sample' },
        work: [
          {
            name: 'Current Employer',
            position: 'Engineer',
            highlights: ['Distinct achievement <text>'],
          },
        ],
      })
    );
    expect(html).toContain('Current Employer');
    expect(html).toContain('Distinct achievement &lt;text&gt;');
  });

  it('keeps dates in English after lucide, which is French', async () => {
    const english = await render('elegant');
    expect(await render('lucide')).toMatch(/janv\.|févr\.|sept\.|déc\./i);
    expect(await render('elegant')).toBe(english);
  });

  it('leaves out a date line when the entry has no date (elegant)', async () => {
    const undated = Schema.decodeUnknownSync(ResumeDocument)({
      basics: { name },
      publications: [{ name: 'Backbone Tutorials', publisher: 'Self' }],
      certificates: [{ name: 'CKA', issuer: 'CNCF' }],
      awards: [{ title: 'Best talk', awarder: 'JSConf', date: '2019-04' }],
    });
    const html = await Effect.runPromise(renderTheme('elegant', undated));
    expect(html).toContain('Backbone Tutorials');
    expect(html).toContain('CKA');
    expect(html).not.toMatch(/Published on|Issued on|undefined/);
    expect(html).toContain('Awarded on: Apr 01, 2019');
  });

  it('shows a page without the dates a theme stopped on (pumpkin)', async () => {
    const odd = Schema.decodeUnknownSync(ResumeDocument)({
      basics: { name },
      awards: [{ title: 'Best talk', awarder: 'JSConf', date: '2021-2022' }],
    });
    const html = await Effect.runPromise(renderTheme('pumpkin', odd));
    expect(html).toContain('Best talk');
  });

  it('fails for an unknown theme', async () => {
    const error = await Effect.runPromise(
      Effect.flip(renderTheme('nope', resume))
    );
    expect(error._tag).toBe('ThemeNotFound');
  });
});

describe('ensureHtmlCharset', () => {
  it('adds a charset inside <head>', () => {
    expect(
      ensureHtmlCharset('<html><head><title>x</title></head></html>')
    ).toBe('<html><head><meta charset="utf-8"><title>x</title></head></html>');
  });

  it('leaves a declared charset alone', () => {
    const html = '<head><meta charset="iso-8859-1"></head>';
    expect(ensureHtmlCharset(html)).toBe(html);
  });
});
