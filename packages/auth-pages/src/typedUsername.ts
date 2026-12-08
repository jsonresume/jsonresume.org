/**
 * A username as it is typed: lowercase, with the dots, underscores and
 * spaces a username can't hold made hyphens ("jane.doe" → "jane-doe").
 * People kept sending names the form had already refused (15 tries from
 * 5 people in 14 days to 2026-12-08).
 */
export const typedUsername = (value: string) =>
  value
    .trimStart()
    .toLowerCase()
    .replace(/[._\s]+/g, '-');

/** As sent: also without a hyphen left at either end ("jane-" → "jane"). */
export const sentUsername = (value: string) =>
  typedUsername(value).replace(/^-+|-+$/g, '');

/**
 * Which rule a refused username broke, as a plain category for analytics
 * (never the name itself).
 */
export const brokenRule = (name: string) =>
  name.includes('@')
    ? 'email'
    : name.length > 39
    ? 'too_long'
    : /[^a-z0-9-]/.test(name)
    ? 'other_character'
    : name.includes('--')
    ? 'double_hyphen'
    : /^-|-$/.test(name)
    ? 'edge_hyphen'
    : 'other';
