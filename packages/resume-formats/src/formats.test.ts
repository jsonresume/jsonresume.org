import resume from '@jsonresume/sample-data/complete-resume.json';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { formatResume } from './formats';
import { qrPng } from './qr';
import { isDeadPhoto, isExampleUrl } from './read';
import { toRenderCv } from './rendercv';
import { toText } from './text';

describe('formatResume', () => {
  it('serves JSON as given, indented', () => {
    const { body, contentType } = formatResume('json', resume);
    expect(JSON.parse(body)).toEqual(resume);
    expect(contentType).toBe('application/json; charset=utf-8');
  });

  it('serves YAML that reads back to the same resume', () => {
    expect(parse(formatResume('yaml', resume).body)).toEqual(resume);
  });
});

describe('toText', () => {
  const output = toText(resume);

  it('starts with the name and has every section with entries', () => {
    expect(output.startsWith(`${resume.basics.name}\n`)).toBe(true);
    for (const title of [
      'SUMMARY',
      'WORK',
      'EDUCATION',
      'SKILLS',
      'LANGUAGES',
    ]) {
      expect(output).toContain(`${title}\n${'='.repeat(title.length)}`);
    }
  });

  it('names the employer written as company (before schema 1.0)', () => {
    expect(
      toText({ work: [{ company: 'Engines', position: 'Programmer' }] })
    ).toContain('Engines');
    expect(
      toRenderCv({ work: [{ company: 'Engines', position: 'Programmer' }] })
    ).toContain('company: Engines');
  });

  it('reads website and gpa, the names before schema 1.0', () => {
    const text = toText({
      basics: { name: 'Ada', website: 'https://ada.dev' },
      education: [{ institution: 'MIT', studyType: 'BSc', gpa: '3.9' }],
    });
    expect(text).toContain('https://ada.dev');
    expect(text).toContain('BSc, 3.9');
    const linkedIn = toText({
      basics: { name: 'Ada', headline: 'Engineer' },
      certificates: [{ name: 'CKA', startDate: '2019-05' }],
    });
    expect(linkedIn).toContain('Engineer');
    expect(linkedIn).toContain('2019');
    expect(
      toRenderCv({ basics: { name: 'Ada', website: 'https://ada.dev' } })
    ).toContain('website: https://ada.dev');
  });

  it('keeps the score with the degree', () => {
    const text = toText({
      education: [
        { institution: 'MIT', studyType: 'BSc', area: 'Physics', score: '3.9' },
      ],
    });
    expect(text).toContain('BSc, Physics, 3.9');
  });

  it('writes inline Markdown as its words', () => {
    const text = toText({
      basics: { summary: 'Engineer who **ships**.' },
      work: [
        {
          name: 'Acme',
          summary: 'Led the `api` team.',
          highlights: ['Cut costs *40%* with [Rust](https://rust-lang.org)'],
        },
      ],
    });
    expect(text).toContain('Engineer who ships.');
    expect(text).toContain('Led the api team.');
    expect(text).toContain('Cut costs 40% with Rust');
    expect(text).not.toMatch(/\*|`|\]\(/);
  });

  it('heads a career break as one, with its dates', () => {
    const text = toText({
      work: [
        {
          type: 'career-break',
          startDate: '2021-03',
          endDate: '2022-01',
          summary: 'Caring for family.',
        },
      ],
    });
    expect(text).toContain('Career break');
    expect(text).toContain('Caring for family.');
    // A titled entry keeps its own title.
    expect(
      toText({ work: [{ type: 'career-break', position: 'Sabbatical' }] })
    ).not.toContain('Career break');
  });

  it('writes structured locations and dates as text', () => {
    expect(output).not.toContain('[object Object]');
    const job = resume.work[0];
    expect(output).toContain(
      `${job?.startDate} – ${job?.endDate ?? 'present'}`
    );
  });

  it('copes with a sparse or odd resume', () => {
    expect(
      toText({
        basics: {
          name: 'Ada',
          location: { city: 'London', countryCode: 'GB' },
        },
        work: [{ name: 'Engines', endDate: '1843' }, 'junk'],
        skills: 'not a list',
      })
    ).toBe('Ada\nLondon, GB\n\nWORK\n====\n\nEngines\nuntil 1843\n');
    expect(toText({})).toBe('\n');
  });
});

describe('toRenderCv', () => {
  it('writes a local phone number internationally, in the resume’s country', () => {
    const phoneOf = (phone: string, countryCode?: string) =>
      toRenderCv({ basics: { name: 'Ada', phone, location: { countryCode } } });
    expect(phoneOf('0411 021 021', 'AU')).toContain('phone: +61 411 021 021');
    expect(phoneOf('(415) 555-2671', 'us')).toContain('phone: +1 415 555 2671');
    expect(phoneOf('+44 20 7946 0958')).toContain('phone: +44 20 7946 0958');
    // No country to read it in, or not a number there: left out.
    expect(phoneOf('0411 021 021')).not.toContain('phone:');
    expect(phoneOf('12', 'AU')).not.toContain('phone:');
  });

  const cv = parse(formatResume('rendercv', resume).body).cv;

  it('carries the person and each section RenderCV has entries for', () => {
    expect(cv.name).toBe(resume.basics.name);
    expect(cv.sections.experience[0].company).toBe(resume.work[0]?.name);
    expect(cv.sections.education.length).toBe(resume.education.length);
    expect(cv.sections.skills[0]).toEqual({
      label: resume.skills[0]?.name,
      details: resume.skills[0]?.keywords.join(', '),
    });
  });

  it('keeps only networks, phones and dates RenderCV accepts', () => {
    const out = parse(
      toRenderCv({
        basics: {
          name: 'Ada',
          phone: '0400 000 000',
          profiles: [
            { network: 'Twitter', username: 'ada' },
            { network: 'Myspace', username: 'ada' },
          ],
        },
        work: [{ name: 'Engines', startDate: 'spring 1843' }],
        skills: [{ name: 'Maths' }],
      })
    ).cv;
    expect(out.phone).toBeUndefined();
    expect(out.social_networks).toEqual([{ network: 'X', username: 'ada' }]);
    expect(out.sections.experience).toEqual([{ company: 'Engines' }]);
    expect(out.sections.skills).toBeUndefined();
  });

  it('copes with an empty resume', () => {
    expect(parse(toRenderCv({}))).toEqual({ cv: {} });
  });
});

describe('qrPng', () => {
  it('draws a PNG', async () => {
    const png = await qrPng('https://jsonresume.org/@ada');
    expect([...png.slice(1, 4)].map((c) => String.fromCharCode(c))).toEqual([
      'P',
      'N',
      'G',
    ]);
  });
});

describe('isExampleUrl', () => {
  it('knows the domains kept for examples, and only those', () => {
    expect(isExampleUrl('https://example.com/photo.jpg')).toBe(true);
    expect(isExampleUrl('http://www.example.org')).toBe(true);
    expect(isExampleUrl('https://me@cdn.example:8080/a.png')).toBe(true);
    expect(isExampleUrl('https://example.community/a.png')).toBe(false);
    expect(isExampleUrl('https://notexample.com/a.png')).toBe(false);
    expect(isExampleUrl('https://avatars.githubusercontent.com/u/1')).toBe(
      false
    );
  });
});

describe('isDeadPhoto', () => {
  const now = Date.parse('2026-11-30T00:00:00Z');
  const linkedin = (e: number) =>
    `https://media.licdn.com/dms/image/C4D03AQH/x/0/1?e=${e}&v=beta&t=abc`;
  it('knows example photos and LinkedIn links past their expiry', () => {
    expect(isDeadPhoto('https://example.com/photo.jpg', now)).toBe(true);
    expect(isDeadPhoto(linkedin(1_700_000_000), now)).toBe(true);
    expect(isDeadPhoto(linkedin(1_800_000_000), now)).toBe(false);
    expect(
      isDeadPhoto('https://media.licdn.com/media/AAYQAQSOAAgAAQ.png', now)
    ).toBe(false);
    expect(isDeadPhoto('https://cdn.example.org/x?e=1', now)).toBe(true);
    expect(isDeadPhoto('https://other.com/a.png?e=1600000000', now)).toBe(
      false
    );
  });
});
