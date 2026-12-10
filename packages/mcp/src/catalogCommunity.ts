import type { McpToolInfo } from './catalog';

/** The catalog's community tools: contributors, and feedback on the site. */
export const communityTools: ReadonlyArray<McpToolInfo> = [
  {
    name: 'list_contributors',
    group: 'community',
    description:
      'Everyone who has contributed to JSON Resume, as on jsonresume.org/contributors: their GitHub or npm profile and every credit (commits, pull requests, issues, comments and reviews in the jsonresume repositories, themes on npm, projects in the directory, the team), each with a link to the work. Most involved first. Filter by words (a name, login, repository or theme) and by what they did.',
    writes: false,
  },
  {
    name: 'get_feedback_question',
    group: 'community',
    description:
      'The question jsonresume.org is asking its users this week, the same one the site’s feedback card asks: its text, the three answers (sad: not good, okay, happy: good) and the follow-up question for each. Use it when the person wants to tell jsonresume.org something, then send their answer with send_feedback.',
    writes: false,
  },
  {
    name: 'send_feedback',
    group: 'community',
    description:
      'Send the person’s feedback to the people who build jsonresume.org, as their answer to this week’s question (get_feedback_question): a score (sad, okay or happy) and, optionally, a comment in their own words, and may_reply if they agree the team may email them about it. Only when the person asks to give feedback or answers the question: never on your own, and never invent or summarise what they think. Kept with their account; read by the team to decide what to build.',
    writes: true,
  },
];
