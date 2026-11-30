import { Predicate } from 'effect';

/** An award as the schema names it: name → title, issuer → awarder. */
export const asAward = (entry: unknown): unknown => {
  if (!Predicate.isObject(entry)) return entry;
  const title = entry['title'] ?? entry['name'] ?? entry['award'];
  const awarder = entry['awarder'] ?? entry['issuer'];
  return {
    ...entry,
    title: Predicate.isString(title) ? title : '',
    ...(awarder === undefined ? {} : { awarder }),
  };
};

/**
 * A job as the schema names it since 1.0: company → name, website → url
 * (24% of jobs in public resumes; themes read only the new names).
 */
export const asJob = (entry: unknown): unknown => {
  if (!Predicate.isObject(entry)) return entry;
  const filled = (k: string) =>
    Predicate.isString(entry[k]) && String(entry[k]).trim() !== '';
  return {
    ...entry,
    ...(!filled('name') && filled('company') ? { name: entry['company'] } : {}),
    ...(!filled('url') && filled('website') ? { url: entry['website'] } : {}),
  };
};
