import { describe, expect, it } from 'vitest';
import { MAX_TECHNOLOGIES, seekingPost } from './seekingPost';

const URL = 'https://jsonresume.org/@jane';

describe('seekingPost', () => {
  it('fills the thread’s template from the resume and preferences', () => {
    const { text, gaps } = seekingPost(
      {
        basics: {
          label: 'Backend engineer',
          email: 'jane@example.com',
          summary: 'Ten years of payments systems.\nLikes   boring tech.',
          location: { city: 'Berlin', region: 'Berlin', countryCode: 'de' },
        },
        skills: [
          { name: 'Backend', keywords: ['Go', 'golang', 'PostgreSQL'] },
          { name: 'TypeScript' },
        ],
      },
      URL,
      { workplaces: ['remote_global', 'hybrid'] }
    );
    expect(text).toBe(
      [
        'Location: Berlin, Germany',
        'Remote: Yes, or on site',
        'Willing to relocate:',
        'Technologies: Backend, Go, PostgreSQL, TypeScript',
        `Résumé/CV: ${URL}`,
        'Email: jane@example.com',
        'Backend engineer. Ten years of payments systems. Likes boring tech.',
      ].join('\n\n')
    );
    // Relocating is never stated anywhere: always theirs to fill in.
    expect(gaps).toEqual(['relocate']);
  });

  it('leaves what nothing states blank, and says which', () => {
    const { text, gaps } = seekingPost({ basics: {} }, URL, {
      workplaces: [],
    });
    expect(text.split('\n\n')).toEqual([
      'Location:',
      'Remote:',
      'Willing to relocate:',
      'Technologies:',
      `Résumé/CV: ${URL}`,
      'Email:',
    ]);
    expect(gaps).toEqual([
      'location',
      'remote',
      'relocate',
      'technologies',
      'email',
    ]);
  });

  it('reads an older plain-text location, says No to office-only, and caps skills', () => {
    const many = Array.from({ length: 30 }, (_, i) => ({ name: `Tool${i}` }));
    const { text } = seekingPost(
      { basics: { location: ' Lisbon ' }, skills: many },
      URL,
      { workplaces: ['onsite'] }
    );
    const lines = text.split('\n\n');
    expect(lines[0]).toBe('Location: Lisbon');
    expect(lines[1]).toBe('Remote: No');
    expect(lines[3]?.split(', ')).toHaveLength(MAX_TECHNOLOGIES);
  });

  it('cuts a long summary at a word', () => {
    const summary = `${'word '.repeat(120)}end`;
    const { text } = seekingPost({ basics: { summary } }, URL, {
      workplaces: [],
    });
    const about = text.split('\n\n').at(-1) ?? '';
    expect(about.endsWith('word…')).toBe(true);
    expect(about.length).toBeLessThanOrEqual(401);
  });
});
