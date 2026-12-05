/** Link-preview cards' size, as resume cards (@repo/resume-host). */
export const TRENDS_CARD = { width: 1200, height: 630 } as const;

const MONTHS =
  'January February March April May June July August September October November December'.split(
    ' '
  );
export const monthName = (m: string) =>
  `${MONTHS[Number(m.slice(5, 7)) - 1] ?? ''} ${m.slice(0, 4)}`;

/** Text from posts (a skill's usual spelling) is escaped. */
export const escape = (value: string) =>
  value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

/** Series as SVG polylines on one scale, oldest first. */
const lines = (series: ReadonlyArray<ReadonlyArray<number>>) => {
  const w = 1072;
  const h = 150;
  const max = Math.max(1e-9, ...series.flat());
  return series.map((values) =>
    values
      .map((v, i) => {
        const x = values.length > 1 ? (i / (values.length - 1)) * w : 0;
        return `${x.toFixed(1)},${(h - (v / max) * h).toFixed(1)}`;
      })
      .join(' ')
  );
};

export interface CardStat {
  value: string;
  label: string;
  note?: string;
}
export interface CardSeries {
  label: string;
  color: string;
  values: ReadonlyArray<number>;
}

/**
 * A trends card: a title, up to three numbers, a chart and its span (or,
 * with no series, a line of text), a link.
 */
export function cardHtml(card: {
  title: string;
  stats: ReadonlyArray<CardStat>;
  series: ReadonlyArray<CardSeries>;
  span: string;
  url: string;
  /** Shown in place of the chart when there are no series. */
  line?: string;
}): string {
  const paths = lines(card.series.map((s) => s.values));
  const stat = ({ value, label, note }: CardStat) =>
    `<div class="stat"><b>${escape(value)}</b><span>${escape(label)}</span>${
      note ? `<i>${escape(note)}</i>` : ''
    }</div>`;
  const chart =
    card.series.length === 0
      ? `<p class="line">${escape(card.line ?? '')}</p>`
      : `<svg width="1072" height="150" viewBox="0 0 1072 150" aria-hidden="true">${card.series
          .map(
            (s, i) =>
              `<polyline points="${paths[i] ?? ''}" fill="none" stroke="${
                s.color
              }" stroke-width="5" stroke-linejoin="round"/>`
          )
          .join('')}</svg>
<div class="key">${card.series
          .map(
            (s) =>
              `<span><b style="background:${s.color}"></b>${escape(
                s.label
              )}</span>`
          )
          .join('')}<span>${escape(card.span)}</span></div>`;
  return `<!doctype html><html><head><meta charset="utf-8">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Open+Sans:wght@400;600&family=Ubuntu:wght@700&display=block">
<style>
*{box-sizing:border-box;margin:0}
body{width:${TRENDS_CARD.width}px;height:${
    TRENDS_CARD.height
  }px;font-family:'Open Sans',sans-serif;color:#1a1a1a;background:#fff;display:flex;flex-direction:column}
.band{background:#fff18f;padding:24px 64px;font:700 28px Ubuntu,sans-serif}
h1{font:700 52px/1.1 Ubuntu,sans-serif;padding:34px 64px 0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.stats{display:flex;gap:56px;padding:26px 64px 0}
.stat b{display:block;font:700 64px/1 Ubuntu,sans-serif}
.stat span{display:block;font-size:22px;font-weight:600;color:#333;margin-top:6px}
.stat i{display:block;font-style:normal;font-size:20px;color:#555;margin-top:2px}
svg{margin:24px 64px 0;overflow:visible}
.key{display:flex;gap:24px;padding:10px 64px 0;font-size:18px;color:#555}
.key b{display:inline-block;width:22px;height:4px;vertical-align:middle;margin-right:8px}
.line{padding:40px 64px 0;font-size:30px;line-height:1.35;color:#333}
.url{margin-top:auto;padding:0 64px 30px;font-size:24px;font-weight:600;color:#ce2424}
</style></head><body>
<div class="band">JSON Resume</div>
<h1>${escape(card.title)}</h1>
<div class="stats">${card.stats.map(stat).join('')}</div>
${chart}
<div class="url">${escape(card.url)}</div>
</body></html>`;
}
