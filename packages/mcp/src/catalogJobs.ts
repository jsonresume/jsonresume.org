import type { McpToolInfo } from './catalog';

/** The catalog's job tools: the board, matches, marks and directions. */
export const jobTools: ReadonlyArray<McpToolInfo> = [
  {
    name: 'search_jobs',
    group: 'jobs',
    description:
      'Search the open jobs from Hacker News “Who is hiring?” (the last two monthly threads) by words, where (remote, anywhere, onsite), level, least yearly pay in USD, the country someone lives in (open_to: only jobs they can take from there), and the company’s industry (industry). Also returns board_url, the same search on the site, and feed_url, an Atom feed of it (newest first) that a feed reader, Slack or a scheduled agent can poll to follow new posts. When nothing matches, without lists each filter whose removal alone finds jobs, with how many.',
    writes: false,
  },
  {
    name: 'match_jobs',
    group: 'jobs',
    description:
      'Open jobs ranked by how well they fit your resume: a 0 to 100 fit judged by AI against each post, with the post’s best role for you and why. Jobs you can’t take from where you live (basics.location.countryCode) are left out; low pay or a role below your level caps the fit; your marks nudge the order. Same filters as search_jobs.',
    writes: false,
  },
  {
    name: 'get_job',
    group: 'jobs',
    description:
      'One job in full: the role, company, pay, where, skills, responsibilities, how to apply, the original post, your mark, and up to five similar open jobs at other companies.',
    writes: false,
  },
  {
    name: 'get_job_document',
    group: 'jobs',
    description:
      'One job as a JSON Resume job-schema v1 document: title, company and its site, where, pay as the post words it, the facets tools filter on (remote scope, seniority, employment type, visa), skills, responsibilities, qualifications, how to apply and the original post. For handing a job to other tools.',
    writes: false,
  },
  {
    name: 'get_company',
    group: 'jobs',
    description:
      'A company that has posted on the board, as a JSON Resume company-schema document (its name, its site when its posts link it, where its jobs are, its remote policy when every post agrees, the technologies its posts ask for), with its open jobs, or, when none are open, its most recent past roles (`past`) and the open jobs elsewhere most like the newest of them (`similar`), and the “Who is hiring?” months it posted in (`months`, YYYY-MM, newest first; posts kept since September 2023).',
    writes: false,
  },
  {
    name: 'mark_job',
    group: 'jobs',
    description:
      'Record what you think of a job: interested, maybe, applied or not_interested (null clears it), with an optional note and, for not_interested, the reason (pay, place, sector, stack, level, company, role, other). Marks shape match_jobs and decide_jobs, and teach decide_jobs’s suggestions.',
    writes: true,
  },
  {
    name: 'get_career_directions',
    group: 'jobs',
    description:
      'The directions your career could take now: the open jobs that fit your resume, grouped by kind of role (founding engineer, engineering leadership, AI…), each with its best and typical fit, median pay, how often it is remote, the skills it asks for, and those your resume doesn’t show yet.',
    writes: false,
  },
  {
    name: 'list_marked_jobs',
    group: 'jobs',
    description:
      'The jobs you have marked, newest first, optionally only one mark (e.g. applied), with your notes.',
    writes: false,
  },
  {
    name: 'get_hiring_trends',
    group: 'jobs',
    description:
      'The Hacker News hiring market from every “Who is hiring?” thread read by the current parser (September 2025 on), as on jsonresume.org/jobs/trends: posts and companies per month (with `early`, the posts by the day the newest thread has reached, to compare a month in progress), new companies, where the work is (on-site, hybrid, remote within a region, remote anywhere), stated pay and visa sponsorship per month; for the last three complete months, the skills asked for most and those rising and falling against a year before; stated pay by level; the countries posts name; and supply against demand: for each skill, people listing it in “Who wants to be hired?” per job post asking for it (`supply`, most contested first; `seekers` per month); `history`, every thread’s post count since April 2011; and `seekersSince`, “Who wants to be hired?” since 2014 year by year (who won’t work remotely, who will relocate, who is outside the US) with the skills seekers list most more and less than in 2014; and `industries`, what the hiring companies work on (AI, business software, healthcare… from October 2026, a company in up to three) with each industry’s share of posts, remote share, median stated pay and top skills; and `reach`, for each country people seek work from, those seeking work there against the job posts open to them (based there, remote for their region, remote anywhere); `countries`, the ISO codes with a page (get_country_trend); and `mentionsSince`, every “Who is hiring?” post since April 2011 by the skills it names (keyword-matched, so mentions rather than asks): the skills named by the most more posts than in 2011 (`rising`), those furthest below their peak (`faded`, with `peak` and `peakYear`), and yearly shares for the biggest riser and fader (`lines`). Shares are 0 to 1; pay is annual USD, the middle of each stated range.',
    writes: false,
  },
  {
    name: 'get_skill_trend',
    group: 'jobs',
    description:
      'One skill across the “Who is hiring?” threads, as on jsonresume.org/jobs/trends/<skill>: its share of posts each month and against a year before, stated pay for it against all posts (last 12 months), remote mix, levels, the skills asked for with it, the companies asking for it now, how many people seeking work list it (and per job post asking), its share of each year’s “Who wants to be hired?” posts since 2014, `mentionYears` (the share of each year’s “Who is hiring?” posts that name it since 2011, found by keyword, so mentions rather than asks; empty for skills not covered), and how many public resumes on jsonresume.org list it.',
    writes: false,
  },
  {
    name: 'get_industry_trend',
    group: 'jobs',
    description:
      'One industry among the companies posting in “Who is hiring?” (what they work on, read from each post since October 2026), as on jsonresume.org/jobs/trends/industries/<industry>: its share of posts each month, and for the last complete months its remote mix, stated pay against all posts, levels, company stages (seed, Series A–B, public, bootstrapped…), the skills it asks for against every post, and the companies hiring. Industries: AI and machine learning, developer tools, cloud and infrastructure, security, data and analytics, business software, fintech, healthcare, hardware and robotics, education and more; get_hiring_trends lists them with their share of posts.',
    writes: false,
  },
  {
    name: 'get_country_trend',
    group: 'jobs',
    description:
      'One country across “Who is hiring?” and “Who wants to be hired?”, as on jsonresume.org/jobs/trends/countries/<country>: for the last three complete months, the job posts open to someone there (based there, remote for its region, remote anywhere) against the people there seeking work and the share who would relocate; each month’s posts open to them and people seeking work; the skills those posts ask for most against the share of people there listing them, and the skills people there list most; stated pay of remote posts open to them and of posts based there; the companies hiring there and how (on-site, hybrid, remote). Countries with 20 people seeking work or 15 posts based there in those months; get_hiring_trends lists them as `countries`. Shares are 0 to 1; pay is annual USD.',
    writes: false,
  },
  {
    name: 'get_month_trend',
    group: 'jobs',
    description:
      'One month’s Hacker News “Who is hiring?” thread, as on jsonresume.org/jobs/trends/months/<YYYY-MM>: its job posts, companies (and how many posted for the first time), where the work is, stated pay, visa sponsorship and “Who wants to be hired?” posts, against the month before; the 20 skills its posts ask for most with their share the month before; every company that posted, with how many posts and its company page when it has one; and the links to both threads. For the newest month, `day` says how many days its thread has been open `pace` how many posts the six complete months before had by the same day, on average, and `seekersPace` the “Who wants to be hired?” posts read by that day this month (`now`) and on average in those months (`usual`). `figures.seekers` counts everyone who posted in “Who wants to be hired?”. Months read in full start in September 2025.',
    writes: false,
  },
  {
    name: 'get_my_skills_market',
    group: 'jobs',
    description:
      'Your resume’s skills (each skill’s name and keywords) in the Hacker News hiring market, as the Jobs page shows: for each, its share of “Who is hiring?” posts in the last three complete months against a year before, people seeking work listing it per job post asking, median stated pay (last 12 months) and whether jsonresume.org/jobs/trends has a page for it. Most asked for first; skills no post asked for come last.',
    writes: false,
  },
  {
    name: 'get_my_seeking_post',
    group: 'jobs',
    description:
      'Your post for Hacker News “Who wants to be hired?”, in the thread’s format (Location, Remote, Willing to relocate, Technologies, Résumé/CV, Email), from your resume and job preferences, with your jsonresume.org page as the résumé, and the newest thread to post it in. Nothing is guessed: `gaps` names the lines left blank for you to fill in (willing to relocate always is). Lines are separated by blank lines, as Hacker News needs. It posts nothing: you post it yourself.',
    writes: false,
  },
];
