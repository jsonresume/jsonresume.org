import {
  Button,
  Callout,
  Container,
  LinkCard,
  PageHeader,
  SearchField,
  Section,
  SectionIntro,
} from '@jsonresume/ui';
import { track } from '@repo/posthog/browser';
import { useRouterState } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { paths, resumeUrl } from '../links';
import { SiteLink } from '../SiteLink';
import { LostTheme, themeIn } from './LostTheme';
import * as l from './shared/layout.css';
import * as s from './pages.css';

const places = [
  {
    title: 'Getting started',
    description: 'Write resume.json and publish it from a GitHub gist.',
    href: paths.gettingStarted,
  },
  {
    title: 'Themes',
    description: 'Every theme, previewed on a real resume.',
    href: paths.themes,
  },
  {
    title: 'Jobs',
    description: 'Hacker News roles, ranked against your resume.',
    href: paths.jobs,
  },
  {
    title: 'Registry',
    description: 'What moved from registry.jsonresume.org, and what is coming.',
    href: paths.registry,
  },
];

/** "/thomasdavis" looks like a person: resumes live at /@thomasdavis. */
const usernameIn = (pathname: string) =>
  /^\/([a-z0-9][a-z0-9-]{0,38})\/?$/i.exec(pathname)?.[1];

export function NotFoundPage() {
  const pathname = useRouterState({ select: (r) => r.location.pathname });
  // After hydration: the server sends one 404.html for every missing page,
  // rendered at /404 (which looks like a username), so reading the path
  // while rendering told every missing page "Looking for @404?" and broke
  // hydration where the real path differs (React #418).
  const [username, setUsername] = useState<string>();
  const [theme, setTheme] = useState<string>();
  useEffect(() => {
    setUsername(usernameIn(pathname));
    setTheme(themeIn(pathname));
  }, [pathname]);
  // Which missing pages people reach, and from where: broken links to fix.
  useEffect(() => {
    let from = 'direct';
    try {
      if (document.referrer) from = new URL(document.referrer).host;
    } catch {
      from = 'unknown';
    }
    track('page_not_found', { path: pathname.slice(0, 120), from });
  }, [pathname]);
  return (
    <>
      {/* React hoists this into <head>; missing pages stay out of search. */}
      <meta name="robots" content="noindex" />
      <PageHeader
        title="Page not found"
        description="This page doesn’t exist, or it hasn’t moved to the new site yet."
        actions={
          <Button asChild variant="primary">
            <SiteLink href={paths.home}>Go to the home page</SiteLink>
          </Button>
        }
      />
      <Section spacing="md">
        <Container>
          <div className={l.stack}>
            {username ? (
              <Callout tone="info" title={`Looking for @${username}?`}>
                Resumes live at{' '}
                <SiteLink href={resumeUrl(username)}>
                  jsonresume.org/@{username}
                </SiteLink>
                .
              </Callout>
            ) : null}
            {theme ? <LostTheme name={theme} /> : null}
            <form action={paths.explore} method="get" role="search">
              <div className={s.lostSearch}>
                <SearchField
                  key={username ?? ''}
                  name="q"
                  defaultValue={username ?? ''}
                  aria-label="Search resumes"
                  placeholder="Find someone by name or skill"
                />
                <Button type="submit" variant="secondary">
                  Search resumes
                </Button>
              </div>
            </form>
          </div>
        </Container>
      </Section>
      <Section spacing="md" aria-labelledby="lost-places">
        <Container>
          <SectionIntro
            overline="Or try"
            title="Popular pages"
            headingId="lost-places"
          />
          <ul className={l.cardGrid2}>
            {places.map((place) => (
              <li key={place.href}>
                <LinkCard
                  asChild
                  title={place.title}
                  description={place.description}
                >
                  <SiteLink href={place.href} />
                </LinkCard>
              </li>
            ))}
          </ul>
        </Container>
      </Section>
    </>
  );
}
