import { tidy } from './rulesDates';

/** Spoken languages, so a "Languages" list of Java and Python stays skills. */
const SPOKEN = new Set(
  `english spanish french german italian portuguese chinese mandarin cantonese japanese korean hindi arabic russian dutch swedish norwegian danish finnish polish czech slovak hungarian romanian bulgarian greek turkish hebrew persian farsi urdu bengali bangla punjabi tamil telugu marathi gujarati kannada malayalam vietnamese thai indonesian malay tagalog filipino swahili ukrainian serbian croatian bosnian slovenian lithuanian latvian estonian catalan basque galician irish welsh afrikaans amharic yoruba hausa igbo zulu nepali sinhala burmese khmer mongolian kazakh uzbek azerbaijani georgian armenian albanian macedonian icelandic maltese luxembourgish latin español espanol français francais deutsch italiano português portugues nederlands`.split(
    ' '
  )
);

/** Fluency written before the language: "Native English". */
const LEVEL =
  /^(native|fluent|basic|conversational|intermediate|advanced|professional|elementary|beginner)\s+(.+)$/i;

/** A fluency on its own: "Native speaker", "Full professional", "C1". */
const FLUENCY_WORD =
  /^(native|speaker|fluent|fluency|basic|conversational|intermediate|advanced|professional|elementary|beginner|working|bilingual|proficient|proficiency|limited|full|mother|tongue|level|good|excellent|[abc][12])$/i;
/** A fluency on its own, in its words only: "Native speaker", "C1", not "Basic Python". */
const isFluency = (text: string) => {
  const words = text
    .replace(/[()[\],.:;–—-]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
  return (
    words.length > 0 &&
    words.length <= 4 &&
    words.every((w) => FLUENCY_WORD.test(w))
  );
};

const isSpoken = (name: string) =>
  name
    .toLowerCase()
    .split(/\s+/)
    .some((w) => SPOKEN.has(w));

/** One item: "English (Native)", "Spanish – B2", "German: basic", "Native English". */
const languageOf = (raw: string) => {
  const item = raw.replace(/[.;]+$/, '').trim();
  const before = LEVEL.exec(item);
  if (before?.[2] && isSpoken(before[2]))
    return { language: before[2], fluency: before[1] };
  const m = /^([\p{L}]+(?: [\p{L}]+)?)\s*(?:\(([^)]+)\)|[:–—-]\s*(.+))?$/u.exec(
    item
  );
  if (m?.[1] && isSpoken(m[1]))
    return tidy({ language: m[1], fluency: (m[2] ?? m[3])?.trim() });
  // "German Native speaker": the language, then its fluency.
  const [first = '', ...rest] = item.split(' ');
  const level = rest.join(' ');
  return isSpoken(first) && isFluency(level)
    ? { language: first, fluency: level }
    : undefined;
};

/**
 * "German — Native speaker English — Full professional": two or more
 * languages on one line, split before each one after the first.
 */
const apart = (item: string) => {
  const words = item.split(' ');
  const starts = words.flatMap((w, i) =>
    i > 0 &&
    isSpoken(w.replace(/[^\p{L}]/gu, '')) &&
    !/^[(:–—-]/.test(w) &&
    // "English and French", "Deutsch und Englisch": one item, kept whole.
    !/^(and|&|or|und|y|et|e)$/i.test(words[i - 1] ?? '')
      ? [i]
      : []
  );
  if (starts.length === 0 || !isSpoken(words[0] ?? '')) return [item];
  const parts = [0, ...starts].map((at, k) =>
    words.slice(at, [...starts, words.length][k]).join(' ')
  );
  // "English and French" is one item, not "English and" and "French".
  return parts.every((p) => languageOf(p)) ? parts : [item];
};

/**
 * A Languages section: the spoken languages with their fluency, and the
 * rest (Java, Python) for skills. "Fluent in English and Spanish" too.
 */
export const languagesOf = (items: ReadonlyArray<string>) => {
  const languages: Array<Record<string, unknown>> = [];
  const rest: string[] = [];
  for (const item of items) {
    const phrase =
      /^(?:i am |i'm )?(fluent|native|proficient|conversational)(?: speaker)? in (.+)$/i.exec(
        item.replace(/[.]+$/, '')
      );
    const named = phrase?.[2]
      ?.split(/\s*,\s*|\s+and\s+/)
      .map((l) => languageOf(l));
    if (phrase && named?.every(Boolean)) {
      for (const l of named) languages.push({ ...l, fluency: phrase[1] });
      continue;
    }
    for (const part of apart(item)) {
      const one = languageOf(part);
      const last = languages.at(-1);
      if (one) languages.push(one);
      // "German", then "Native speaker" on the next line: its fluency.
      else if (last && last['fluency'] === undefined && isFluency(part))
        last['fluency'] = part;
      else rest.push(part);
    }
  }
  return { languages, rest };
};

/** "Languages German": the heading drawn on the first language's line. */
const HEADED =
  /^(?:languages?|sprachen|idiomas|langues)\s*[:–—-]?\s+(?=\p{L})/iu;

/**
 * A language named first and only by its name: "German: Native speaker",
 * not "Native English Teacher", "Fluent in English" or "Basic Spanish",
 * which outside a Languages section are titles, sentences and courses.
 */
const leading = (part: string) => {
  const one = languageOf(part);
  const name = typeof one?.language === 'string' ? one.language : '';
  const words = name.toLowerCase().split(/\s+/);
  const first = part.trim().toLowerCase().startsWith(name.toLowerCase());
  return first && words.every((w) => SPOKEN.has(w)) ? one : undefined;
};

/**
 * Languages at lines from `at`, while each line is one or more languages
 * or the fluency of the one before: "German", "Native speaker",
 * "English: Full professional". How many lines it took, and what it read.
 */
const runAt = (lines: ReadonlyArray<string>, at: number) => {
  const found: Array<Record<string, unknown>> = [];
  let end = at;
  for (; end < lines.length; end++) {
    const raw = lines[end] ?? '';
    const line = end === at ? raw.replace(HEADED, '') : raw;
    const parts = apart(line).map(leading);
    const last = found.at(-1);
    if (parts.every(Boolean)) found.push(...(parts as typeof found));
    else if (last && last['fluency'] === undefined && isFluency(line))
      last['fluency'] = line;
    else break;
  }
  return { end, found };
};

/** All capitals ("GERMAN") as a name: "German". */
const named = (language: unknown) =>
  typeof language === 'string' && language === language.toUpperCase()
    ? language.charAt(0) + language.slice(1).toLowerCase()
    : language;

/**
 * With no Languages heading found (drawn in a sidebar the reading order
 * lost, or on the first language's line), two or more languages in a row,
 * each with its fluency, are the Languages section wherever they landed:
 * "German / Native speaker / English / Full professional". A lone
 * "English" in a job, or languages without fluency, stay where they are.
 */
export const strayLanguages = <K extends string>(
  sections: Record<K | 'languages', string[]>
) => {
  if (sections.languages.length > 0) return sections;
  const out = { ...sections };
  const found: string[] = [];
  for (const key of Object.keys(out) as Array<K | 'languages'>) {
    const lines = out[key];
    for (let at = 0; at < lines.length; at++) {
      const run = runAt(lines, at);
      const all = run.found.every((l) => typeof l['fluency'] === 'string');
      if (run.found.length < 2 || !all) continue;
      for (const l of run.found)
        found.push(`${String(named(l['language']))} (${String(l['fluency'])})`);
      out[key] = [...lines.slice(0, at), ...lines.slice(run.end)];
      break;
    }
  }
  return { ...out, languages: found };
};
