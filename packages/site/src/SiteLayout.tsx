import {
  Logo,
  SiteFooter,
  SiteHeader,
  SiteHeaderLink,
  SkipLink,
} from '@jsonresume/ui';
import { FEEDBACK_HASH, openFeedback } from '@repo/feedback/open';
import { useRouterState } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { HeaderAuth } from './HeaderAuth';
import {
  footerGroups,
  headerNav,
  legalNav,
  paths,
  type NavItem,
} from './links';
import { isSitePath, SiteLink } from './SiteLink';
import * as s from './siteLayout.css';

const isActive = (href: string, pathname: string) =>
  isSitePath(href) && (pathname === href || pathname.startsWith(`${href}/`));

const footerLink = (item: NavItem) => (
  <SiteLink key={item.label} href={item.href}>
    {item.label}
  </SiteLink>
);

/** jsonresume.org chrome: skip link, header navigation, footer. */
export function SiteLayout({ children }: { children: ReactNode }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  // The page on screen, which lags `pathname` while the next one loads.
  const shown = useRouterState({ select: (s) => s.matches.at(-1)?.id });

  return (
    <div className={s.page}>
      <SkipLink />
      <SiteHeader
        brand={
          <Logo asChild mark>
            <SiteLink href={paths.home}>JSON Resume</SiteLink>
          </Logo>
        }
        actions={<HeaderAuth />}
      >
        {headerNav.map((item) => (
          <SiteHeaderLink
            key={item.label}
            asChild
            active={isActive(item.href, pathname)}
          >
            <SiteLink href={item.href}>{item.label}</SiteLink>
          </SiteHeaderLink>
        ))}
      </SiteHeader>
      <main id="main" className={s.main}>
        {children}
      </main>
      {/*
        A new footer for each page shown: kept, it would move from the old
        page's end to the new one's, which browsers count as a layout shift
        when the next page takes over half a second (CLS 0.38, / to /start).
      */}
      <SiteFooter
        key={shown}
        brand={
          <Logo asChild mark>
            <SiteLink href={paths.home}>JSON Resume</SiteLink>
          </Logo>
        }
        groups={footerGroups.map((g) => ({
          title: g.title,
          links: g.items.map(footerLink),
        }))}
        legal={[
          ...legalNav.map(footerLink),
          // Feedback any time, not only when the card asks.
          <a
            key="feedback"
            href={FEEDBACK_HASH}
            onClick={(event) => {
              event.preventDefault();
              openFeedback();
            }}
          >
            Feedback
          </a>,
        ]}
        note="The open standard for resumes. Open source under the MIT license, built by volunteers since 2014."
      />
    </div>
  );
}
