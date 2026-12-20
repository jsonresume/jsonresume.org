import { vars } from '@jsonresume/ui/tokens';
import { style } from '@vanilla-extract/css';

const { color, font, space, radius } = vars;

/** In the page's flow, not floating: part of the step it asks about. */
export const inline = style({
  display: 'grid',
  gap: space[2],
  padding: space[3],
  border: `1px solid ${color.border.subtle}`,
  borderRadius: radius.lg,
  fontSize: font.size.sm,
});
