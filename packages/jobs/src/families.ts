import { dot } from './vectors';

/** Above this cosine, two posts by one company are the same role reposted. */
export const SAME_ROLE = 0.9;

export interface FamilyInput {
  id: number;
  company: string;
  /** The parsed title: how a post without a vector is compared. */
  title: string;
  postedAt: Date;
  /** Null until embedded (not while the model account refuses work). */
  vector: Float32Array | null;
}

export interface Family {
  id: number;
  /** The family's first post. */
  familyId: number;
  /** Distinct months the role was posted in. */
  months: number;
}

const SUFFIXES =
  /\b(inc|llc|ltd|limited|gmbh|corp|corporation|co|company|plc|sa|ag|bv|pty)\b/g;

/** "Acme, Inc." and "ACME" are one company. */
export const companyKey = (company: string): string =>
  company
    .toLowerCase()
    .replace(/\(.*?\)/g, ' ')
    .replace(SUFFIXES, ' ')
    .replace(/[^a-z0-9]+/g, '');

const LEVELS =
  /\b(senior|sr|junior|jr|staff|principal|lead|remote|full|time|the|and|of|a|for|at|i|ii|iii)\b/g;

/**
 * A title without its level or filler: "Senior Backend Engineer (Remote)"
 * and "Backend Engineer" are one role. Of 427 cross-month pairs of posts by
 * one company (200 days to 2026-12-16), equal keys were the same role by
 * vector 189 times in 194 (97%), and found 189 of the 277 such pairs.
 */
export const titleKey = (title: string): string =>
  title
    .toLowerCase()
    .replace(LEVELS, ' ')
    .replace(/[^a-z0-9+#]+/g, ' ')
    .trim();

/** Two posts by one company, from different months: one role reposted? */
const sameRole = (a: FamilyInput, b: FamilyInput) => {
  if (a.vector && b.vector) return dot(a.vector, b.vector) > SAME_ROLE;
  const key = titleKey(a.title);
  return key !== '' && key === titleKey(b.title);
};

const month = (d: Date) => `${d.getUTCFullYear()}-${d.getUTCMonth()}`;

/**
 * Companies repost a role in every monthly thread. Posts by the same
 * company, from different months, whose vectors are nearly the same (or,
 * without a vector, whose titles match), form a family (transitively);
 * every post gets its family's first id and count of months.
 */
export const repostFamilies = (posts: ReadonlyArray<FamilyInput>): Family[] => {
  const parent = new Map<number, number>();
  const find = (x: number): number => {
    let root = x;
    while ((parent.get(root) ?? root) !== root) root = parent.get(root) ?? root;
    parent.set(x, root);
    return root;
  };
  const union = (a: number, b: number) => {
    const [ra, rb] = [find(a), find(b)];
    if (ra !== rb) parent.set(Math.max(ra, rb), Math.min(ra, rb));
  };

  const byCompany = new Map<string, FamilyInput[]>();
  for (const post of posts) {
    parent.set(post.id, post.id);
    const key = companyKey(post.company);
    if (!key) continue;
    byCompany.set(key, [...(byCompany.get(key) ?? []), post]);
  }
  for (const group of byCompany.values()) {
    for (let i = 0; i < group.length; i++) {
      for (let j = i + 1; j < group.length; j++) {
        const [a, b] = [group[i], group[j]];
        if (!a || !b || month(a.postedAt) === month(b.postedAt)) continue;
        if (sameRole(a, b)) union(a.id, b.id);
      }
    }
  }

  const months = new Map<number, Set<string>>();
  for (const post of posts) {
    const root = find(post.id);
    months.set(root, (months.get(root) ?? new Set()).add(month(post.postedAt)));
  }
  return posts.map((post) => {
    const root = find(post.id);
    return { id: post.id, familyId: root, months: months.get(root)?.size ?? 1 };
  });
};
