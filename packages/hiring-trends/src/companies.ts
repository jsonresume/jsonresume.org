import { companyKey, type TrendPost } from './post';

const COMPANIES = 20;

/** The companies behind these posts, most posts first, as first written. */
export const companiesOf = (posts: ReadonlyArray<TrendPost>) => {
  const companies = new Map<string, { name: string; posts: number }>();
  for (const p of posts) {
    const k = companyKey(p.company);
    if (!k) continue;
    const seen = companies.get(k);
    companies.set(k, {
      name: seen?.name ?? p.company,
      posts: (seen?.posts ?? 0) + 1,
    });
  }
  return [...companies.values()]
    .sort((a, b) => b.posts - a.posts || a.name.localeCompare(b.name, 'en'))
    .slice(0, COMPANIES);
};
