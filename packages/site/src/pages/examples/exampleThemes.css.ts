import { media, vars } from '@jsonresume/ui/tokens';
import { style } from '@vanilla-extract/css';

const { color, font, space, radius } = vars;

export const block = style({ display: 'grid', gap: space[4], minWidth: 0 });

export const heading = style({
  margin: 0,
  color: color.text.strong,
  fontSize: font.size.lg,
});

export const frameBox = style({
  height: '70svh',
  minHeight: '28rem',
  overflow: 'hidden',
  border: `1px solid ${color.border.subtle}`,
  borderRadius: radius.lg,
  // Themes are paper: white whatever the site's colour scheme.
  backgroundColor: '#ffffff',
  '@media': { [media.lg]: { height: '56rem' } },
});

export const frame = style({
  display: 'block',
  width: '100%',
  height: '100%',
  border: 0,
});

// Its button names the theme: "Awesome Professional" is long, and a
// button that can't shrink pushed a phone's page 5px wide (2026-12-13).
export const actions = style({
  minWidth: 0,
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  gap: space[3],
});

export const note = style({
  color: color.text.muted,
  fontSize: font.size.sm,
});
