import { Button, CodeBlock, Hero } from '@jsonresume/ui';
import { facts } from '@repo/content/facts';
import { track } from '@repo/posthog/browser';
import { useEffect } from 'react';
import { paths, themeImageUrl } from '../links';
import { SiteLink } from '../SiteLink';
import * as s from './home.css';

// An excerpt of the sample resume the theme screenshots were rendered from,
// so the JSON and the picture beside it say the same thing.
const sample = `{
  "basics": {
    "name": "Jane Developer",
    "label": "Full Stack Software Engineer",
    "email": "jane.developer@example.com"
  },
  "work": [{
    "name": "TechCorp Inc",
    "position": "Senior Software Engineer",
    "startDate": "2021-03-01"
  }],
  "skills": [{
    "name": "Frontend",
    "keywords": ["React", "TypeScript"]
  }]
}`;

function ResumeDemo() {
  return (
    <div className={s.demo}>
      <CodeBlock className={s.demoCode} code={sample} label="resume.json" />
      <img
        className={s.demoPreview}
        src={themeImageUrl('bold-header-statement')}
        alt="The same resume rendered with the Bold Header Statement theme: a teal header with Jane Developer's name, then her experience at TechCorp Inc."
        width={800}
        height={640}
        fetchPriority="high"
      />
    </div>
  );
}

/** Which hero a visit sees: B on the test's days (see home.css). */
const heroShown = () =>
  document.documentElement.dataset['hero'] === 'b' ? 'b' : 'a';

/** Both heroes' words; the page shows one. */
const both = (a: string, b: string) => (
  <>
    <span className={s.heroA}>{a}</span>
    <span className={s.heroB}>{b}</span>
  </>
);

export function HomeHero() {
  useEffect(() => {
    track('home_hero_seen', { variant: heroShown() });
  }, []);
  return (
    <Hero
      eyebrow={both('The open resume standard', 'Free and open source')}
      title={both('Your resume, as data.', 'Your resume, ready in minutes.')}
      lede={both(
        'Write your career once, or bring the resume you have, and publish it as a website, a PDF, a Word file or anything else you can build. Open source and free, since 2014.',
        `Upload the resume you have, or answer a few questions, and get your own page in any of ${facts.themeCount} themes, with PDF and Word downloads. Underneath, it is one open JSON file that you own and any tool can use.`
      )}
      actions={
        <>
          <Button asChild variant="primary" size="lg">
            <SiteLink href={paths.start}>Make your resume</SiteLink>
          </Button>
          <Button asChild size="lg">
            <SiteLink href={paths.themes}>Browse themes</SiteLink>
          </Button>
          <SiteLink href={paths.gettingStarted} className={s.devLink}>
            For developers →
          </SiteLink>
        </>
      }
      media={<ResumeDemo />}
    />
  );
}
