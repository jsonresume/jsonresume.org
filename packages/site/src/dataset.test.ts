import { describe, expect, it } from 'vitest';
import { dataset } from './dataset';

describe('dataset', () => {
  it('describes a trends page as a Dataset with its JSON', () => {
    expect(
      dataset({
        name: 'Rust in Hacker News job posts',
        description: 'x'.repeat(60),
        path: '/jobs/trends/rust',
        apiPath: '/api/trends/skills/rust',
        from: '2025-09',
        to: '2026-11',
        keywords: ['Rust'],
      })
    ).toEqual({
      '@context': 'https://schema.org',
      '@type': 'Dataset',
      name: 'Rust in Hacker News job posts',
      description: 'x'.repeat(60),
      url: 'https://jsonresume.org/jobs/trends/rust',
      keywords: ['Rust'],
      isAccessibleForFree: true,
      creator: {
        '@type': 'Organization',
        name: 'JSON Resume',
        url: 'https://jsonresume.org',
      },
      temporalCoverage: '2025-09/2026-11',
      isBasedOn: 'https://news.ycombinator.com/submitted?id=whoishiring',
      distribution: [
        {
          '@type': 'DataDownload',
          encodingFormat: 'application/json',
          contentUrl: 'https://jsonresume.org/api/trends/skills/rust',
        },
      ],
    });
  });
});
