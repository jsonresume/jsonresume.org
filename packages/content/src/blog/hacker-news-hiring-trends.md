---
title: What twelve years of “Who is hiring?” say
date: 2026-12-05
author: The JSON Resume Team
description: Hacker News hiring, month by month since 2011, and twelve years of “Who wants to be hired?”, now on jsonresume.org/jobs/trends. More people than posts, TypeScript everywhere, AI companies, and what “remote” means outside the US.
---

On the first weekday of every month, Hacker News opens two threads: “Ask HN: Who is hiring?” for companies and “Ask HN: Who wants to be hired?” for people. We read every post in both and put what they say on one page, [jsonresume.org/jobs/trends](/jobs/trends), updated hourly. Here is what stands out as of December 2026.

## More people than posts

In 2018, the busiest year on record, each month's hiring thread drew between 663 and 971 job posts, and the people thread between 62 and 147. The lines crossed for the first time in April 2020, and for good in April 2023: every month since, more people have offered themselves than companies have posted, April 2025 aside. November 2026 had 233 job posts and 633 people looking for work.

The [long chart](/jobs/trends#history) goes back to April 2011 for job posts and to 2014 for people.

**Update, 6 December 2026:** in its first five days, December's “Who wants to be hired?” drew more people than any month before it, over 650: 45% more than usual (counting the posts we could read, 646 in the first five days, against 444 on average by the same day in the six months before). Its hiring thread went the other way, with 177 job posts against 221 on average by the same day. Each month's thread now has its own page, with every company that posted, such as [November 2026](/jobs/trends/months/2026-11) and [December so far](/jobs/trends/months/2026-12).

## What the people say, since 2014

“Who wants to be hired?” posts follow a template (location, remote, willing to relocate, technologies), so twelve years of them can be compared line by line:

- **Almost everyone will work remotely.** In 2014, 17% of people who answered the line would not; in 2026, under 1%.
- **Fewer will move.** 59% were willing to relocate in 2014, 43% in 2026.
- **Most are outside the US.** Of people who name their country, 50% were outside the US in 2014, 64% in 2026.
- **The stack changed.** TypeScript went from nowhere to 43% of people seeking work, React from 2% to 36%, PostgreSQL from 8% to 36%. HTML and CSS fell from over a quarter to 6%; jQuery from 12% to 1%; PHP from 19% to 4%.

Every skill has its own page with this line since 2014, such as [React](/jobs/trends/react) and [TypeScript](/jobs/trends/typescript).

## What companies named, since 2011

Job posts have no template, but they do name their stack. We searched all 93,696 posts since April 2011 for 54 skills by name, without AI, with care for names that are also words (“Go”, “Rust”) and for “Next.js” not being JavaScript. Against the recent posts AI has read, a name match was right at least nine times in ten for the skills we compared, Go and Rust among them. It counts posts that mention a skill, not only those that require it.

- **TypeScript caught JavaScript.** JavaScript was named in 30% of posts in 2014 and in 4% in 2026; TypeScript went from none to 23%. They met in 2020, at 15% each. Part of the fall is wording: posts now name TypeScript and React rather than the language under them.
- **The early-2010s stack faded.** iOS fell from 17% of posts in 2014 to 3%, Android from 16% to 3%, Angular (with AngularJS) from 14% to under 1%. Ruby on Rails peaked at 16% in 2012 and is at 3%; jQuery went from 10% to none; PHP from 10% to 1%.
- **The new one arrived.** React went from none to a peak of 29% in 2021, and is at 22%. PostgreSQL rose from 3% to 18%, Python from 17% to 25%, Kubernetes from none to 9% and Rust to 8.5%; LLMs, named by almost no one in 2022, are in 13%.

The pages for these skills now have this line since 2011 too, beside the people's line since 2014.

## What companies ask for

From September to November 2026, Python was in 24% of job posts, TypeScript in 19% (25% a year before) and React in 17% (22%). Rust is rising, at 8%. Seniors are most in demand: a senior post states a median $175,000 a year, staff and above $214,500.

Some skills are offered far more than they are asked for. Docker is listed by 18 people seeking work for every job post that asks for it, and FastAPI by about as many. The [supply table](/jobs/trends#supply) has the rest.

## Who is hiring

Since October 2026 we also read what each company works on. Of the posts that say, 39% are from AI companies. Industries differ most in how remote they are: about two in three developer-tools posts are remote, against one in four in hardware and robotics, which needs people near the hardware. Each industry has its own page, such as [AI and machine learning](/jobs/trends/industries/ai-ml) and [developer tools](/jobs/trends/industries/developer-tools).

## What “remote” means outside the US

Half of job posts are remote, but most remote posts are for one country or region, most often the US. From September to November 2026, someone in the US could apply to 504 of the 753 job posts. Someone in India, where 240 people posted that they were looking, could apply to 83, and only 4 of those were based there. Europe fares better than its local numbers suggest, because many remote posts are open to all of it. The [country table](/jobs/trends#reach) shows up to fifteen countries with at least 20 people looking, and fifteen have their own page, such as [India](/jobs/trends/countries/india) and [Germany](/jobs/trends/countries/germany): the posts open to people there against the people looking, and the skills each side names.

## How it's made

Every hiring post since September 2025 is read by AI with the same instructions, for its role, place, remote terms, pay, visa, skills and company. Posts back to April 2011 are searched for skills by name, without AI. “Who wants to be hired?” posts are read from their template, without AI, back to 2014. Pay is the middle of each stated range, in annual US dollars. The method and its limits are at the foot of [the trends page](/jobs/trends).

The data is also open: `GET /api/trends`, and the `get_hiring_trends`, `get_skill_trend`, `get_industry_trend` and `get_country_trend` tools for your AI assistant through [our MCP server](/mcp). If you're looking, [your skills in the market](/dashboard/jobs) shows how each skill on your resume compares.
