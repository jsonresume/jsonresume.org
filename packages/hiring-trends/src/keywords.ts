/**
 * Skills found by their names in a post's text, for threads no parser has
 * read (back to April 2011): "mentioned in" rather than "asked for".
 * Patterns are case-sensitive where the lower-case word means something
 * else ("Go", "Rust", "Swift", "React"), and leave out what can't be told
 * apart from ordinary words ("C", "R"). Keys are skill keys (skillKey).
 */
export const KEYWORDS: ReadonlyArray<{ key: string; pattern: RegExp }> = [
  // Languages
  { key: 'python', pattern: /\bpython\b/i },
  {
    key: 'javascript',
    pattern: /\b[Jj]ava[Ss]cript\b|\bJAVASCRIPT\b|(?<![.\w])JS\b|\bES6\b/,
  },
  { key: 'typescript', pattern: /\btypescript\b/i },
  { key: 'java', pattern: /\bjava\b(?!\s*script)/i },
  {
    key: 'go',
    pattern:
      /\b[Gg]o[Ll]ang\b|\bGOLANG\b|\bGo\b(?![-'’]|\s+(?:to|ahead|live|beyond|further|after|from|with|for|get|big|out|back|down|up|on|deep|fast|faster|through|over|into|where|see|check|build|make)\b)/,
  },
  { key: 'rust', pattern: /\bRust\b/ },
  { key: 'cpp', pattern: /C\+\+/i },
  { key: 'csharp', pattern: /C#/ },
  { key: 'ruby', pattern: /\bruby\b(?!\s+on\s+rails)/i },
  { key: 'php', pattern: /\bphp\b/i },
  { key: 'scala', pattern: /\bscala\b/i },
  { key: 'kotlin', pattern: /\bkotlin\b/i },
  { key: 'swift', pattern: /\bSwift\b/ },
  { key: 'objective-c', pattern: /\bobjective[- ]?c\b|\bobj-?c\b/i },
  { key: 'elixir', pattern: /\belixir\b/i },
  { key: 'clojure', pattern: /\bclojure(script)?\b/i },
  { key: 'haskell', pattern: /\bhaskell\b/i },
  { key: 'erlang', pattern: /\berlang\b/i },
  { key: 'perl', pattern: /\bperl\b/i },
  { key: 'sql', pattern: /\bSQL\b/ },
  // Web
  { key: 'react', pattern: /\bReact(?!\s*Native)\b|\breact\.?js\b/ },
  { key: 'react native', pattern: /\breact[\s-]*native\b/i },
  { key: 'angular', pattern: /\bangular(\.?js)?\b/i },
  { key: 'vue', pattern: /\bvue(\.?js)?\b/i },
  { key: 'jquery', pattern: /\bjquery\b/i },
  {
    key: 'backbone',
    pattern:
      /\b[Bb]ackbone\.?[Jj][Ss]\b|\bBackbone\b(?!\s+(?:of|for|to|that|behind|in)\b)/,
  },
  { key: 'node.js', pattern: /\bnode\.?js\b|\bNode\b/ },
  { key: 'nextjs', pattern: /\bnext\.?js\b/i },
  { key: 'ruby on rails', pattern: /\bruby\s+on\s+rails\b|\bRails\b|\bRoR\b/ },
  { key: 'django', pattern: /\bdjango\b/i },
  { key: 'flask', pattern: /\bFlask\b/ },
  { key: 'graphql', pattern: /\bgraphql\b/i },
  // Data
  { key: 'postgresql', pattern: /\bpostgres(ql)?\b/i },
  { key: 'mysql', pattern: /\bmysql\b/i },
  { key: 'mongodb', pattern: /\bmongo(db)?\b/i },
  { key: 'redis', pattern: /\bredis\b/i },
  { key: 'elasticsearch', pattern: /\belastic\s?search\b/i },
  { key: 'kafka', pattern: /\bkafka\b/i },
  { key: 'hadoop', pattern: /\bhadoop\b/i },
  {
    key: 'spark',
    pattern:
      /\bApache Spark\b|\bSpark\b(?=[\s,/)]+(?:\w+\s+)?(?:Hadoop|Kafka|Scala|SQL|Python|Airflow|Hive|EMR|Databricks|streaming|jobs?|clusters?)\b)|\bPySpark\b/i,
  },
  // Infrastructure
  { key: 'amazon web services', pattern: /\bAWS\b|\bamazon web services\b/i },
  { key: 'google cloud platform', pattern: /\bGCP\b|\bgoogle cloud\b/i },
  { key: 'azure', pattern: /\bazure\b/i },
  { key: 'docker', pattern: /\bdocker\b/i },
  { key: 'kubernetes', pattern: /\bkubernetes\b|\bk8s\b/i },
  { key: 'terraform', pattern: /\bterraform\b/i },
  { key: 'linux', pattern: /\blinux\b/i },
  // Mobile
  { key: 'ios', pattern: /\biOS\b/ },
  { key: 'android', pattern: /\bandroid\b/i },
  { key: 'flutter', pattern: /\bflutter\b/i },
  // Machine learning
  { key: 'ml', pattern: /\bmachine[\s-]learning\b|\bML\b/ },
  { key: 'llms', pattern: /\bLLMs?\b|\blarge language models?\b/ },
  { key: 'pytorch', pattern: /\bpytorch\b/i },
  { key: 'tensorflow', pattern: /\btensorflow\b/i },
];

/** Tags, entities and links out of a post's HTML, as plain text. */
export const plainText = (html: string) =>
  html
    .replace(/<a\s[^>]*>.*?<\/a>/gis, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#x([0-9a-f]+);|&#(\d+);/gi, (_, hex: string, dec: string) => {
      const code = hex ? parseInt(hex, 16) : Number(dec);
      return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : ' ';
    })
    .replace(/&(amp|lt|gt|quot|nbsp);/g, (_, name: string) =>
      name === 'amp' ? '&' : name === 'lt' ? '<' : name === 'gt' ? '>' : ' '
    )
    .replace(/https?:\/\/\S+/g, ' ');

/** The skills a post's text names, each once. */
export const keywordSkills = (html: string): ReadonlyArray<string> => {
  const text = plainText(html);
  return KEYWORDS.filter((k) => k.pattern.test(text)).map((k) => k.key);
};
