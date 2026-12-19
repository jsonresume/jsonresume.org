/**
 * How well a model imports resumes, on the 65 example resumes (made up, so
 * no one's resume is sent anywhere): each is written out as text, read by
 * the import reader with the model, and the result checked against the
 * example itself, field by field. Prints each model's score and tokens.
 *
 *   vite build --ssr scripts/import-eval.ts --outDir <dir>
 *   (from apps/app) OPENAI_API_KEY=… node <dir>/import-eval.js gpt-6-luna [gpt-6.1-terra] [--limit 20]
 *   node <dir>/import-eval.js rules   (the fallback without the model: no key, no cost)
 *
 * Standard tier, low reasoning: about $0.002 a resume on gpt-6-luna and
 * $0.02 on gpt-6.1-terra (2026-12-13 prices).
 */
import { OpenAiClient, OpenAiLanguageModel } from '@effect/ai-openai';
import { NodeRuntime } from '@effect/platform-node';
import { readByRules, ResumeReader } from '@repo/resume-import';
import { Config, Effect, Layer } from 'effect';
import { FetchHttpClient } from 'effect/http';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { AiUsageLog } from '../server/aiUsage';
import { scoreImport } from './importScore';

// Run from apps/app, or say where the examples are.
const DIR =
  process.env.EXAMPLES_DIR ??
  join(process.cwd(), '../../packages/content/src/examples');

const args = process.argv.slice(2);
const at = args.indexOf('--limit');
const limit = at >= 0 ? Number(args[at + 1]) : Infinity;
const models = args.filter(
  (a, i) => !a.startsWith('--') && (at < 0 || i !== at + 1)
);

const examples = readdirSync(DIR)
  .filter((f) => f.endsWith('.json'))
  .sort()
  .slice(0, limit)
  .map((f) => {
    const example = JSON.parse(readFileSync(join(DIR, f), 'utf8'));
    return { slug: f.replace(/\.json$/, ''), resume: example.resume };
  });

type Obj = Record<string, unknown>;
const items = (v: unknown): Obj[] => (Array.isArray(v) ? (v as Obj[]) : []);
const str = (v: unknown) => (typeof v === 'string' ? v : '');

/** As someone would paste it: plain lines, a section at a time. */
const asText = (resume: Obj) => {
  const b = (resume.basics ?? {}) as Obj;
  const where = (b.location ?? {}) as Obj;
  const out = [
    str(b.name),
    str(b.label),
    [str(b.email), str(b.phone), str(where.city)].filter(Boolean).join(' | '),
    str(b.summary),
    '',
    'Experience',
  ];
  for (const w of items(resume.work)) {
    out.push(
      `${str(w.position)}, ${str(w.name)} (${str(w.startDate)} – ${
        str(w.endDate) || 'Present'
      })`,
      str(w.summary)
    );
    for (const h of Array.isArray(w.highlights) ? w.highlights : [])
      out.push(`- ${str(h)}`);
  }
  out.push('', 'Education');
  for (const e of items(resume.education))
    out.push(
      `${str(e.studyType)} in ${str(e.area)}, ${str(e.institution)} (${str(
        e.startDate
      )} – ${str(e.endDate)})`
    );
  out.push(
    '',
    'Skills',
    items(resume.skills)
      .map((k) => str(k.name))
      .join(', ')
  );
  const projects = items(resume.projects);
  if (projects.length > 0) out.push('', 'Projects');
  for (const p of projects) {
    out.push([str(p.name), str(p.description)].filter(Boolean).join(' – '));
    for (const h of Array.isArray(p.highlights) ? p.highlights : [])
      out.push(`- ${str(h)}`);
  }
  const certificates = items(resume.certificates);
  if (certificates.length > 0) out.push('', 'Certifications');
  for (const c of certificates)
    out.push(
      [
        [str(c.name), str(c.issuer)].filter(Boolean).join(', '),
        str(c.date) && `(${str(c.date).slice(0, 4)})`,
      ]
        .filter(Boolean)
        .join(' ')
    );
  const languages = items(resume.languages);
  if (languages.length > 0)
    out.push(
      '',
      'Languages',
      languages
        .map((l) =>
          str(l.fluency)
            ? `${str(l.language)} (${str(l.fluency)})`
            : str(l.language)
        )
        .join(', ')
    );
  return out.filter((l) => l !== undefined).join('\n');
};

/** The model's import reader, with OPENAI_API_KEY. */
const modelReader = (model: string) =>
  ResumeReader.layer(model).pipe(
    Layer.provide(
      OpenAiLanguageModel.layer({
        model,
        config: { reasoning: { effort: 'low' } },
      })
    ),
    Layer.provide(
      Layer.unwrap(
        Effect.map(Config.Redacted('OPENAI_API_KEY'), (apiKey) =>
          OpenAiClient.layer({ apiKey })
        )
      )
    ),
    Layer.provide(FetchHttpClient.layer)
  );

/** Text into a resume: by a model, or "rules", the fallback (free, offline). */
const readerFor = (model: string) =>
  model === 'rules'
    ? (text: string) => Effect.succeed<unknown>(readByRules(text).resume)
    : (text: string) =>
        Effect.gen(function* () {
          const reader = yield* ResumeReader;
          return (yield* reader.read(text)).resume;
        }).pipe(Effect.provide(modelReader(model)));

const evaluate = (model: string) =>
  Effect.gen(function* () {
    const read = readerFor(model);
    let total = 0;
    let found = 0;
    let failed = 0;
    for (const { slug, resume } of examples) {
      const reply = yield* Effect.result(read(asText(resume)));
      if (reply._tag === 'Failure') {
        failed++;
        yield* Effect.logWarning(`${model} ${slug}: ${reply.failure.message}`);
        continue;
      }
      const score = scoreImport(resume, reply.success);
      total += score.expected;
      found += score.matched;
      if (score.matched < score.expected)
        yield* Effect.logInfo(`${model} ${slug}`, score);
    }
    yield* Effect.logInfo(`${model}: fields right`, {
      resumes: examples.length,
      failed,
      score: total ? Math.round((1000 * found) / total) / 10 : 0,
      matched: found,
      expected: total,
    });
  }).pipe(Effect.withSpan(`ImportEval.${model}`));

NodeRuntime.runMain(
  Effect.forEach(models, evaluate, { discard: true }).pipe(
    Effect.provide(AiUsageLog),
    Effect.scoped
  )
);
