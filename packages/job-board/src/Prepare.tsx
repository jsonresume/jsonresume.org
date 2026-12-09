import { Button, Card, Heading, Text } from '@jsonresume/ui';
import type { Job } from '@repo/api';
import type { PathwaysAsk } from '@repo/api/pathways';
import * as s from './job.css';

/** Questions for Pathways' copilot about this job, as links to ask them. */
export function Prepare({
  job,
  ask,
}: {
  job: Job;
  ask: (ask: PathwaysAsk) => string;
}) {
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
        Our career copilot reads your resume and this post.
      </Text>
      {questions.map(([action, label]) => (
        <Button key={label} asChild variant="secondary" size="sm">
          <a
            href={ask({ do: action, job: String(job.id) })}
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
