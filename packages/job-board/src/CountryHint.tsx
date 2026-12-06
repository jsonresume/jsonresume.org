import { useAtom } from '@effect/atom-react';
import { Button } from '@jsonresume/ui';
import { track } from '@repo/posthog/browser';
import { jobOpenToAtom } from './atoms';
import { countryOptions } from './countries';
import * as s from './board.css';

/**
 * "Only jobs open to people in France": the board's country filter, offered
 * for the visitor's own country (Cloudflare's reading of their address,
 * never stored). Most remote posts are fenced to a country or region, and
 * the filter sits at the end of the bar. Gone once a country is picked.
 */
export function CountryHint({ country }: { country: string | undefined }) {
  const [openTo, setOpenTo] = useAtom(jobOpenToAtom);
  const option = countryOptions.find((o) => o.value === country);
  if (openTo || !option) return null;
  return (
    <p className={s.hint}>
      <Button
        type="button"
        variant="link"
        onClick={() => {
          setOpenTo(option.value);
          track('jobs_board_action', {
            action: 'country-hint',
            country: option.value,
          });
        }}
      >
        Only jobs open to people in {option.label}
      </Button>
    </p>
  );
}
