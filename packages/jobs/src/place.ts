/** The places a city string already names: "New York, NY" → new york, ny. */
const named = (city: string) =>
  new Set(
    city
      .split(/[,;/()]|\s+(?:or|and)\s+/i)
      .map((part) => part.trim().toLowerCase())
      .filter(Boolean)
  );

/**
 * A place as one line, each part once: job posts and resumes often put the
 * state or country in the city too ("New York, NY" in NY, US), or repeat
 * it ("Berlin, Berlin"), which read "New York, NY, NY, US". A two-letter
 * country code is shown in capitals.
 */
export const placeText = (
  city: string | null | undefined,
  region: string | null | undefined,
  countryCode: string | null | undefined
): string | null => {
  const has = named(city ?? '');
  const code = countryCode?.trim();
  const parts: string[] = [];
  for (const raw of [
    city,
    region,
    code && /^[a-z]{2}$/i.test(code) ? code.toUpperCase() : code,
  ]) {
    const part = raw?.trim();
    const key = part?.toLowerCase();
    if (!part || !key || (parts.length > 0 && has.has(key))) continue;
    if (parts.some((seen) => seen.toLowerCase() === key)) continue;
    parts.push(part);
  }
  return parts.join(', ') || null;
};
