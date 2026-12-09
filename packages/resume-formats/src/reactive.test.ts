import { describe, expect, it } from 'vitest';
import { asJsonResume, isReactiveResume } from './reactive';
import { isoDate, periodOf } from './reactiveText';

/** Reactive Resume v4's export, as people put it in resume.json. */
const v4 = {
  basics: {
    name: 'Ada Lovelace',
    headline: 'Programmer',
    email: 'ada@example.com',
    phone: '+44 20 7946 0000',
    location: 'London, UK',
    url: { label: 'Site', href: 'https://ada.example' },
    picture: { url: 'https://ada.example/me.jpg', effects: { hidden: false } },
    customFields: [],
  },
  sections: {
    summary: {
      id: 'summary',
      visible: true,
      content: '<p>Writes the first programs.</p>',
    },
    profiles: {
      id: 'profiles',
      visible: true,
      items: [
        {
          id: 'p',
          visible: true,
          network: 'GitHub',
          username: 'ada',
          url: { href: 'https://github.com/ada', label: '' },
        },
      ],
    },
    experience: {
      id: 'experience',
      visible: true,
      items: [
        {
          id: 'e1',
          visible: true,
          company: 'Analytical Engines',
          position: 'Programmer',
          location: 'London',
          date: 'Jun 1842 - Present',
          url: { href: '', label: '' },
          summary:
            '<p>Notes on the engine.</p><ul><li><p>Bernoulli numbers</p></li><li>Loops &amp; cards</li></ul>',
        },
        {
          id: 'e2',
          visible: false,
          company: 'Hidden Co',
          position: 'X',
          date: '',
        },
      ],
    },
    education: {
      id: 'education',
      visible: true,
      items: [
        {
          id: 'ed',
          visible: true,
          institution: 'Home',
          studyType: 'Tutoring',
          area: 'Mathematics',
          score: '',
          date: '03/1832 – 05/1835',
          summary: '',
        },
      ],
    },
    skills: {
      id: 'skills',
      visible: true,
      items: [
        {
          id: 's',
          visible: true,
          name: 'Mathematics',
          description: 'Expert',
          level: 5,
          keywords: ['Calculus'],
        },
      ],
    },
    languages: {
      id: 'languages',
      visible: true,
      items: [
        {
          id: 'l',
          visible: true,
          name: 'French',
          description: 'Fluent',
          level: 4,
        },
      ],
    },
    certifications: {
      id: 'certifications',
      visible: true,
      items: [
        {
          id: 'c',
          visible: true,
          name: 'Society member',
          issuer: 'Royal Society',
          date: 'September 1840',
          url: { href: '' },
        },
      ],
    },
    awards: {
      id: 'awards',
      visible: false,
      items: [{ id: 'a', visible: true, title: 'Hidden section' }],
    },
  },
  metadata: { template: 'rhyhorn' },
};

/** v5: website as { url }, summary and picture at the top, dates as { start, end }. */
const v5 = {
  basics: {
    name: 'Grace Hopper',
    headline: 'Admiral',
    email: '',
    phone: '',
    location: '',
    website: { url: 'https://grace.example', label: 'Site' },
    customFields: [],
  },
  summary: {
    title: 'Summary',
    hidden: false,
    columns: 1,
    content: '<p>Compilers.</p>',
  },
  picture: { hidden: true, url: 'https://grace.example/me.jpg', size: 64 },
  sections: {
    projects: {
      id: 'projects',
      visible: true,
      items: [
        {
          id: 'p',
          visible: true,
          name: 'COBOL',
          description: '',
          summary: '<ul><li>Specs</li></ul>',
          dates: { start: '1959-01', end: null },
          keywords: [],
        },
      ],
    },
    experience: {
      id: 'experience',
      visible: true,
      items: [
        {
          id: 'w',
          visible: true,
          company: 'Navy',
          position: 'Officer',
          date: {
            start: '1943-12-01T00:00:00.000Z',
            end: '1986-08-14T00:00:00.000Z',
          },
          summary: '',
        },
      ],
    },
  },
  customSections: [],
  metadata: { layout: {} },
};

