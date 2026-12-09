import { readStartDraft } from '@repo/resume-editor/draft';
import { Predicate } from 'effect';
import { sentUsername } from './typedUsername';

/**
 * A username from a person's name, as a suggestion: "Zoë O'Brien" →
 * "zoe-obrien". Letters and digits only, words joined by hyphens, at most
 * 39 characters; undefined when nothing usable is left.
 */
export const usernameFromName = (name: string) => {
  const plain = name
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-');
  const trimmed = sentUsername(plain.slice(0, 39));
  return trimmed.length >= 2 ? trimmed : undefined;
};

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * What the resume made on /start already says, for the sign-up form that
 * Save it leads to: a username from its name, and its email. Read from
 * this browser only. Of 35 people who reached sign-up that way in two
 * weeks, 15 left without typing anything (2026-12-09).
 */
export const startDraftDetails = () => {
  const draft = readStartDraft();
  const basics = Predicate.isObject(draft?.resume)
    ? draft.resume['basics']
    : undefined;
  if (!Predicate.isObject(basics)) return {};
  const name = basics['name'];
  const email = basics['email'];
  return {
    username: Predicate.isString(name) ? usernameFromName(name) : undefined,
    email:
      Predicate.isString(email) && EMAIL.test(email.trim())
        ? email.trim()
        : undefined,
  };
};
