import { Container, LinkCard, Section } from '@jsonresume/ui';
import { paths } from '../links';
import * as l from '../pages/shared/layout.css';
import { SiteLink } from '../SiteLink';
import { SectionIntro } from './SectionIntro';

/**
 * What a resume here is for once it's written. In 14 days to 2026-12-05,
 * the homepage sent 73 visits to /themes and 5 to /jobs; nothing on it
 * named the jobs, the hiring trends or the assistants.
 */
const places = [
  {
    title: 'Jobs matched to your resume',
    description:
      'Every post in Hacker News’ “Who is hiring?”, searchable, and ranked against your resume when you sign in.',
    href: paths.jobs,
  },
  {
    title: 'Hiring trends',
    description:
      'What companies ask for and pay, month by month, and twelve years of people looking for work.',
    href: paths.jobTrends,
  },
  {
    title: 'Your AI assistant',
    description:
      'Connect Claude, ChatGPT or Cursor to edit your resume, check it and find jobs for it.',
    href: paths.mcp,
  },
];

export function PutToWork() {
  return (
    <Section spacing="xl" aria-labelledby="put-to-work">
      <Container>
        <SectionIntro id="put-to-work" overline="Then" title="Put it to work" />
        <ul className={l.cardGridWide}>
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
  );
}
