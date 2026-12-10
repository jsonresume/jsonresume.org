import { Effect, Layer, ManagedRuntime } from 'effect';
import { afterAll, describe, expect, it } from 'vitest';
import { keepHeadingsWithText, paperWidth } from './keep';
import { ResumePdf } from './pdf';
import { chromiumInstalled, readPdf } from './testing';

describe('paperWidth', () => {
  it('is the sheet width in CSS px', () => {
    expect(paperWidth('a4')).toBe(794);
    expect(paperWidth('letter')).toBe(816);
  });
});

const runtime = ManagedRuntime.make(Layer.fresh(ResumePdf.layer));
const run = await chromiumInstalled();

const words = 'Built and ran the thing that mattered most that year. '.repeat(
  12
);
/** A page filled to `gap` px from its foot, then a heading and its text. */
const page = (gap: number, heading: string) => `<!doctype html><html><head>
<style>@page{margin:0}body{margin:0;font:16px/20px sans-serif}</style></head>
<body><div style="height:${1123 - gap}px"></div>${heading}<p>${words}</p>
</body></html>`;

const pageOf = async (html: string, text: string) => {
  const pdf = await runtime.runPromise(
    Effect.gen(function* () {
      return yield* (yield* ResumePdf).print(html, 'a4');
    })
  );
  const { runs } = await readPdf(pdf);
  return runs.find((r) => r.text.includes(text))?.page;
};

describe.runIf(run)('headings in Chromium', () => {
  afterAll(() => runtime.dispose());

  it(
    'moves a heading at the foot of a page over with its text',
    {
      timeout: 60_000,
    },
    async () => {
      const html = page(30, '<h2 style="margin:0">Acme Corp</h2>');
      expect(await pageOf(html, 'Acme Corp')).toBe(2);
      expect(await pageOf(html, 'Built and ran')).toBe(2);
    }
  );

  it(
    'keeps a theme that breaks after a heading as it is',
    {
      timeout: 60_000,
    },
    async () => {
      const forced = '<h2 style="margin:0;break-after:page">Cover</h2>';
      expect(await pageOf(page(300, forced), 'Cover')).toBe(1);
    }
  );

  it(
    'never moves a short section over to keep it with a grid',
    {
      timeout: 60_000,
    },
    async () => {
      const row = (n: number) =>
        `<dt>Group ${n}</dt><dd>${'Skill · '.repeat(40)}</dd>`;
      const html = `<!doctype html><html><head><style>@page{margin:0}
body{margin:0;font:16px/20px sans-serif}
dl{display:grid;grid-template-columns:1fr 3fr;margin:0}</style></head><body>
<div style="height:500px"></div>
<section><h2>Education</h2><div><h3>Queensland</h3><p>2008</p></div></section>
<section><h2>Skills</h2><dl>${[1, 2, 3, 4, 5, 6, 7, 8].map(row).join('')}</dl>
</section></body></html>`;
      expect(await pageOf(html, 'Queensland')).toBe(1);
    }
  );
});

/** Which elements a page's pass marks, by id. */
const marked = async (body: string) => {
  const { chromium } = await import('playwright-core');
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage({
      viewport: { width: 794, height: 1123 },
    });
    await page.setContent(`<!doctype html><body>${body}</body>`);
    await page.evaluate(keepHeadingsWithText);
    return await page.evaluate(() =>
      Array.from(document.querySelectorAll<HTMLElement>('[id]'))
        .filter((el) => el.style.breakAfter === 'avoid-page')
        .map((el) => el.id)
    );
  } finally {
    await browser.close();
  }
};

describe.runIf(run)('which blocks count as headings', () => {
  it('marks titles, entry headers and first list items', async () => {
    expect(
      await marked(`<section><h2 id="h2">Work</h2><article>
<header id="header"><h3 id="h3">Acme</h3><p id="date">2020</p></header>
<ul><li id="li1">One</li><li id="li2">Two</li><li>Three</li></ul>
</article></section><section></section>`)
    ).toEqual(['h2', 'header', 'h3', 'li1']);
  });

  it('leaves sections, lists and blocks past the third alone', async () => {
    expect(
      await marked(`<section id="short"><h2>Education</h2><div>
<h3>Queensland</h3><p>2008</p></div></section><section><h2>Skills</h2></section>
<div><p>a</p><p>b</p><p>c</p><p id="fourth">d</p><p>e</p></div>`)
    ).not.toContain('short');
    expect(
      await marked(`<div><p>a</p><p>b</p><p>c</p><p id="fourth">d</p>
<p>e</p></div>`)
    ).toEqual([]);
  });

  it('leaves blocks side by side in a grid or flex row alone', async () => {
    expect(
      await marked(`<div style="display:flex"><h3 id="title">Acme</h3>
<p id="date">2020</p></div><p>Text</p>`)
    ).toEqual([]);
  });

  it('leaves floats and blocks of floats alone', async () => {
    expect(
      await marked(`<div><div id="tags"><span style="float:left">React</span>
<span style="float:left">Go</span></div><p>Text</p></div>
<div><h3 id="float" style="float:left">Skills</h3><p>Text</p></div>`)
    ).toEqual([]);
  });

  it('keeps headings inside a floated column (flat, pumpkin)', async () => {
    expect(
      await marked(`<div style="float:left;width:75%"><div>
<h4 id="inside">Ephox</h4><div id="position">Developer</div>
<div>${'Built things. '.repeat(20)}</div></div></div>`)
    ).toEqual(['inside', 'position']);
  });
});