describe('a Reactive Resume export', () => {
  it('is recognised by its sections and metadata, and a JSON Resume is not', () => {
    expect(isReactiveResume(v4)).toBe(true);
    expect(isReactiveResume({ basics: { name: 'A' }, work: [] })).toBe(false);
    expect(asJsonResume({ basics: { name: 'A' } })).toEqual({
      basics: { name: 'A' },
    });
  });

  it('reads v4 into JSON Resume, leaving hidden entries and sections out', () => {
    expect(asJsonResume(v4)).toEqual({
      basics: {
        name: 'Ada Lovelace',
        label: 'Programmer',
        email: 'ada@example.com',
        phone: '+44 20 7946 0000',
        url: 'https://ada.example',
        image: 'https://ada.example/me.jpg',
        summary: 'Writes the first programs.',
        location: { city: 'London, UK' },
        profiles: [
          { network: 'GitHub', username: 'ada', url: 'https://github.com/ada' },
        ],
      },
      work: [
        {
          name: 'Analytical Engines',
          position: 'Programmer',
          location: 'London',
          startDate: '1842-06',
          summary: 'Notes on the engine.',
          highlights: ['Bernoulli numbers', 'Loops & cards'],
        },
      ],
      education: [
        {
          institution: 'Home',
          area: 'Mathematics',
          studyType: 'Tutoring',
          startDate: '1832-03',
          endDate: '1835-05',
        },
      ],
      certificates: [
        { name: 'Society member', issuer: 'Royal Society', date: '1840-09' },
      ],
      skills: [
        { name: 'Mathematics', level: 'Expert', keywords: ['Calculus'] },
      ],
      languages: [{ language: 'French', fluency: 'Fluent' }],
    });
  });

  it('reads v5: the website, the top-level summary, dates as start and end, a hidden photo left out', () => {
    expect(asJsonResume(v5)).toEqual({
      basics: {
        name: 'Grace Hopper',
        label: 'Admiral',
        url: 'https://grace.example',
        summary: 'Compilers.',
      },
      work: [
        {
          name: 'Navy',
          position: 'Officer',
          startDate: '1943-12-01',
          endDate: '1986-08-14',
        },
      ],
      projects: [
        { name: 'COBOL', highlights: ['Specs'], startDate: '1959-01' },
      ],
    });
  });

  it('keeps what a mixed file already has as JSON Resume', () => {
    const work = [{ name: 'Kept', position: 'As written' }];
    const basics = {
      name: 'Mixed',
      image: 'https://mixed.example/me.jpg',
      location: { city: 'Lagos', countryCode: 'NG' },
      profiles: [{ network: 'X', username: 'mixed' }],
    };
    expect(asJsonResume({ basics, work, sections: {}, metadata: {} })).toEqual({
      basics,
      work,
    });
  });
});

describe('its dates', () => {
  it.each([
    ['2020-06', '2020-06'],
    ['2020-06-15', '2020-06-15'],
    ['2020', '2020'],
    ['06/2020', '2020-06'],
    ['Jun 2020', '2020-06'],
    ['September 2019', '2019-09'],
    ['Noviembre 2019', '2019-11'],
    ['Grudzień 2021', '2021-12'],
    ['czerwca 2022', '2022-06'],
    ['25/12/2020', '2020-12'],
    ['03/04/2020', '2020'],
    ['soon', undefined],
  ])('%s is %s', (written, iso) => expect(isoDate(written)).toBe(iso));

  it.each([
    ['Jun 2020 - May 2021', { startDate: '2020-06', endDate: '2021-05' }],
    ['03/2019 – 05/2021', { startDate: '2019-03', endDate: '2021-05' }],
    ['2015-2019', { startDate: '2015', endDate: '2019' }],
    ['(2015–2019)', { startDate: '2015', endDate: '2019' }],
    ['2020-05 - Present', { startDate: '2020-05' }],
    ['06/2020 – Presente', { startDate: '2020-06' }],
    ['Luty 2024 - obecnie', { startDate: '2024-02' }],
    ['Since October 2020', { startDate: '2020-10' }],
    ['Jan 2020 - ', { startDate: '2020-01' }],
    ['', {}],
  ])('%s', (written, period) => expect(periodOf(written)).toEqual(period));
});
