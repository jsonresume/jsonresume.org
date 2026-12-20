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
