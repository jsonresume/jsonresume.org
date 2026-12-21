import { describe, expect, it } from 'vitest';
import { fromText } from './rules';
import { headingOf } from './rulesSections';
import { projectsOf } from './rulesExtras';
import { languagesOf } from './rulesLanguages';

const read = (lines: string[]) => fromText(lines.join('\n')).resume;

describe('sections after the main ones', () => {
  it('reads projects, certificates, awards, volunteering, interests and languages', () => {
    const resume = read([
      'Ada Lovelace',
      'ada@example.com | +44 20 7946 0000',
      'Experience',
      'Software Engineer, Acme Corp (2020 – Present)',
      'Projects',
      'Gitlytics | Python, Flask, React | June 2020 – Present',
      '• Built a dashboard of commit statistics for',
      'teams of any size',
      '• Deployed it with Docker',
      'Notes App – github.com/ada/notes',
      'A note-taking app that syncs offline edits.',
      'Certifications',
      'AWS Certified Developer – Associate, 2022',
      'Certified Scrum Master',
      'Honors & Awards',
      "Dean's List (2019)",
      'Volunteer Experience',
      'Mentor, Code Club (2018 – 2020)',
      '- Taught Scratch to 20 children',
      'Languages',
      'English (Native), Spanish – B2, German: basic',
      'Interests',
      'Chess, hiking, open source',
    ]);
    expect(resume).toMatchObject({
      projects: [
        {
          name: 'Gitlytics',
          keywords: ['Python', 'Flask', 'React'],
          startDate: '2020-06',
          highlights: [
            'Built a dashboard of commit statistics for teams of any size',
            'Deployed it with Docker',
          ],
        },
        {
          name: 'Notes App',
          url: 'https://github.com/ada/notes',
          description: 'A note-taking app that syncs offline edits.',
        },
      ],
      certificates: [
        { name: 'AWS Certified Developer – Associate', date: '2022' },
        { name: 'Certified Scrum Master' },
      ],
      awards: [{ title: "Dean's List", date: '2019' }],
      volunteer: [
        {
          organization: 'Code Club',
          position: 'Mentor',
          startDate: '2018',
          endDate: '2020',
          highlights: ['Taught Scratch to 20 children'],
        },
      ],
      languages: [
        { language: 'English', fluency: 'Native' },
        { language: 'Spanish', fluency: 'B2' },
        { language: 'German', fluency: 'basic' },
      ],
      interests: [
        { name: 'Chess' },
        { name: 'hiking' },
        { name: 'open source' },
      ],
    });
  });

  it('keeps a Languages list of programming languages as skills', () => {
    expect(languagesOf(['Java', 'Python', 'TypeScript']).languages).toEqual([]);
    const resume = read([
      'Grace Hopper',
      'grace@example.com',
      'Skills',
      'Go, Kubernetes',
      'Languages',
      'Java, Python, TypeScript',
    ]) as { skills?: Array<{ name?: string; keywords?: string[] }> };
    expect(JSON.stringify(resume.skills)).toContain('TypeScript');
    expect(resume).not.toHaveProperty('languages');
  });

  it('names a section only when every part of a joined heading is one', () => {
    expect(headingOf('Honors & Awards')).toBe('awards');
    expect(headingOf('Licenses and Certifications')).toBe('certificates');
    expect(headingOf('Languages & Frameworks')).toBeUndefined();
    expect(headingOf('Training & Development')).toBeUndefined();
    expect(headingOf('Skills & Tools')).toBe('skills');
  });

  it('starts a project at each name line, not at its prose', () => {
    expect(
      projectsOf([
        'Tracker: a habit tracker for teams',
        'Weather Bot',
        'Posts the forecast to Slack every morning.',
      ])
    ).toEqual([
      { name: 'Tracker', description: 'a habit tracker for teams' },
      {
        name: 'Weather Bot',
        description: 'Posts the forecast to Slack every morning.',
      },
    ]);
  });

  it('reads the shapes people write languages in', () => {
    expect(
      languagesOf([
        'Native English',
        'Spanish (B2).',
        'Brazilian Portuguese (native)',
        'Python',
      ])
    ).toEqual({
      languages: [
        { language: 'English', fluency: 'Native' },
        { language: 'Spanish', fluency: 'B2' },
        { language: 'Brazilian Portuguese', fluency: 'native' },
      ],
      rest: ['Python'],
    });
    expect(languagesOf(['Fluent in English and Spanish']).languages).toEqual([
      { language: 'English', fluency: 'Fluent' },
      { language: 'Spanish', fluency: 'Fluent' },
    ]);
  });

  it('reads project links, stacks, years and dates on the next line', () => {
    expect(
      projectsOf([
        'Dashboard | Node.js/Express, React',
        'Notes App (github.com/ada/notes)',
        'Weather Bot (2021) | Go',
        'Gitlytics | Python, Flask',
        'June 2020 – Present',
      ])
    ).toEqual([
      { name: 'Dashboard', keywords: ['Node.js/Express', 'React'] },
      { name: 'Notes App', url: 'https://github.com/ada/notes' },
      { name: 'Weather Bot', startDate: '2021', keywords: ['Go'] },
      {
        name: 'Gitlytics',
        keywords: ['Python', 'Flask'],
        startDate: '2020-06',
      },
    ]);
  });

  it('keeps certificate names without the month, interests as a sentence', () => {
    const resume = read([
      'Ada Lovelace',
      'ada@example.com',
      'Certifications',
      'AWS Certified Solutions Architect – Amazon Web Services, Mar 2023',
      'AWS Certified Developer – Associate (03/2023)',
      'CompTIA Security+, CompTIA, 2019',
      'Lean Six Sigma Green Belt | ASQ',
      'PMP, CSM, ITIL v4',
      'Certified Scrum Master – Scrum Alliance, Inc.',
      'Oracle Certified Professional, Java SE 11 Developer',
      'Interests',
      'I enjoy hiking, reading and photography.',
    ]);
    expect(resume).toMatchObject({
      certificates: [
        {
          name: 'AWS Certified Solutions Architect',
          issuer: 'Amazon Web Services',
          date: '2023',
        },
        { name: 'AWS Certified Developer – Associate', date: '2023' },
        { name: 'CompTIA Security+', issuer: 'CompTIA', date: '2019' },
        { name: 'Lean Six Sigma Green Belt', issuer: 'ASQ' },
        { name: 'PMP, CSM, ITIL v4' },
        { name: 'Certified Scrum Master', issuer: 'Scrum Alliance, Inc.' },
        { name: 'Oracle Certified Professional, Java SE 11 Developer' },
      ],
      interests: [{ name: 'I enjoy hiking, reading and photography' }],
    });
  });

  it('finds languages with their fluency under another heading', () => {
    const resume = read([
      'Ada Lovelace',
      'ada@example.com',
      'Skills',
      'Salesforce, HubSpot',
      'Languages German',
      'Native speaker',
      'ENGLISH',
      'Full professional',
      'French: Professional working',
    ]) as { skills?: unknown; languages?: unknown };
    expect(resume.languages).toEqual([
      { language: 'German', fluency: 'Native speaker' },
      { language: 'English', fluency: 'Full professional' },
      { language: 'French', fluency: 'Professional working' },
    ]);
    expect(JSON.stringify(resume.skills)).not.toMatch(/German|Native/);
  });

  it('leaves a lone language, or languages without fluency, where they are', () => {
    const lone = read([
      'Ada Lovelace',
      'Experience',
      'Translator, Acme 2019 - 2021',
      'English',
      'Native speaker',
    ]) as { languages?: unknown };
    expect(lone.languages).toBeUndefined();
    const bare = read(['Ada Lovelace', 'Skills', 'German', 'English']) as {
      languages?: unknown;
    };
    expect(bare.languages).toBeUndefined();
    const titles = read([
      'Ada Lovelace',
      'Summary',
      'Fluent in English',
      'Fluent in Spanish',
      'Experience',
      'Native English Teacher',
      'Conversational Spanish Tutor',
      'Acme, 2019 - 2021',
    ]) as { languages?: unknown; work?: unknown };
    expect(titles.languages).toBeUndefined();
    expect(JSON.stringify(titles.work)).toMatch(/Spanish Tutor/);
  });
});
