import { BarList } from '@jsonresume/ui';
import type { CountryTrend } from '@repo/api';
import { remoteLabels } from './format';
import * as s from './trends.css';

/** Who is hiring in the country itself, and how: left out when no one is. */
export function CountryWork({
  trend,
  span,
}: {
  trend: CountryTrend;
  span: string;
}) {
  if (trend.local === 0) return null;
  return (
    <div className={s.pair}>
      <BarList
        title={`Hiring in ${trend.name}, ${span}`}
        items={trend.companies.map((c) => ({ label: c.name, value: c.posts }))}
        valueLabel="Posts"
        itemLabel="Company"
        limit={15}
        emptyLabel="No posts name the company."
      />
      <BarList
        title={`Where the work is, posts based in ${trend.name}`}
        items={(['onsite', 'hybrid', 'region', 'anywhere'] as const).map(
          (k) => ({ label: remoteLabels[k], value: trend.localMix[k] })
        )}
        valueLabel="Posts"
        itemLabel="Where"
      />
    </div>
  );
}
