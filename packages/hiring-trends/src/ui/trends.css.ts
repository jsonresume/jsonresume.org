import { media, vars } from '@jsonresume/ui/tokens';
import { style } from '@vanilla-extract/css';

const { color, font, space } = vars;

export const page = style({ display: 'grid', gap: space[10], minWidth: 0 });

export const crumbs = style({ marginBlockEnd: space[4] });

export const header = style({
  display: 'grid',
  gap: space[3],
  maxWidth: '46rem',
});

export const lede = style({
  margin: 0,
  color: color.text.muted,
  fontSize: font.size.md,
});

export const actions = style({
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  gap: space[3],
});

export const actionNote = style({
  color: color.text.muted,
  fontSize: font.size.sm,
});

export const summary = style({
  margin: 0,
  color: color.text.strong,
  fontSize: font.size.md,
  lineHeight: 1.6,
});

export const stats = style({
  display: 'grid',
  gap: space[4],
  gridTemplateColumns: 'repeat(auto-fit, minmax(9.5rem, 1fr))',
});

export const section = style({ display: 'grid', gap: space[4], minWidth: 0 });

/** Two lists side by side from md up. */
export const pair = style({
  display: 'grid',
  gap: space[8],
  '@media': {
    [media.md]: { gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' },
  },
});

export const note = style({
  margin: 0,
  color: color.text.muted,
  fontSize: font.size.sm,
  maxWidth: '46rem',
});

export const method = style({
  display: 'grid',
  gap: space[3],
  maxWidth: '46rem',
  color: color.text.muted,
  fontSize: font.size.sm,
});

export const chips = style({
  display: 'flex',
  flexWrap: 'wrap',
  gap: space[2],
  margin: 0,
  padding: 0,
  listStyle: 'none',
});
