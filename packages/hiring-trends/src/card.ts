import type { HiringTrends } from '@repo/api';

/** The link-preview card's size, as resume cards (@repo/resume-host). */
export const TRENDS_CARD = { width: 1200, height: 630 } as const;

const MONTHS =
  'January February March April May June July August September October November December'.split(
    ' '
  );
const monthName = (m: string) =>
  `${MONTHS[Number(m.slice(5, 7)) - 1] ?? ''} ${m.slice(0, 4)}`;

/** Two series as SVG polylines on one scale, oldest first. */
const lines = (series: ReadonlyArray<ReadonlyArray<number>>) => {
  const w = 1072;
  const h = 150;
  const max = Math.max(1, ...series.flat());
  return series.map((values) =>
    values
      .map((v, i) => {
        const x = values.length > 1 ? (i / (values.length - 1)) * w : 0;
        return `${x.toFixed(1)},${(h - (v / max) * h).toFixed(1)}`;
      })
      .join(' ')
  );
};

/**
 * /jobs/trends's link-preview card (1200×630) as HTML: the last complete
 * month's job posts against a year before, people seeking work, the
 * remote share, and job posts against seekers month by month. Numbers
 * only, so there is nothing to escape.
 */
export function trendsCardHtml(trends: HiringTrends): string | undefined {
  const complete = trends.months.filter((m) => m.complete);
  const latest = complete[complete.length - 1];
  if (!latest) return undefined;
  const yearAgo = complete.find(
    (m) =>
      m.month ===
      `${Number(latest.month.slice(0, 4)) - 1}${latest.month.slice(4)}`
  );
  const change =
    yearAgo && yearAgo.posts > 0
      ? Math.round((latest.posts / yearAgo.posts - 1) * 100)
      : undefined;
  const { onsite, hybrid, region, anywhere } = latest.remote;
  const stated = onsite + hybrid + region + anywhere;
  const remote =
    stated > 0 ? Math.round(((region + anywhere) / stated) * 100) : undefined;
  const withSeekers = complete.every((m) => m.seekers !== null);
  const [jobs, seekers] = lines([
    complete.map((m) => m.posts),
    ...(withSeekers ? [complete.map((m) => m.seekers ?? 0)] : []),
  ]);
  const stat = (value: string, label: string, note = '') =>
    `<div class="stat"><b>${value}</b><span>${label}</span>${
      note ? `<i>${note}</i>` : ''
    }</div>`;
  return `<!doctype html><html><head><meta charset="utf-8">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Open+Sans:wght@400;600&family=Ubuntu:wght@700&display=block">
<style>
*{box-sizing:border-box;margin:0}
body{width:${TRENDS_CARD.width}px;height:${
    TRENDS_CARD.height
  }px;font-family:'Open Sans',sans-serif;color:#1a1a1a;background:#fff;display:flex;flex-direction:column}
.band{background:#fff18f;padding:24px 64px;font:700 28px Ubuntu,sans-serif}
h1{font:700 52px/1.1 Ubuntu,sans-serif;padding:34px 64px 0}
.stats{display:flex;gap:56px;padding:26px 64px 0}
.stat b{display:block;font:700 64px/1 Ubuntu,sans-serif}
.stat span{display:block;font-size:22px;font-weight:600;color:#333;margin-top:6px}
.stat i{display:block;font-style:normal;font-size:20px;color:#555;margin-top:2px}
svg{margin:24px 64px 0;overflow:visible}
.key{display:flex;gap:24px;padding:10px 64px 0;font-size:18px;color:#555}
.key b{display:inline-block;width:22px;height:4px;vertical-align:middle;margin-right:8px}
.url{margin-top:auto;padding:0 64px 30px;font-size:24px;font-weight:600;color:#ce2424}
</style></head><body>
<div class="band">JSON Resume</div>
<h1>Hiring on Hacker News, ${monthName(latest.month)}</h1>
<div class="stats">
${stat(
  String(latest.posts),
  'job posts',
  change === undefined
    ? ''
    : `${change > 0 ? '+' : change < 0 ? '−' : ''}${Math.abs(
        change
      )}% on a year before`
)}
${
  latest.seekers === null
    ? ''
    : stat(
        String(latest.seekers),
        'people seeking work',
        `${(latest.seekers / Math.max(latest.posts, 1)).toFixed(
          1
        )} per job post`
      )
}
${
  remote === undefined
    ? ''
    : stat(
        `${remote}%`,
        'remote',
        `${Math.round((anywhere / stated) * 100)}% from anywhere`
      )
}
</div>
<svg width="1072" height="150" viewBox="0 0 1072 150" aria-hidden="true">
<polyline points="${jobs}" fill="none" stroke="#1f6feb" stroke-width="5" stroke-linejoin="round"/>
${
  seekers
    ? `<polyline points="${seekers}" fill="none" stroke="#e8590c" stroke-width="5" stroke-linejoin="round"/>`
    : ''
}
</svg>
<div class="key"><span><b style="background:#1f6feb"></b>Job posts</span>${
    seekers
      ? '<span><b style="background:#e8590c"></b>People seeking work</span>'
      : ''
  }<span>${monthName(complete[0]?.month ?? '')} to ${monthName(
    latest.month
  )}</span></div>
<div class="url">jsonresume.org/jobs/trends</div>
</body></html>`;
}
