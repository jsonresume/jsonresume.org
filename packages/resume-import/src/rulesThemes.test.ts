import { describe, expect, it } from 'vitest';
import { fromText } from './rules';
import { headingOf } from './rulesBasics';

/** Lines as our own themes' PDFs print them (scripts/import-pdf-fixtures.ts). */
const read = (lines: string[]) =>
  fromText(['Ada Lovelace', 'ada@example.com', ...lines].join('\n')).resume;

describe('resumes printed by themes', () => {
  it('reads a fluency on the line under its language', () => {
    expect(
      read([
        'Languages',
        'German',
        'Native speaker',
        'English',
        'Full professional',
        'Spanish',
      ])
    ).toMatchObject({
      languages: [
        { language: 'German', fluency: 'Native speaker' },
        { language: 'English', fluency: 'Full professional' },
        { language: 'Spanish' },
      ],
    });
  });

  it('reads languages after a space, and several on one line', () => {
    expect(
      read([
        'Languages',
        'German Native speaker',
        'English — Full professional French — Professional working',
      ])
    ).toMatchObject({
      languages: [
        { language: 'German', fluency: 'Native speaker' },
        { language: 'English', fluency: 'Full professional' },
        { language: 'French', fluency: 'Professional working' },
      ],
    });
  });

  it('keeps a Languages list of programming languages as skills', () => {
    const r = read(['Languages', 'TypeScript', 'Native speaker']);
    expect(r).not.toHaveProperty('languages');
  });

  it('reads a job still held, printed with its start only', () => {
    expect(
      read([
        'Experience',
        'Senior Account Manager',
        'Alpenstack',
        'Feb 2021',
        'Data platform for banks.',
        'Account Executive Mar 2018 – Jan 2021',
        'SwissDocs',
        'Sold to mid-sized companies.',
      ])
    ).toMatchObject({
      work: [
        {
          position: 'Senior Account Manager',
          name: 'Alpenstack',
          startDate: '2021-02',
          highlights: ['Data platform for banks.'],
        },
        {
          position: 'Account Executive',
          name: 'SwissDocs',
          startDate: '2018-03',
          endDate: '2021-01',
        },
      ],
    });
    expect(
      read(['Experience', 'Senior Engineer Feb, 2021', 'Acme', 'Built it.'])
    ).toMatchObject({
      work: [
        { position: 'Senior Engineer', name: 'Acme', startDate: '2021-02' },
      ],
    });
  });

  it('leaves a year in a sentence alone', () => {
    const r = read([
      'Experience',
      'Engineer, Acme',
      'Jan 2019 – Dec 2020',
      'Grew revenue in Mar 2020',
      'Shipped the app.',
    ]) as { work?: unknown[] };
    expect(r.work).toHaveLength(1);
  });

  it('knows numbered and translated headings', () => {
    expect(headingOf('03 / Skills')).toBe('skills');
    expect(headingOf('2. Experience')).toBe('work');
    expect(headingOf('Berufserfahrung')).toBe('work');
    expect(headingOf('Experiencia laboral')).toBe('work');
    expect(headingOf('Expérience professionnelle')).toBe('work');
    expect(headingOf('Formação')).toBe('education');
    expect(headingOf('Compétences')).toBe('skills');
    expect(headingOf('Idiomas')).toBe('languages');
    expect(headingOf('職歴')).toBe('work');
    expect(headingOf('스킬')).toBeUndefined();
    expect(headingOf('3 Engineers')).toBeUndefined();
  });
});
