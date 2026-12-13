import {
  Badge,
  BreadcrumbItem,
  Breadcrumbs,
  Button,
  Callout,
  Card,
  Container,
  Heading,
  Section,
  Text,
} from '@jsonresume/ui';
import type { Job } from '@repo/api';
import type { PathwaysAsk } from '@repo/api/pathways';
import {
  companyText,
  employmentLabels,
  hnUrl,
  monthsText,
  postedText,
  remoteText,
  salaryText,
  seniorityLabels,
  skillText,
} from './format';
import * as s from './job.css';
import { applyHref, Linkified } from './Linkified';
import { JobLinks } from './JobLinks';
import { Prepare } from './Prepare';
import { SimilarJobs } from './SimilarJobs';
import { VariantForJob } from './VariantForJob';
import { jobPageClicks } from './tracking';

function List({ title, items }: { title: string; items: readonly string[] }) {
  if (items.length === 0) return null;
  return (
    <section className={s.block}>
      <Heading level={2} size="subsection">
        {title}
      </Heading>
      <ul className={s.bullets}>
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </section>
  );
}

function Facts({ job }: { job: Job }) {
  const facts: Array<[string, string | null]> = [
    ['Pay', salaryText(job)],
    ['Where', [remoteText(job), job.location].filter(Boolean).join(' · ')],
    ['Time zones', job.timezones],
    ['Level', seniorityLabels[job.seniority]],
    ['Type', employmentLabels[job.employmentType]],
    [
      'Visa sponsorship',
      job.visa === 'unspecified' ? null : job.visa === 'yes' ? 'Yes' : 'No',
    ],
    ['Equity', job.equity],
    ['Posted', `${postedText(job.postedAt)} by ${job.author}`],
  ];
  return (
    <Card tone="raised" asChild>
      <dl className={s.facts}>
        {facts.map(([label, value]) =>
          value ? (
            <div key={label}>
              <dt className={s.factLabel}>{label}</dt>
              <dd
                className={s.factValue}
                // "Posted" counts from now: see JobCard.
                suppressHydrationWarning={label === 'Posted'}
              >
                {value}
              </dd>
            </div>
          ) : null
        )}
      </dl>
    </Card>
  );
}

/**
 * /jobs/:id: the role as parsed, with the original post below. `ask` links
 * a question to Pathways' copilot (the app's sign-in comes first).
 */
export function JobPage({
  job,
  boardHref,
  ask,
  startThenAsk,
  skillHref = () => undefined,
}: {
  job: Job;
  boardHref: string;
  /** A link that asks Pathways one of its known questions. */
  ask?: (ask: PathwaysAsk) => string;
  /** Signed out: the same asks by way of /start, to bring a resume first. */
  startThenAsk?: (ask: PathwaysAsk) => string;
  /** A skill's trend page, when it has one. */
  skillHref?: (skill: string) => string | undefined;
}) {
  const apply = applyHref(job.apply);
  const repost = monthsText(job.months);
  return (
    <Section spacing="lg">
      <Container size="wide">
        <Breadcrumbs className={s.crumbs}>
          <BreadcrumbItem href={boardHref}>Jobs</BreadcrumbItem>
          <BreadcrumbItem current>{companyText(job.company)}</BreadcrumbItem>
        </Breadcrumbs>
        <div className={s.layout} onClickCapture={jobPageClicks(job.closed)}>
          <article className={s.article}>
            <header className={s.header}>
              <Heading level={1} size="title">
                {job.title}
              </Heading>
              <p className={s.company}>{companyText(job.company)}</p>
              <div className={s.badges}>
                {repost && <Badge tone="brand">{repost}</Badge>}
                {job.skills.map((skill) => {
                  const href = skillHref(skill);
                  return href ? (
                    <a
                      key={skill}
                      href={href}
                      className={s.skillLink}
                      data-action="skill-trend"
                      title={`${skill} on Hacker News: demand, pay and people seeking work`}
                    >
                      <Badge tone="outline">{skill}</Badge>
                    </a>
                  ) : (
                    <Badge key={skill} tone="outline">
                      {skill}
                    </Badge>
                  );
                })}
              </div>
              {job.closed && (
                <Callout tone="warning" title="No longer on the board">
                  This post is from an older thread, a newer post replaced it,
                  or its author removed it. The company may still be hiring.
                </Callout>
              )}
              <div className={s.actions}>
                {apply && (
                  <Button asChild variant="primary">
                    <a href={apply} rel="nofollow noopener" data-action="apply">
                      Apply
                    </a>
                  </Button>
                )}
                <Button asChild variant="secondary">
                  <a href={hnUrl(job.id)} data-action="hacker-news">
                    View on Hacker News
                  </a>
                </Button>
              </div>
              <VariantForJob job={job} ask={ask} />
            </header>
            {job.summary && <Text size="md">{job.summary}</Text>}
            <List title="What you’ll do" items={job.responsibilities} />
            <List title="What they’re looking for" items={job.qualifications} />
            <List title="Skills" items={job.skillDetails.map(skillText)} />
            <section className={s.block}>
              <Heading level={2} size="subsection">
                The post
              </Heading>
              <blockquote className={s.post}>
                {job.post.map((paragraph, i) => (
                  <p key={i}>
                    <Linkified text={paragraph} />
                  </p>
                ))}
              </blockquote>
            </section>
          </article>
          <div className={s.aside}>
            <Facts job={job} />
            <SimilarJobs
              jobs={job.similar ?? []}
              jobHref={(id) => `${boardHref}/${id}`}
            />
            {ask ? <Prepare job={job} ask={ask} start={startThenAsk} /> : null}
            <JobLinks job={job} boardHref={boardHref} />
          </div>
        </div>
      </Container>
    </Section>
  );
}
