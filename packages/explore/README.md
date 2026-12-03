# @repo/explore

Explore (`/explore`, the `search_resumes` MCP tool): every public resume,
searchable by name, headline, place, skill and employer.

- **Who is listed:** ghosts (gist resumes mirrored here) and verified
  accounts that haven't opted out (`app.profiles.listed`): pages that open.
  The registry's copies (`public.resumes`) are not listed; most of their
  gists are gone, and a live one becomes a ghost when its page is visited.
  Resumes with no section (work, education, skills, projects and the
  like) are left out: a name and a tagline is a template or an advert.
  The sitemap's resume files list the same people.
- **Search:** every word must match; skills count most, then name and
  headline. A skill matches by any name `@repo/jobs`' `SKILL_ALIASES`
  knows it by (`spellings.ts`): "nodejs", "node" and "Node.js" find the
  same people, "k8s" finds "Kubernetes". No query shows the fullest
  resumes first. 24 per page.
- **Index:** built in memory from Postgres (only basics, skills and work),
  kept ten minutes, and rebuilt at once when someone opts in or out.
  `listings` gives everyone in it, for the sitemap (`/sitemap-resumes-N.xml`).
