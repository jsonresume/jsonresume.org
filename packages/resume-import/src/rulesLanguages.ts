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
  return m?.[1] && isSpoken(m[1])
    ? tidy({ language: m[1], fluency: (m[2] ?? m[3])?.trim() })
    : undefined;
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
    const one = languageOf(item);
    if (one) languages.push(one);
    else rest.push(item);
  }
  return { languages, rest };
};
