import { useAtomValue } from '@effect/atom-react';
import { Card, Heading, Stack, Table, Td, Text, Th } from '@jsonresume/ui';
import type { SkillMarket } from '@repo/api';
import { mySkillsMarketAtom } from '@repo/api-client';
import { skillSlug } from '@repo/hiring-trends/slug';
import { AsyncResult } from 'effect/reactivity';
import { useEffect } from 'react';
import { jobsEvent } from './labels';

const MONTHS = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
const month = (m: string) =>
  `${MONTHS[Number(m.slice(5, 7)) - 1] ?? ''} ${m.slice(0, 4)}`;
const pct = (share: number) => {
  const p = share * 100;
  return `${p > 0 && p < 1 ? p.toFixed(1) : Math.round(p)}%`;
};

/** Its share of posts, and how it moved on a year before. */
const demand = (s: SkillMarket) => {
  if (s.posts === 0) return 'Not asked for';
  if (s.before === null) return pct(s.share);
  const pts = Math.round((s.share - s.before) * 100);
  return `${pct(s.share)} (${pts > 0 ? '+' : pts < 0 ? '−' : '±'}${Math.abs(
    pts
  )} pts)`;
};

const name = (s: SkillMarket, position: number) =>
  s.tracked ? (
    <a
      href={`/jobs/trends/${skillSlug(s.key)}`}
      onClick={() => jobsEvent('skills_market_clicked', { position })}
    >
      {s.name}
    </a>
  ) : (
    s.name
  );

/**
 * The resume's skills in the "Who is hiring?" market: how often posts ask
 * for each, against a year before, people seeking work per post, stated
 * pay. Nothing shows when it can't load: the jobs above don't need it.
 */
export function SkillsMarket() {
  const result = useAtomValue(mySkillsMarketAtom);
  const market = AsyncResult.isSuccess(result) ? result.value : undefined;
  const asked = market?.skills.filter((s) => s.posts > 0) ?? [];
  const shown = [
    ...asked,
    ...(market?.skills.filter((s) => s.posts === 0) ?? []),
  ].slice(0, 15);
  // New on 2026-12-05: whether people see it, and follow it to the trends.
  useEffect(() => {
    if (asked.length > 0)
      jobsEvent('skills_market_shown', {
        skills: shown.length,
        asked: asked.length,
      });
    // Once when it appears.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [asked.length > 0]);
  if (!market || asked.length === 0) return null;
  const { window } = market;
  return (
    <Card tone="raised">
      <Stack gap={3}>
        <Heading level={2} size="subsection">
          Your skills in the market
        </Heading>
        <Text size="sm" tone="muted">
          From the {window.posts} “Who is hiring?” posts in {month(window.from)}
          –{month(window.to)}, against people seeking work in the same months.{' '}
          <a href="/jobs/trends">See every trend</a>.
        </Text>
        <Table aria-label="Your skills in the hiring market">
          <thead>
            <tr>
              <Th>Skill</Th>
              <Th>Of job posts</Th>
              <Th>People per post</Th>
              <Th>Median stated pay</Th>
            </tr>
          </thead>
          <tbody>
            {shown.map((s, i) => (
              <tr key={s.key}>
                <Td>{name(s, i)}</Td>
                <Td>{demand(s)}</Td>
                <Td>{s.perJob === null ? '–' : s.perJob.toFixed(1)}</Td>
                <Td>
                  {s.payMedian === null
                    ? '–'
                    : `$${Math.round(s.payMedian / 1000)}k`}
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Stack>
    </Card>
  );
}
