import { describe, expect, it } from 'vitest';
import { examplePreview } from './examplePreview';

const get = (path: string) =>
  examplePreview(new Request(`https://jsonresume.org${path}`));

describe('examplePreview', () => {
  it('renders an example in a theme, kept out of search', async () => {
    const response = await get('/examples/paralegal/in/pro');
    expect(response?.status).toBe(200);
    expect(response?.headers.get('content-type')).toContain('text/html');
    expect(response?.headers.get('x-robots-tag')).toBe('noindex');
    const html = (await response?.text()) ?? '';
    expect(html).toContain('Ashley Park');
    expect(html).not.toContain('/api/events/view');
  });

  it('is a 404 for an unknown example or theme', async () => {
    expect((await get('/examples/no-such-role/in/pro'))?.status).toBe(404);
    expect((await get('/examples/paralegal/in/no-such-theme'))?.status).toBe(
      404
    );
  });

  it('leaves other paths alone', async () => {
    expect(await get('/examples/paralegal')).toBeUndefined();
    expect(await get('/examples/../in/pro')).toBeUndefined();
  });
});
