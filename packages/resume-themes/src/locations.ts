import { withStringLocations } from '@jsonresume/utils';
import { Predicate } from 'effect';

/** The theme exports `supportsStructuredLocations = true` beside `render`. */
const readsObjects = (theme: unknown) =>
  Predicate.hasProperty(theme, 'supportsStructuredLocations') &&
  theme.supportsStructuredLocations === true;

/**
 * Work, volunteer and education locations as the theme reads them: objects,
 * like `basics.location`, for a theme that opts in; "City, Region, CC"
 * strings for the rest (#323). The same rule as resume-cli (#1127).
 */
export const locationsFor = <A>(theme: unknown, resume: A): A =>
  readsObjects(theme) ? resume : withStringLocations(resume);
