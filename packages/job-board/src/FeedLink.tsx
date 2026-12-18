import { useAtomValue } from '@effect/atom-react';
import { Text } from '@jsonresume/ui';
import {
  jobIndustryAtom,
  jobOpenToAtom,
  jobPayAtom,
  jobQueryAtom,
  jobSeniorityAtom,
  jobWhereAtom,
} from './atoms';
import { feedClicked } from './boardTracking';

/** Kept here, not imported from ./feed, so the page doesn't load the feed's builder. */
const FEED_PATH = '/jobs/feed.xml';

/**
 * A link to the board's Atom feed with the filters on screen, so a feed
 * reader (or Slack, or an agent) can follow new posts for this search.
 */
export function FeedLink() {
  const params: ReadonlyArray<[string, string | null]> = [
    ['q', useAtomValue(jobQueryAtom).trim() || null],
    ['where', useAtomValue(jobWhereAtom)],
    ['level', useAtomValue(jobSeniorityAtom)],
    ['pay', useAtomValue(jobPayAtom)],
    ['in', useAtomValue(jobOpenToAtom)],
    ['industry', useAtomValue(jobIndustryAtom)],
  ];
  const search = new URLSearchParams();
  for (const [key, value] of params) if (value) search.set(key, value);
  const query = search.toString();
  return (
    <Text tone="muted" size="sm">
      <a
        href={query ? `${FEED_PATH}?${query}` : FEED_PATH}
        type="application/atom+xml"
        onClick={() => feedClicked(query !== '')}
      >
        {query ? 'Follow this search' : 'Follow new posts'} in a feed reader
      </a>{' '}
      (Atom), as each month’s thread fills.
    </Text>
  );
}
