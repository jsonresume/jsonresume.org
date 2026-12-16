/**
 * Scores the rules parser (@repo/jobs/rules) against the model's parses:
 * per field, how often the two agree. Reads a JSON Lines file of
 * {id, html, parsed, error} exported read-only from app.jobs; writes
 * nothing, calls no model.
 *
 *   vite build --ssr scripts/job-parse-eval.ts --outDir <dir>
 *   node <dir>/job-parse-eval.js posts.jsonl [--misses=field] [--limit=25]
 */
import { decodePosting } from '@repo/jobs';
import { skillKey } from '@repo/jobs/skills';
import { readPost, scoreParse } from '@repo/jobs/rules';
import { Option } from 'effect';
import { readFileSync } from 'node:fs';
import { stdout } from 'node:process';

const [file = '', ...flags] = process.argv.slice(2);
const misses = flags
  .find((f) => f.startsWith('--misses='))
  ?.slice('--misses='.length);

const totals = new Map<string, { agree: number; of: number }>();
const hiring = { agree: 0, of: 0 };
const limit = Number(
  flags.find((f) => f.startsWith('--limit='))?.slice('--limit='.length) ?? 25
);
const shown: string[] = [];
const skills = { shared: 0, rules: 0, model: 0 };

for (const line of readFileSync(file, 'utf8').split('\n')) {
  if (!line.trim()) continue;
  const row = JSON.parse(line) as {
    id: number;
    html: string;
    parsed: unknown;
    error: string | null;
  };
  const rules = readPost(row.html);
  const model = decodePosting(row.parsed);
  hiring.of++;
  if (Option.isSome(model) === Option.isSome(rules)) hiring.agree++;
  if (Option.isNone(model) || Option.isNone(rules)) continue;
  const keys = (p: typeof model.value) =>
    new Set(p.skills.map((s) => skillKey(s.name)));
  const [mk, rk] = [keys(model.value), keys(rules.value)];
  skills.model += mk.size;
  skills.rules += rk.size;
  skills.shared += [...rk].filter((k) => mk.has(k)).length;
  for (const [field, ok] of Object.entries(
    scoreParse(model.value, rules.value)
  )) {
    if (ok === null) continue;
    const t = totals.get(field) ?? { agree: 0, of: 0 };
    totals.set(field, { agree: t.agree + (ok ? 1 : 0), of: t.of + 1 });
    if (field === misses && !ok && shown.length < limit) {
      const key = (
        field.startsWith('skill') ? 'skills' : field
      ) as keyof typeof model.value;
      shown.push(
        `${row.id}\tmodel=${JSON.stringify(
          model.value[key] ?? null
        )}\trules=${JSON.stringify(rules.value[key] ?? null)}`
      );
    }
  }
}

const pct = (a: number, b: number) =>
  `${Math.round((100 * a) / Math.max(1, b))}% (${a}/${b})`;
stdout.write(`hiring\t${pct(hiring.agree, hiring.of)}\n`);
for (const [field, t] of totals)
  stdout.write(`${field}\t${pct(t.agree, t.of)}\n`);
stdout.write(
  `skills\tprecision ${pct(skills.shared, skills.rules)}, recall ${pct(
    skills.shared,
    skills.model
  )}\n`
);
for (const s of shown) stdout.write(`${s}\n`);
