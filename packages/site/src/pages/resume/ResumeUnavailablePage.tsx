import {
  Button,
  CodeBlock,
  Container,
  PageHeader,
  Section,
  SectionIntro,
  Step,
  Steps,
} from '@jsonresume/ui';
import { gettingStarted, resumeHosting } from '@repo/content/pages';
import type { ResumeProblem } from '@repo/domain';
import { track } from '@repo/posthog/browser';
import { useEffect } from 'react';
import { InlineMarkdown } from '../../InlineMarkdown';
import { paths, resumeUrl as resumePath } from '../../links';
import { SiteLink } from '../../SiteLink';
import * as s from './resume.css';

/** How to publish, for someone who arrived at an empty /@name. */
function Publish({ username }: { username: string }) {
  const [write, gist] = gettingStarted.gistSteps;
  return (
    <Section spacing="lg">
      <Container size="prose">
        <SectionIntro overline="Is this you?" title="Publish your resume">
          Three steps, all free. The page updates whenever you edit the gist.
        </SectionIntro>
        <Steps layout="vertical">
          {[write, gist].map((step) =>
            step ? (
              <Step key={step.title} title={step.title}>
                <InlineMarkdown>{step.body}</InlineMarkdown>
              </Step>
            ) : null
          )}
          <Step title="Open your page">
            Your resume appears at <code>{resumePath(username)}</code>, in any
            theme, as a PDF or Word document, and as JSON, YAML or plain text.
          </Step>
        </Steps>
      </Container>
    </Section>
  );
}

function Actions({ problem }: { problem: ResumeProblem }) {
  const { username } = problem;
  switch (problem.kind) {
    case 'no-user':
    case 'no-gist':
      return (
        <>
          {/* /start reads a PDF, Word file or pasted text: no GitHub needed.
              First, since nobody took "Create a gist" in its first week
              (0 clicks in 36 visits; 33 left without clicking anything). */}
          <Button asChild variant="primary">
            <SiteLink href={paths.start}>Start from your resume</SiteLink>
          </Button>
          <Button asChild variant="secondary">
            <a href="https://gist.github.com">Or create a gist</a>
          </Button>
        </>
      );
    case 'unpublished':
    case 'private':
      return (
        <Button asChild variant="primary">
          <SiteLink href={paths.signIn}>Is this you? Sign in</SiteLink>
        </Button>
      );
    case 'no-variant':
      return (
        <Button asChild variant="primary">
          <a href={resumePath(username)}>Open their resume</a>
        </Button>
      );
    case 'github-down':
      return (
        <Button asChild variant="primary">
          <a href={resumePath(username)}>Try again</a>
        </Button>
      );
    case 'theme-missing':
    case 'theme-failed':
      return (
        <>
          <Button asChild variant="primary">
            <a href={resumePath(username)}>Open in the default theme</a>
          </Button>
          <Button asChild variant="secondary">
            <SiteLink href={paths.themes}>Browse themes</SiteLink>
          </Button>
        </>
      );
    case 'pdf-failed':
      return (
        <>
          <Button asChild variant="primary">
            <a href={resumePath(username, 'pdf')}>Try again</a>
          </Button>
          <Button asChild variant="secondary">
            <a href={resumePath(username)}>Open the page</a>
          </Button>
        </>
      );
    case 'unknown-format':
      return (
        <>
          <Button asChild variant="primary">
            <a href={resumePath(username)}>Open the page</a>
          </Button>
          {resumeHosting.formats.map((f) => (
            <Button key={f.extension} asChild variant="secondary">
              <a href={resumePath(username, f.extension)}>{f.label}</a>
            </Button>
          ))}
        </>
      );
    case 'not-json':
    case 'not-object':
      return (
        <Button asChild variant="secondary">
          <SiteLink href={paths.schema}>See the schema</SiteLink>
        </Button>
      );
  }
}

/** The signed-in owner's own page, with no resume yet: where to make one. */
const YourActions = () => (
  <>
    <Button asChild variant="primary">
      <SiteLink href={paths.start}>Make your resume</SiteLink>
    </Button>
    <Button asChild variant="secondary">
      <a href={paths.dashboardEditor}>Open the editor</a>
    </Button>
  </>
);

/**
 * /@username when there is no resume to show: what happened, what to do.
 * `owner`: the signed-in owner is looking at their own page.
 */
export function ResumeUnavailablePage({
  problem,
  owner = false,
}: {
  problem: ResumeProblem;
  owner?: boolean;
}) {
  const yours = owner && problem.kind === 'unpublished';
  const copy = yours
    ? resumeHosting.yours(problem.username)
    : resumeHosting.problems[problem.kind](problem);
  // Which problems people meet at /@name (a page view alone can't tell
  // a missing gist from a typo), to see which copy is worth improving.
  useEffect(() => {
    track('resume_unavailable', { problem: problem.kind, owner: yours });
  }, [problem.kind, yours]);
  const detail =
    problem.kind === 'not-json' || problem.kind === 'not-object'
      ? problem.message
      : undefined;
  return (
    <>
      <meta name="robots" content="noindex" />
      <PageHeader
        eyebrow={`@${problem.username}`}
        title={copy.title}
        description={<InlineMarkdown>{copy.body}</InlineMarkdown>}
        actions={yours ? <YourActions /> : <Actions problem={problem} />}
      />
      {detail ? (
        <Section spacing="md">
          <Container size="prose">
            <CodeBlock code={detail} />
          </Container>
        </Section>
      ) : null}
      {problem.kind === 'no-gist' ? (
        <Publish username={problem.username} />
      ) : null}
      {problem.kind === 'theme-failed' ? (
        <Section spacing="md">
          <Container size="prose">
            <a href={resumeHosting.reportIssue}>
              Report the theme problem on GitHub
            </a>
          </Container>
        </Section>
      ) : null}
    </>
  );
}
