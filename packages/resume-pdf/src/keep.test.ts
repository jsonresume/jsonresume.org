import { Effect, Layer, ManagedRuntime } from 'effect';
import { afterAll, describe, expect, it } from 'vitest';
import { paperWidth } from './keep';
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
});
