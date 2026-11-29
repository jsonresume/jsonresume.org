import { skillKey, skillSpellings } from '@repo/jobs/skills';

/** A search word, and what it also counts as. */
export interface Term {
  /** As typed, lower-cased. */
  word: string;
  /** Its skill key (`skillKey`): "nodejs", "Node JS" and "node.js" share one. */
  key: string;
  /**
   * The one-word names it goes by, itself first: "k8s" is also
   * "kubernetes" and "kube", "js" also "javascript" (`SKILL_ALIASES`).
   */
  spellings: ReadonlyArray<string>;
}

/**
 * A search word with the other names of the skill it is, so "nodejs"
 * finds people who wrote "Node.js" or "node", and "k8s" people who wrote
 * "Kubernetes". Names of more than one word ("machine learning") match
 * through the skill key, not the words.
 */
export const termOf = (word: string): Term => {
  const key = skillKey(word);
  const others = [key, ...skillSpellings(key)].filter(
    (name) => name !== word && !/\s/.test(name)
  );
  return { word, key, spellings: [...new Set([word, ...others])] };
};
