import resume from '@jsonresume/sample-data/complete-resume.json';
import { describe, expect, it } from 'vitest';
import { formatResume } from './formats';
import { toMarkdown } from './markdown';

describe('toMarkdown', () => {
  const output = toMarkdown(resume);

  it('starts with the name as the title and has a heading per section', () => {
    expect(output.startsWith(`# ${resume.basics.name}\n`)).toBe(true);
    for (const title of ['Summary', 'Work', 'Education', 'Skills', 'Languages'])
      expect(output).toContain(`\n## ${title}\n`);
  });

  it('gives each job a heading, its dates and its highlights as a list', () => {
    const [job] = resume.work;
    expect(output).toContain(`### ${job?.position}, ${job?.name}`);
    expect(output).toContain(`- ${job?.highlights[0]}`);
  });

  it('keeps the resume text from being read as Markdown', () => {
    const md = toMarkdown({
      basics: { name: 'Ada *Lovelace*', label: '# Engineer' },
      skills: [{ name: 'C#', keywords: ['<script>'] }],
    });
    expect(md).toContain('# Ada \\*Lovelace\\*');
    expect(md).toContain('**\\# Engineer**');
    expect(md).toContain('**C\\#**: \\<script\\>');
  });

  it('reads pre-1.0 names, and leaves out what is not there', () => {
    expect(toMarkdown({})).toBe('# Resume\n');
    const old = toMarkdown({ work: [{ company: 'Engines', position: 'Dev' }] });
    expect(old).toContain('### Dev, Engines');
  });

  it('is served as text/markdown', () => {
    const { body, contentType } = formatResume('md', resume);
    expect(body).toBe(output);
    expect(contentType).toBe('text/markdown; charset=utf-8');
  });
});
