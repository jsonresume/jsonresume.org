import { Effect } from 'effect';
import { strToU8, zipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { paragraphs, withHeadersAndBoxes } from './docxParts';
import { docxText } from './extract';
import { fromText } from './rules';

const NS =
  'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wps="http://schemas.microsoft.com/office/word/2010/wordprocessingShape" xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006" xmlns:v="urn:schemas-microsoft-com:vml"';
const p = (text: string) =>
  `<w:p><w:pPr><w:pStyle w:val="Normal"/></w:pPr><w:r><w:t xml:space="preserve">${text}</w:t></w:r></w:p>`;
const wps = (inner: string) =>
  `<w:p><w:r><w:drawing><wps:wsp><wps:txbx><w:txbxContent>${inner}</w:txbxContent></wps:txbx></wps:wsp></w:drawing></w:r></w:p>`;
const vml = (inner: string) =>
  `<w:p><w:r><mc:AlternateContent><mc:Choice Requires="wps"><w:drawing><wps:wsp><wps:txbx><w:txbxContent>${inner}</w:txbxContent></wps:txbx></wps:wsp></w:drawing></mc:Choice><mc:Fallback><w:pict><v:shape><v:textbox><w:txbxContent>${inner}</w:txbxContent></v:textbox></v:shape></w:pict></mc:Fallback></mc:AlternateContent></w:r></w:p>`;

const REL =
  'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const CT = 'application/vnd.openxmlformats-officedocument.wordprocessingml';

/** A Word document built by hand, with optional headers and footers. */
const word = (
  body: string,
  parts: { header?: string[]; footer?: string[] } = {}
) => {
  const extra = [
    ...(parts.header ?? []).map((xml, i) => ({ kind: 'header', i, xml })),
    ...(parts.footer ?? []).map((xml, i) => ({ kind: 'footer', i, xml })),
  ];
  const files: Record<string, string> = {
    '[Content_Types].xml': `<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="${CT}.document.main+xml"/>${extra
      .map(
        (e) =>
          `<Override PartName="/word/${e.kind}${
            e.i + 1
          }.xml" ContentType="${CT}.${e.kind}+xml"/>`
      )
      .join('')}</Types>`,
    '_rels/.rels': `<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="word/document.xml"/></Relationships>`,
    'word/_rels/document.xml.rels': `<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${extra
      .map(
        (e) =>
          `<Relationship Id="${e.kind}${e.i}" Type="${REL}/${e.kind}" Target="${
            e.kind
          }${e.i + 1}.xml"/>`
      )
      .join('')}</Relationships>`,
    'word/document.xml': `<?xml version="1.0"?><w:document ${NS}><w:body>${body}<w:sectPr>${extra
      .map(
        (e) =>
          `<w:${e.kind}Reference w:type="${
            e.i === 0 ? 'default' : 'first'
          }" r:id="${e.kind}${e.i}"/>`
      )
      .join('')}</w:sectPr></w:body></w:document>`,
  };
  for (const e of extra) {
    const root = e.kind === 'header' ? 'hdr' : 'ftr';
    files[
      `word/${e.kind}${e.i + 1}.xml`
    ] = `<?xml version="1.0"?><w:${root} ${NS}>${e.xml}</w:${root}>`;
  }
  // The body goes last: the hardest order for the parts' byte budget.
  const last = (name: string) => Number(name === 'word/document.xml');
  return zipSync(
    Object.fromEntries(
      Object.entries(files)
        .sort(([a], [b]) => last(a) - last(b))
        .map(([name, xml]) => [name, strToU8(xml)])
    )
  );
};

const BODY = [
  'Experience',
  'Software Engineer, Acme Corp',
  'Jan 2020 - Present',
  'Built the billing system',
].map(p);

const read = (bytes: Uint8Array) => Effect.runPromise(docxText(bytes));

describe('paragraphs', () => {
  it('reads runs, tabs, breaks and entities as a paragraph’s line', () => {
    const xml =
      '<w:p><w:r><w:t>R&amp;D</w:t><w:tab/><w:t xml:space="preserve">lead </w:t></w:r><w:r><w:t>&#8211; &lt;team&gt;</w:t><w:br/><w:t>next</w:t></w:r></w:p><w:p/>';
    expect(paragraphs(xml)).toEqual(['R&D lead – <team>', 'next']);
    expect(paragraphs('<w:p><w:t>&#99999999;</w:t></w:p>')).toEqual([
      '&#99999999;',
    ]);
  });
});

describe('Word documents: headers, footers and text boxes', () => {
  it('puts header lines before the body and footer lines after it', async () => {
    const text = await read(
      word(BODY.join(''), {
        header: [p('Ada Lovelace') + p('ada@example.com | +44 20 7946 0000')],
        footer: [p('linkedin.com/in/ada-example') + p('Page 1 of 2')],
      })
    );
    const lines = text.split('\n');
    expect(lines[0]).toBe('Ada Lovelace');
    expect(lines.at(-1)).toBe('linkedin.com/in/ada-example');
    expect(text).not.toContain('Page 1');
    const { resume } = fromText(text);
    expect(resume).toMatchObject({
      basics: { name: 'Ada Lovelace', email: 'ada@example.com' },
      work: [{ name: 'Acme Corp' }],
    });
  });

  it('reads a first-page header and a default one, without repeats', async () => {
    const text = await read(
      word(BODY.join(''), {
        header: [p('Ada Lovelace'), p('Ada Lovelace') + p('ada@example.com')],
      })
    );
    expect(text.split('\n').slice(0, 2)).toEqual([
      'Ada Lovelace',
      'ada@example.com',
    ]);
  });

  it('reads a text box saved without the VML copy', async () => {
    const text = await read(
      word(BODY.join('') + wps(p('Skills') + p('TypeScript, Postgres')))
    );
    expect(text.split('\n').slice(-2)).toEqual([
      'Skills',
      'TypeScript, Postgres',
    ]);
  });

  it('does not repeat a text box mammoth already read', async () => {
    const text = await read(
      word(BODY.join('') + vml(p('Skills') + p('TypeScript, Postgres')))
    );
    expect(text.match(/TypeScript, Postgres/g)).toHaveLength(1);
  });

  it('leaves a document with nothing extra as mammoth read it', async () => {
    const text = await read(word(BODY.join('')));
    expect(text.split('\n').filter(Boolean)).toEqual([
      'Experience',
      'Software Engineer, Acme Corp',
      'Jan 2020 - Present',
      'Built the billing system',
    ]);
  });

  it('reads nested text boxes whole, in order', async () => {
    const inner = wps(p('Inner'));
    const text = await read(
      word(BODY.join('') + wps(p('Outer one') + inner + p('Outer two')))
    );
    expect(text.split('\n').slice(-3)).toEqual([
      'Outer one',
      'Inner',
      'Outer two',
    ]);
  });

  it('drops dashed page numbers and lone icon glyphs', async () => {
    const text = await read(
      word(BODY.join(''), {
        header: [p('\uf0a7') + p('Ada Lovelace')],
        footer: [p('- 2 -') + p('— 3 —')],
      })
    );
    expect(text.split('\n')[0]).toBe('Ada Lovelace');
    expect(text).not.toMatch(/\uf0a7|- 2 -|3 —/);
  });

  it('reads hostile parts quickly and without overflowing', () => {
    const breaking = (n: number) =>
      `<w:p><w:r><w:t>a</w:t>${'<w:br/>'.repeat(n)}</w:r></w:p>`;
    const unclosed = '<!--<w:txbxContent>-->'.repeat(70_000);
    const started = Date.now();
    expect(paragraphs(breaking(300_000))).toEqual(['a']);
    const bytes = word(BODY.join('') + unclosed, {
      header: [breaking(250_000)], // under the 2 MB part limit
    });
    expect(withHeadersAndBoxes(bytes, 'body').split('\n')).toEqual([
      'a',
      'body',
    ]);
    expect(Date.now() - started).toBeLessThan(5_000);
  });

  it('reads boxes after a commented-out one, and the body before big headers', () => {
    const commented = word(
      BODY.join('') + '<!--<w:txbxContent>-->' + wps(p('Real box'))
    );
    expect(withHeadersAndBoxes(commented, 'body')).toBe('body\nReal box');
    const pad = `<w:p><w:r><w:t>${'x'.repeat(1_900_000)}</w:t></w:r></w:p>`;
    const big = word(wps(p('Real box')), {
      header: [p('One') + pad, p('Two') + pad, p('Three') + pad],
    });
    expect(withHeadersAndBoxes(big, 'body')).toContain('Real box');
  });

  it('returns the body when the bytes are not a zip', () => {
    expect(withHeadersAndBoxes(strToU8('not a zip'), 'body')).toBe('body');
  });
});

describe('Word documents: line breaks', () => {
  // A break (Shift+Enter) between a job's title, company and dates.
  const lines = (...texts: string[]) =>
    `<w:p><w:r>${texts
      .map((t) => `<w:t xml:space="preserve">${t}</w:t>`)
      .join('<w:br/>')}</w:r></w:p>`;

  it('reads each line of a paragraph as its own line', async () => {
    const text = await read(
      word(
        p('Ada Lovelace') +
          p('Experience') +
          lines(
            'Senior Accountant',
            'Initech — Austin, TX',
            'Jan 2020 – Present'
          ) +
          p('Closed the books every month') +
          lines(
            'Education',
            'B.S. in Accounting',
            'University of Illinois — 2015'
          )
      )
    );
    expect(text).toContain('Senior Accountant\nInitech — Austin, TX\nJan 2020');
    expect(text).toContain('Education\nB.S. in Accounting\nUniversity');
    expect(fromText(text).resume).toMatchObject({
      work: [
        {
          position: 'Senior Accountant',
          name: 'Initech',
          location: 'Austin, TX',
          startDate: '2020-01',
        },
      ],
      education: [
        {
          institution: 'University of Illinois',
          studyType: 'B.S.',
          area: 'Accounting',
          endDate: '2015',
        },
      ],
    });
  });

  it('leaves a document it can’t unzip to mammoth', async () => {
    const bytes = strToU8('not a zip, but long enough to be read as text');
    await expect(read(bytes)).rejects.toThrow();
  });
});
