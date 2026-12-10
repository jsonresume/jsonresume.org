import { media, vars } from '@jsonresume/ui/tokens';
import { keyframes, style } from '@vanilla-extract/css';

const { color, font, space, radius, shadow, motion, zIndex } = vars;

const rise = keyframes({
  from: { opacity: 0, transform: 'translateY(12px)' },
  to: { opacity: 1, transform: 'none' },
});

/** Small, in the corner, above toasts' layer but never covering the page. */
export const card = style({
  position: 'fixed',
  insetBlockEnd: space[4],
  insetInlineEnd: space[4],
  // Phones: across the bottom; wider screens: a card in the corner.
  insetInlineStart: space[4],
  zIndex: zIndex.toast,
  display: 'grid',
  // Phones: tight, so it covers little of the page (both phone visitors on
  // 12-10 closed it within 3s); wider screens have room.
  gap: space[2],
  padding: `${space[2]} ${space[3]} ${space[3]}`,
  border: `1px solid ${color.border.subtle}`,
  borderRadius: radius.lg,
  backgroundColor: color.surface.raised,
  color: color.text.default,
  boxShadow: shadow.lg,
  fontSize: font.size.sm,
  animation: `${rise} ${motion.duration.base} ${motion.easing.out}`,
  '@media': {
    '(prefers-reduced-motion: reduce)': { animation: 'none' },
    [media.sm]: {
      insetInlineStart: 'auto',
      width: '22rem',
      gap: space[3],
      padding: `${space[3]} ${space[4]} ${space[4]}`,
    },
  },
});

export const head = style({
  display: 'flex',
  alignItems: 'flex-start',
  justifyContent: 'space-between',
  gap: space[2],
});

export const question = style({
  margin: 0,
  paddingBlockStart: space[1],
  fontWeight: font.weight.semibold,
  color: color.text.strong,
});

export const faces = style({
  display: 'flex',
  justifyContent: 'space-around',
});

export const face = style({
  display: 'grid',
  justifyItems: 'center',
  gap: space[1],
  minWidth: '4.5rem',
  minHeight: '2.75rem',
  padding: space[1],
  border: 'none',
  borderRadius: radius.md,
  background: 'none',
  color: color.text.muted,
  fontSize: font.size.xs,
  cursor: 'pointer',
  transition: `background-color ${motion.duration.fast}, transform ${motion.duration.fast}`,
  selectors: {
    '&:hover': {
      backgroundColor: color.surface.muted,
      transform: 'translateY(-2px)',
    },
    '&:focus-visible': {
      outline: `2px solid ${color.focus}`,
      outlineOffset: '2px',
    },
    '&:disabled': { cursor: 'progress', opacity: 0.6 },
  },
  '@media': {
    '(prefers-reduced-motion: reduce)': {
      selectors: { '&:hover': { transform: 'none' } },
    },
    [media.sm]: { padding: space[2] },
  },
});

export const emoji = style({
  fontSize: '1.5rem',
  lineHeight: 1,
  '@media': { [media.sm]: { fontSize: '1.9rem' } },
});

/** The face's word: phones show the faces alone (screen readers still read it). */
export const label = style({
  position: 'absolute',
  width: '1px',
  height: '1px',
  overflow: 'hidden',
  clipPath: 'inset(50%)',
  whiteSpace: 'nowrap',
  '@media': {
    [media.sm]: {
      position: 'static',
      width: 'auto',
      height: 'auto',
      overflow: 'visible',
      clipPath: 'none',
    },
  },
});

export const actions = style({
  display: 'flex',
  flexWrap: 'wrap',
  gap: space[2],
});

export const more = style({ display: 'grid', gap: space[2] });
