/**
 * How well the import reads PDFs without a model: each PDF that
 * scripts/import-pdf-fixtures.ts printed (an example resume in one of our
 * themes) is read as an upload is (pdfText, then the rules) and checked
 * against the example, field by field. Prints the score by theme, worst
 * first, and in all. Free and offline.
 *
 *   vite build --ssr scripts/import-pdf-eval.ts --outDir <dir>
 *   (from apps/app) node <dir>/import-pdf-eval.js [../../output/import-pdfs] [--worst 20]
 *     [--show "work position"]   (each PDF's misses of one kind)
 */
import { pdfText, readByRules } from '@repo/resume-import';
import { Effect } from 'effect';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { scoreImport } from './importScore';

const args = process.argv.slice(2);
const at = args.indexOf('--worst');
const worst = at >= 0 ? Number(args[at + 1]) : 20;
/** --show "work position": each PDF's misses of that kind. */
const shown = args[args.indexOf('--show') + 1];
const show = args.includes('--show') ? shown : undefined;
const root =
  args.find(
    (a, i) => !a.startsWith('--') && i !== at + 1 && args[i - 1] !== '--show'
  ) ?? join(process.cwd(), '../../output/import-pdfs');
const EXAMPLES =
  process.env.EXAMPLES_DIR ??
  join(process.cwd(), '../../packages/content/src/examples');

const exampleOf = (slug: string): unknown => {
  const raw: unknown = JSON.parse(
    readFileSync(join(EXAMPLES, `${slug}.json`), 'utf8')
  );
  return raw !== null && typeof raw === 'object' && 'resume' in raw
    ? raw.resume
    : raw;
};

const scoreOne = (theme: string, file: string) => {
  const example = exampleOf(file.replace(/\.pdf$/, ''));
  const bytes = new Uint8Array(readFileSync(join(root, theme, file)));
  return pdfText(bytes).pipe(
    Effect.map((text) => ({
      ...scoreImport(example, readByRules(text).resume),
      unreadable: false,
    })),
    // No text at all: every field missed.
    Effect.catch(() =>
      Effect.succeed({ ...scoreImport(example, {}), unreadable: true })
    )
  );
};

/** "work Acme position" → "work position", "skill Python" → "skill". */
const kindOf = (miss: string) => {
  const [section = '', ...rest] = miss.split(' ');
  if (section.startsWith('basics')) return section;
  const last = rest.at(-1) ?? '';
  return ['position', 'start', 'end', 'area', 'issuer', 'fluency'].includes(
    last
  )
    ? `${section} ${last}`
    : section;
};

const program = Effect.gen(function* () {
  const kinds = new Map<string, number>();
  const rows: Array<{ theme: string; score: number; read: number }> = [];
  let expected = 0;
  let matched = 0;
  let unreadable = 0;
  for (const theme of readdirSync(root).sort()) {
    if (!existsSync(join(root, theme)) || theme.includes('.')) continue;
    let e = 0;
    let m = 0;
    let read = 0;
    for (const file of readdirSync(join(root, theme))) {
      if (!file.endsWith('.pdf')) continue;
      const s = yield* scoreOne(theme, file);
      if (s.unreadable) unreadable += 1;
      else read += 1;
      for (const miss of s.misses)
        kinds.set(kindOf(miss), (kinds.get(kindOf(miss)) ?? 0) + 1);
      const these = s.misses.filter((m) => kindOf(m) === show);
      if (these.length > 0)
        process.stdout.write(`${theme}/${file}: ${these.join('; ')}\n`);
      e += s.expected;
      m += s.matched;
    }
    expected += e;
    matched += m;
    rows.push({ theme, score: e ? Math.round((1000 * m) / e) / 10 : 0, read });
  }
  rows.sort((a, b) => a.score - b.score);
  for (const r of rows.slice(0, worst))
    process.stdout.write(`${r.score.toFixed(1)}\t${r.theme}\t${r.read}\n`);
  const missed = [...kinds].sort((a, b) => b[1] - a[1]);
  process.stdout.write(
    `missed: ${missed.map(([k, n]) => `${k} ${n}`).join(', ')}\n`
  );
  process.stdout.write(
    `all: ${
      expected ? Math.round((1000 * matched) / expected) / 10 : 0
    }% of ${expected} fields, ${
      rows.length
    } themes, ${unreadable} PDFs without text\n`
  );
});

Effect.runPromise(program);
