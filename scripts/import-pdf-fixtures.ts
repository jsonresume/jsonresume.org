/**
 * PDFs to test the import's reader without a model: the made-up example
 * resumes (packages/content/src/examples) printed by our own themes, as
 * people download them (A4, the exporter's print policy). Two columns,
 * sidebars, icons and small caps, without anyone's real resume. Score them
 * with apps/app/scripts/import-pdf-eval.ts.
 *
 *   node --experimental-strip-types --no-warnings scripts/import-pdf-fixtures.ts \
 *     [--themes=a,b] [--examples=3] [--out=output/import-pdfs]
 */
import { Effect, ManagedRuntime } from 'effect';
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import {
  renderTheme,
  themeSlugs,
} from '../packages/resume-themes/src/index.ts';
import { ResumePdf } from '../packages/resume-pdf/src/pdf.ts';

const arg = (name: string) =>
  process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);

const selected = arg('themes')?.split(',');
const themes = themeSlugs.filter((s) => !selected || selected.includes(s));
if (!themes.length || selected?.some((s) => !themeSlugs.includes(s)))
  throw new Error('Select registered themes.');
const count = Number(arg('examples') ?? 3);
const out = resolve(arg('out') ?? 'output/import-pdfs');
const dir = resolve('packages/content/src/examples');

// Spread over the list, not the first few by name: different jobs.
const names = (await readdir(dir)).filter((f) => f.endsWith('.json')).sort();
const step = Math.max(1, Math.floor(names.length / count));
const examples = await Promise.all(
  names
    .filter((_, i) => i % step === 0)
    .slice(0, count)
    .map(async (f) => {
      const raw: unknown = JSON.parse(await readFile(resolve(dir, f), 'utf8'));
      const resume =
        raw !== null && typeof raw === 'object' && 'resume' in raw
          ? raw.resume
          : raw;
      return { slug: f.replace(/\.json$/, ''), resume };
    })
);

const runtime = ManagedRuntime.make(ResumePdf.layer);
const printer = await runtime.runPromise(ResumePdf);
let made = 0;
let failed = 0;
try {
  for (const theme of themes) {
    await mkdir(resolve(out, theme), { recursive: true });
    for (const { slug, resume } of examples) {
      try {
        const html = await Effect.runPromise(renderTheme(theme, resume));
        const pdf = await runtime.runPromise(printer.print(html, 'a4'));
        await writeFile(resolve(out, theme, `${slug}.pdf`), pdf);
        made += 1;
      } catch {
        failed += 1;
      }
    }
    process.stdout.write(`${theme}\n`);
  }
} finally {
  await runtime.dispose();
}
process.stdout.write(`${made} PDFs in ${out}; ${failed} failed.\n`);
