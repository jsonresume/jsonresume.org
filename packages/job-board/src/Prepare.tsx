import { Button, Card, Heading, Text } from '@jsonresume/ui';
import { useSignedInHint } from '@repo/api-client/hints';
import type { Job } from '@repo/api';
import type { PathwaysAsk } from '@repo/api/pathways';
import * as s from './job.css';

/**
 * Questions for Pathways' copilot about this job, as links to ask them.
 * Signed out, the same questions go by /start (`start`): bring a resume
 * there, then the question is asked once it is saved. They led to a
 * sign-in page and then to a copilot with no resume to read; job pages
 * were 323 landings in two weeks, and one went on to make a resume
 * (2026-12-09).
 */
export function Prepare({
  job,
  ask,
  start,
}: {
  job: Job;
  ask: (ask: PathwaysAsk) => string;
  start?: ((ask: PathwaysAsk) => string) | undefined;
}) {
  const direct = useSignedInHint() || start === undefined;
  const link = direct ? ask : start;
  const questions = [
    ['tailor', 'Tailor my resume to it'],
    ['cover-letter', 'Write a cover letter'],
    ['interview', 'Practise the interview'],
  ] as const;
  return (
    <Card tone="raised" className={s.prepare}>
      <Heading level={2} size="group">
        Get ready with Pathways
      </Heading>
      <Text size="sm" tone="muted">
        {direct
          ? 'Our career copilot reads your resume and this post.'
          : 'Bring your resume, no account needed to start. Our career copilot then reads it and this post.'}
      </Text>
      {questions.map(([action, label]) => (
        <Button key={label} asChild variant="secondary" size="sm">
          <a
            href={link({ do: action, job: String(job.id) })}
            rel="nofollow"
            data-action={action}
          >
            {label}
          </a>
        </Button>
      ))}
    </Card>
  );
}
