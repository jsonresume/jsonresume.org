import { isKnownSkill, skillKey } from '@repo/jobs';

/**
 * A skill name's keys with the spelling each came from: "C/C++" is C and
 * C++ when both are known skills, while "CI/CD" (a known skill) and
 * "TCP/IP" (parts not known) stay whole. Posts write pairs this way, and
 * counted whole they hid from both skills' trends.
 */
export const skillParts = (
  name: string
): Array<{ key: string; name: string }> => {
  const key = skillKey(name);
  if (!key) return [];
  if (isKnownSkill(key) || !name.includes('/')) return [{ key, name }];
  const parts = name
    .split('/')
    .map((part) => part.trim())
    .map((part) => ({ key: skillKey(part), name: part }));
  return parts.length > 1 && parts.every((p) => isKnownSkill(p.key))
    ? parts
    : [{ key, name }];
};
