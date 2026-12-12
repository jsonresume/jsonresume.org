import schemaJson from '@jsonresume/schema/schema.json';
import { Accounts } from '@repo/accounts';
import { track } from '@repo/posthog';
import { Importer } from '@repo/resume-import';
import { Proposals, savedProperties } from '@repo/resume-versions';
import { pathLabel, validate } from '@repo/resume-editor/validate';
import type { JsonSchemaNode } from '@repo/schema-explorer/model';
import { Effect, Predicate, Schema } from 'effect';
import { Tool, Toolkit } from 'effect/ai';
import {
  caller,
  describe,
  failing,
  failWith,
  hints,
  McpActor,
} from './context';
import { optional, SectionArg } from './params';
import { saveError } from './saveError';

const schema = schemaJson as JsonSchemaNode;
const SITE = 'https://jsonresume.org';

export const SECTIONS = [
  'basics',
  'work',
  'volunteer',
  'education',
  'awards',
  'certificates',
  'publications',
  'skills',
  'languages',
  'interests',
  'references',
  'projects',
  'meta',
] as const;

const Resume = Schema.Record(Schema.String, Schema.Unknown).annotate({
  description: 'A JSON Resume object (https://jsonresume.org/schema)',
});
const Issues = Schema.Array(Schema.String);

/** Schema problems as "work › 0 › startDate: Should be a date…" lines. */
export const problems = (resume: unknown): string[] =>
  validate(resume, schema).map((i) => `${pathLabel(i.path)}: ${i.message}`);

/** Suggest instead of save: the person accepts or rejects it. */
const Propose = {
  propose: optional(
    Schema.Boolean,
    'true: suggest this for the person to accept on jsonresume.org instead of saving it'
  ),
  note: optional(Schema.String, 'With propose: what you changed and why'),
};
const Saved = Schema.Struct({
  saved: Schema.Boolean,
  problems: Issues,
  /** With propose: the proposal waiting for the person. */
  proposal_id: Schema.optional(Schema.String),
});

export const ResumeToolkit = Toolkit.make(
  Tool.make('get_resume', {
    description: describe('get_resume'),
    success: Schema.Struct({
      resume: Schema.Unknown,
      source: Schema.Literals(['gist', 'stored']),
      url: Schema.String,
      // With no resume yet: the one last uploaded (import), not saved.
      uploaded: Schema.NullOr(
        Schema.Struct({ resume: Schema.Unknown, at: Schema.String })
      ),
    }),
    ...failing,
  }).annotateMerge(hints('get_resume')),
  Tool.make('save_resume', {
    description: describe('save_resume'),
    parameters: Schema.Struct({ resume: Resume, ...Propose }),
    success: Saved,
    ...failing,
  }).annotateMerge(hints('save_resume', true)),
  Tool.make('update_resume_section', {
    description: describe('update_resume_section'),
    parameters: Schema.Struct({
      section: Schema.Literals(SECTIONS),
      value: SectionArg.annotate({
        description:
          'The whole section: an object for basics and meta, an array for the rest',
      }),
      ...Propose,
    }),
    success: Saved,
    ...failing,
  }).annotateMerge(hints('update_resume_section', true)),
  Tool.make('validate_resume', {
    description: describe('validate_resume'),
    parameters: Schema.Struct({ resume: optional(Resume) }),
    success: Schema.Struct({ valid: Schema.Boolean, problems: Issues }),
    ...failing,
  }).annotateMerge(hints('validate_resume')),
  Tool.make('get_resume_schema', {
    description: describe('get_resume_schema'),
    success: Schema.Unknown,
    ...failing,
  }).annotateMerge(hints('get_resume_schema'))
);

/** Needs Accounts, Proposals and the Importer. */
export const ResumeHandlers = ResumeToolkit.toLayer(
  Effect.gen(function* () {
    const accounts = yield* Accounts;
    const proposals = yield* Proposals;
    const importer = yield* Importer;
    const current = Effect.gen(function* () {
      const user = yield* caller;
      return { user, ...(yield* accounts.currentResume(user.id)) };
    });
    /**
     * Saves unless it adds schema problems the saved resume doesn't have:
     * an agent's mistake then can't replace a good resume (or the gist).
     * Problems already there don't block it, so they can be fixed in steps.
     */
    const save = (
      resume: Record<string, unknown>,
      options: { propose?: boolean | undefined; note?: string | undefined } = {}
    ) =>
      Effect.gen(function* () {
        const user = yield* caller;
        const found = problems(resume);
        const before = new Set(problems((yield* current).resume));
        const added = found.filter((p) => !before.has(p));
        if (added.length > 0) {
          return yield* failWith(
            `Not saved: it would add schema problems. Fix these and save again:\n${added.join(
              '\n'
            )}`,
            'adds_schema_problems'
          );
        }
        if (options.propose) {
          const id = yield* proposals.propose(
            user.id,
            resume,
            yield* McpActor,
            options.note ?? null
          );
          return { saved: false, problems: found, proposal_id: id };
        }
        const saved = yield* accounts
          .saveResume(user.id, resume, yield* McpActor)
          .pipe(Effect.mapError(saveError));
        yield* track(user.id, 'resume_saved', {
          via: 'mcp',
          ...savedProperties(saved, 'mcp'),
        });
        return { saved: true, problems: found };
      });

    return {
      get_resume: () =>
        Effect.gen(function* () {
          const { user, resume, source } = yield* current;
          const uploaded =
            resume === null ? yield* importer.lastUpload(user.id) : null;
          return { resume, source, url: `${SITE}/@${user.username}`, uploaded };
        }),
      save_resume: ({ resume, propose, note }) =>
        save(resume, { propose, note }),
      update_resume_section: ({ section, value, propose, note }) =>
        Effect.gen(function* () {
          const object = section === 'basics' || section === 'meta';
          if (
            object
              ? !Predicate.isObject(value) || Array.isArray(value)
              : !Array.isArray(value)
          ) {
            return yield* failWith(
              `${section} must be ${object ? 'an object' : 'an array'}.`,
              'wrong_section_type'
            );
          }
          const { resume } = yield* current;
          const base = Predicate.isObject(resume)
            ? (resume as Record<string, unknown>)
            : {};
          return yield* save({ ...base, [section]: value }, { propose, note });
        }),
      validate_resume: ({ resume }) =>
        Effect.gen(function* () {
          const target = resume ?? (yield* current).resume;
          const found = problems(target);
          return { valid: found.length === 0, problems: found };
        }),
      get_resume_schema: () => Effect.succeed(schemaJson),
    };
  })
);
