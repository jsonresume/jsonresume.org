import { Predicate } from 'effect';

type Entry = Record<string, unknown>;

const PHOTOS = ['image', 'picture', 'photo'];

/** A host kept for examples (RFC 2606), as isExampleUrl in resume-formats. */
const EXAMPLE_PHOTO =
  /^\s*https?:\/\/(?:[^/?#@]*@)?(?:[^/?#:]*\.)?(?:example\.(?:com|net|org)|example)(?:[:/?#]|\s*$)/i;

/** A LinkedIn photo link's expiry (`e`, in seconds), as in resume-formats. */
const LINKEDIN_EXPIRY =
  /^\s*https?:\/\/(?:[a-z0-9-]+\.)*licdn\.com\/\S*[?&]e=(\d{9,11})(?:&|\s*$)/i;

/** A web address or an inline image: what a page on this site can load. */
const WEB_PHOTO = /^\s*(?:https?:)?\/\/|^\s*data:image\//i;

/**
 * A photo no browser can load: one on a domain kept for examples (the
 * starter's https://example.com/photo.jpg, in 685 public resumes), a
 * LinkedIn link past its expiry, which LinkedIn answers with 403 (184 of
 * the 194 in public resumes, 2026-11-30), or a path on the writer's own
 * site or computer, such as profile.jpg or file:///C:/..., which is looked
 * for on jsonresume.org (37 public resumes, 2026-12-03).
 */
const unloadable = (url: string, now: number) => {
  if (!WEB_PHOTO.test(url) || EXAMPLE_PHOTO.test(url)) return true;
  const expiry = LINKEDIN_EXPIRY.exec(url)?.[1];
  return expiry !== undefined && Number(expiry) * 1000 < now;
};

/**
 * A photo as themes read it, a URL: Reactive Resume exports picture as
 * { url, size, effects, ... }, which themes printed into the img src as
 * text. An object's url is kept; anything else that isn't text goes, and
 * so does a photo that can't load, which showed as a broken image.
 */
export const withPhotoUrls = (basics: Entry, now = Date.now()): Entry => {
  const out: Entry = { ...basics };
  for (const key of PHOTOS) {
    const value = out[key];
    const url = Predicate.isObject(value) ? value['url'] : value;
    if (Predicate.isString(url) && url.trim() && !unloadable(url, now))
      out[key] = url;
    else if (value !== undefined) delete out[key];
  }
  return out;
};
