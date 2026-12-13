import {
  pathwaysHref,
  pathwaysQuery,
  type PathwaysAsk,
} from '@repo/api/pathways';
/** Where things live on jsonresume.org and beyond. */
export const paths = {
  home: '/',
  gettingStarted: '/getting-started',
  schema: '/schema',
  themes: '/themes',
  start: '/start',
  examples: '/examples',
  /** An example resume for a job title. */
  example: (slug: string) => `/examples/${slug}`,
  /** An example resume rendered by a theme, for the example page's frame. */
  exampleInTheme: (slug: string, theme: string) =>
    `/examples/${slug}/in/${theme}`,
  guides: '/guides',
  guide: (slug: string) => `/guides/${slug}`,
  /** A theme's own page: what it is, its preview and how to use it. */
  theme: (slug: string) => `/themes/${slug}`,
  projects: '/projects',
  team: '/team',
  contributors: '/contributors',
  cli: '/cli',
  ai: '/ai',
  themeDevelopment: '/theme-development',
  jobDescriptionSchema: '/job-description-schema',
  companySchema: '/company-schema',
  spec: '/spec',
  specJob: '/spec/job',
  specCompany: '/spec/company',
  media: '/media',
  blog: '/blog',
  post: (slug: string) => `/blog/${slug}`,
  signIn: '/signin',
  signUp: '/signup',
  chooseUsername: '/signup/username',
  forgotPassword: '/forgot-password',
  resetPassword: '/reset-password',
  oauthAuthorize: '/oauth/authorize',
  mcp: '/mcp',
  developers: '/developers',
  privacy: '/privacy',
  terms: '/terms',
  registry: '/registry',
  jobs: '/jobs',
  job: (id: number) => `/jobs/${id}`,
  jobCompany: (slug: string) => `/jobs/companies/${slug}`,
  jobTrends: '/jobs/trends',
  /** A skill's trend page, by its slug (skillSlug in @repo/hiring-trends). */
  jobSkillTrend: (slug: string) => `/jobs/trends/${slug}`,
  /** An industry's trend page, by its slug (industrySlug). */
  jobIndustryTrend: (slug: string) => `/jobs/trends/industries/${slug}`,
  /** A country's trend page, by its slug (countrySlug). */
  jobCountryTrend: (slug: string) => `/jobs/trends/countries/${slug}`,
  /** One month's "Who is hiring?" thread, "2026-12". */
  jobMonthTrend: (month: string) => `/jobs/trends/months/${month}`,
  dashboard: '/dashboard',
  dashboardJobs: '/dashboard/jobs',
  jobEmailStop: '/jobs/email/stop',
  /** Every email's on/off switch, from the link in any email. */
  emailSettings: '/emails',
  /** Pathways, putting one of its known questions to the copilot on arrival. */
  pathways: (ask?: PathwaysAsk) =>
    ask ? pathwaysHref(ask) : '/dashboard/pathways',
  /** /start, then on to Pathways' question once the resume is saved. */
  startThenAsk: (ask: PathwaysAsk) => `/start?${pathwaysQuery(ask)}`,
  explore: '/explore',
  apps: '/apps',
  timeline: (username: string) => `/@${username}/timeline`,
  dashboardResume: '/dashboard/resume',
  dashboardEditor: '/dashboard/editor',
  dashboardSettings: '/dashboard/settings',
} as const;

export const external = {
  // The docs site is a separate static build on GitHub Pages.
  docs: 'https://jsonresume.org/docs',
  github: 'https://github.com/jsonresume/jsonresume.org',
  discord: 'https://discord.gg/GTZtn8pTXC',
  contributing:
    'https://github.com/jsonresume/jsonresume.org/blob/master/CONTRIBUTING.md',
} as const;

/** A resume's page on this site; `extension` for pdf, docx, json and the rest. */
export const resumeUrl = (username: string, extension?: string) =>
  extension ? `/@${username}.${extension}` : `/@${username}`;

/** Live preview of a theme, rendered from a real resume hosted here. */
/** A theme on a real resume: the sample one, or `username`'s own. */
export const themePreviewUrl = (slug: string, username = 'thomasdavis') =>
  `${resumeUrl(username)}?theme=${encodeURIComponent(slug)}`;

/** The theme open in the gallery's preview, where the rest are a click away. */
export const themeInGalleryUrl = (slug: string) =>
  `${paths.themes}?theme=${encodeURIComponent(slug)}`;

/** Bump the revision when previews change: static images are cached for a day. */
export const themeImageUrl = (slug: string) =>
  `/img/themes/${slug}.webp?v=20261107-print`;

export const siteUrl = 'https://jsonresume.org';

export interface NavItem {
  label: string;
  href: string;
}

export const headerNav: NavItem[] = [
  { label: 'Getting started', href: paths.gettingStarted },
  { label: 'Schema', href: paths.schema },
  { label: 'Themes', href: paths.themes },
  { label: 'Explore', href: paths.explore },
  { label: 'Jobs', href: paths.jobs },
  { label: 'MCP', href: paths.mcp },
  { label: 'Docs', href: external.docs },
  { label: 'Blog', href: paths.blog },
];

export interface NavGroup {
  title: string;
  items: NavItem[];
}

export const footerGroups: NavGroup[] = [
  {
    title: 'Resume',
    items: [
      { label: 'Getting started', href: paths.gettingStarted },
      { label: 'Schema', href: paths.schema },
      { label: 'Themes', href: paths.themes },
      { label: 'Resume examples', href: paths.examples },
      { label: 'Resume guides', href: paths.guides },
      { label: 'Explore resumes', href: paths.explore },
      { label: 'Apps', href: paths.apps },
      { label: 'Jobs', href: paths.jobs },
    ],
  },
  {
    title: 'Build',
    items: [
      { label: 'CLI', href: paths.cli },
      { label: 'Theme development', href: paths.themeDevelopment },
      { label: 'Specification', href: paths.spec },
      { label: 'Job description schema', href: paths.jobDescriptionSchema },
      { label: 'Company schema', href: paths.companySchema },
      { label: 'MCP for agents', href: paths.mcp },
      { label: 'AI', href: paths.ai },
      { label: 'Sign in with JSON Resume', href: paths.developers },
    ],
  },
  {
    title: 'Project',
    items: [
      { label: 'Blog', href: paths.blog },
      { label: 'Projects', href: paths.projects },
      { label: 'Team', href: paths.team },
      { label: 'Contributors', href: paths.contributors },
      { label: 'Media', href: paths.media },
      { label: 'GitHub', href: external.github },
      { label: 'Discord', href: external.discord },
    ],
  },
];

export const legalNav: NavItem[] = [
  { label: 'Privacy', href: paths.privacy },
  { label: 'Terms', href: paths.terms },
];

/** Every footer link, in order. */
export const footerNav: NavItem[] = [
  ...footerGroups.flatMap((g) => g.items),
  ...legalNav,
];
