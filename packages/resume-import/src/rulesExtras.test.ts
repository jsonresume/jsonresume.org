import { describe, expect, it } from 'vitest';
import { fromText } from './rules';
import { headingOf } from './rulesBasics';
import { languagesOf, projectsOf } from './rulesExtras';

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
    expect(languagesOf(['Java, Python, TypeScript'])).toBeUndefined();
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
});
