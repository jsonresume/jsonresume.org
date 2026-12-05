# @repo/hiring-trends

The Hacker News hiring market, month by month, from every imported "Ask HN:
Who is hiring?" post in `app.jobs` (read by `@repo/jobs`' parser): what
`/jobs/trends` and `/jobs/trends/:skill` show, `GET /api/trends` serves, and
the MCP tools `get_hiring_trends` and `get_skill_trend` return.

- **Months are threads.** A thread's month and start are those of its first
  post. `early` counts each month's posts by the day the newest thread has
  reached, so a month still in progress is compared like for like.
- **Skills** are folded with `skillKey` (`@repo/jobs`): Node.js, NodeJS and
  Node JS are one. Shares are of posts, for the last three complete months,
  against the same months a year before when all of them were imported.
- **Pay** is only what posts state (annual USD, the middle of a range); a band
  needs ten posts. Outside $10k–$2M is left out as a typo or not annual.
- **Remote** keeps the parser's distinction: within named regions, or from
  anywhere.
- **Resumes** listing a skill come from Explore's index (public, listed).
- **Seekers** are "Ask HN: Who wants to be hired?" posts (`app.seeker_posts`),
  read from their template lines (Location / Remote / Willing to relocate /
  Technologies) by `seekers/parse.ts`: no model, and only those facts are
  kept, never text, names, emails or links. The jobs runner imports the
  newest two threads each run (`SEEKER_THREADS` reaches back; July 2014 on).
  Supply compares the same months on both sides.

`market(names)` puts a resume's skills (names and keywords) in the market for
`GET /api/me/trends`, the Jobs page's "Your skills in the market" and MCP
`get_my_skills_market`.

`HiringTrendsService` reads every post once an hour and computes everything in
memory (`overview.ts`, `skillTrend.ts`, pure functions with tests). The pages
are in `./ui`; `./slug` turns a skill key into its path segment
(`machine learning` → `machine-learning`).

Only parses made since the current prompt (`CURRENT_PARSER`, 2026-10-25)
are read: earlier ones came from the old registry's several prompt versions.
Posts can also be parsed without OpenAI, by hand or by agents following the
parser's instructions, and saved with `apps/app/scripts/apply-parses.ts`.
`history.ts` counts every thread's posts since April 2011 (one request per
thread, `HN_THREAD_COUNTS`), for the long chart.

Trends need every month parsed by the same prompt: after a parser change,
reparse old posts with the jobs runner (`JOBS_REPARSE_BEFORE`, `JOBS_DAYS`,
`JOBS_THREADS`, `JOBS_PARSE_LIMIT`; see `apps/app/server/jobs.ts`).
