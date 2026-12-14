/**
 * Elegant, the most-read theme, loads Lato through Google's WebFont Loader:
 * a script that builds Google's URLs in the browser, where nothing can point
 * them at this site. Served pages get the stylesheet that loader would have
 * asked for, as a plain link (which localizeCdnAssets then serves from here),
 * with display=swap so text shows at once, as it did while the script loaded.
 */
const LOADER =
  /<script>\s*WebFontConfig\s*=\s*\{\s*google:\s*\{\s*families:\s*\[([^\]]*)\]\s*\}\s*\};\s*\(function\(\)\s*\{[^<]*?ajax\.googleapis\.com\/ajax\/libs\/webfont\/1\/webfont\.js[^<]*?\}\)\(\);\s*<\/script>/g;
const FAMILY = /^([A-Za-z0-9 ]+)(?::([\w,]+))?(?::([\w,-]+))?$/;

const sheetUrl = (list: string) => {
  const entries = [...list.matchAll(/'([^']*)'|"([^"]*)"/g)].map(
    (m) => m[1] ?? m[2] ?? ''
  );
  const parsed = entries.map((entry) => FAMILY.exec(entry.trim()));
  if (parsed.length === 0 || parsed.some((m) => m === null)) return undefined;
  const families = parsed
    .map((m) => (m?.[2] ? `${m[1]}:${m[2]}` : m?.[1] ?? ''))
    .map((family) => family.replace(/ /g, '+'))
    .join('|');
  const subsets = [
    ...new Set(parsed.flatMap((m) => m?.[3]?.split(',') ?? [])),
  ].join(',');
  const subset = subsets ? `&amp;subset=${subsets}` : '';
  return `https://fonts.googleapis.com/css?family=${families}${subset}&amp;display=swap`;
};

/** The page with Google's WebFont Loader swapped for its stylesheet link. */
export const webFontLinks = (html: string) =>
  html.replace(LOADER, (match, list: string) => {
    const href = sheetUrl(list);
    return href ? `<link rel="stylesheet" href="${href}">` : match;
  });
