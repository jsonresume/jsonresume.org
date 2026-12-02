import { describe, expect, it } from 'vitest';
import { registryRedirect } from './registry';

const from = (path: string) =>
  registryRedirect(new URL(path, 'https://registry.jsonresume.org'));

describe('registryRedirect', () => {
  it('moves resumes to /@username, keeping format and query', () => {
    expect(from('/thomasdavis')).toBe('https://jsonresume.org/@thomasdavis');
    expect(from('/ThomasDavis.json')).toBe(
      'https://jsonresume.org/@thomasdavis.json'
    );
    expect(from('/thomasdavis?theme=even&gistname=cv.json')).toBe(
      'https://jsonresume.org/@thomasdavis?theme=even&gistname=cv.json'
    );
    expect(from('/thomasdavis.html')).toBe(
      'https://jsonresume.org/@thomasdavis'
    );
    expect(from('/thomasdavis.pdf')).toBe(
      'https://jsonresume.org/@thomasdavis.pdf'
    );
    expect(from('/api/thomasdavis.yaml')).toBe(
      'https://jsonresume.org/@thomasdavis.yaml'
    );
  });

  it('sends pages under a username to their new homes', () => {
    expect(from('/thomasdavis/dashboard')).toBe(
      'https://jsonresume.org/dashboard'
    );
    expect(from('/ThomasDavis/timeline')).toBe(
      'https://jsonresume.org/@thomasdavis/timeline'
    );
    expect(from('/thomasdavis/ats')).toBe(
      'https://jsonresume.org/dashboard/editor?panel=check'
    );
    expect(from('/thomasdavis/letter')).toBe(
      'https://jsonresume.org/dashboard/pathways'
    );
    expect(from('/thomasdavis/json')).toBe(
      'https://jsonresume.org/@thomasdavis.json'
    );
    expect(from('/thomasdavis/nope')).toBe('https://jsonresume.org/registry');
    expect(from('/explore')).toBe('https://jsonresume.org/explore');
  });

  it('sends pages with a counterpart to it', () => {
    expect(from('/login')).toBe('https://jsonresume.org/signin');
    expect(from('/editor')).toBe('https://jsonresume.org/dashboard/editor');
    expect(from('/docs/schema')).toBe('https://jsonresume.org/docs');
    expect(from('/jobs')).toBe('https://jsonresume.org/jobs');
    expect(from('/jobs/49922593')).toBe('https://jsonresume.org/jobs/49922593');
    expect(from('/my-jobs')).toBe('https://jsonresume.org/dashboard/jobs');
    expect(from('/pathways')).toBe('https://jsonresume.org/dashboard/pathways');
    expect(from('/api-keys')).toBe('https://jsonresume.org/dashboard/settings');
    expect(from('/api/v1/jobs?top=5')).toBe(
      'https://jsonresume.org/api/v1/jobs?top=5'
    );
  });

  it('sends this site’s own sections to the same path, not to a resume', () => {
    expect(from('/themes')).toBe('https://jsonresume.org/themes');
    expect(from('/themes/elegant')).toBe(
      'https://jsonresume.org/themes/elegant'
    );
    expect(from('/blog/first-service-integration')).toBe(
      'https://jsonresume.org/blog/first-service-integration'
    );
    expect(from('/schema')).toBe('https://jsonresume.org/schema');
    expect(from('/examples?role=nurse')).toBe(
      'https://jsonresume.org/examples?role=nurse'
    );
  });

  it('sends the files every site has to the same file here', () => {
    expect(from('/robots.txt')).toBe('https://jsonresume.org/robots.txt');
    expect(from('/favicon.ico')).toBe('https://jsonresume.org/favicon.ico');
    expect(from('/apple-touch-icon.png')).toBe(
      'https://jsonresume.org/apple-touch-icon.png'
    );
  });

  it('sends everything else to the page about the move', () => {
    for (const path of [
      '/',
      '/thomasdavis/jobs/graph',
      '/api/jobs/123',
      '/api/jobs',
      '/api/letter',
      '/not_a_user',
      '/%E0%A4%A',
      '/similarity',
    ]) {
      expect(from(path)).toBe('https://jsonresume.org/registry');
    }
  });
});
