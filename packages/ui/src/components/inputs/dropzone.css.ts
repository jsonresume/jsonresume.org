import { style } from '@vanilla-extract/css';
import { transition } from '../../styles/shared.css';
import { vars } from '../../tokens/contract.css';
import { media } from '../../tokens/theme';

const { color, font, space, radius } = vars;

/*
 * FileDropzone. On a touch screen nothing can be dragged in, so the drop
 * prompt and its icon give way and the box shrinks to its hint and button.
 */

export const dropzone = style({
  display: 'grid',
  justifyItems: 'center',
  gap: space[2],
  padding: `${space[8]} ${space[6]}`,
  border: `2px dashed ${color.border.default}`,
  borderRadius: radius.sm,
  backgroundColor: color.surface.subtle,
  textAlign: 'center',
  transition: `border-color ${transition}, background-color ${transition}`,
  selectors: {
    '&[data-dragging="true"]': {
      borderColor: color.action.ink,
      backgroundColor: color.surface.brandSubtle,
    },
    '&[data-invalid="true"]': { borderColor: color.status.danger },
  },
  '@media': {
    [media.coarse]: {
      gap: space[3],
      padding: space[4],
      borderStyle: 'solid',
      borderWidth: '1px',
    },
  },
});

export const dropzoneIcon = style({
  width: '2rem',
  height: '2rem',
  color: color.text.muted,
  '@media': { [media.coarse]: { display: 'none' } },
});

export const dropzoneTitle = style({
  margin: 0,
  color: color.text.strong,
  fontWeight: font.weight.semibold,
  '@media': { [media.coarse]: { display: 'none' } },
});

export const dropzoneHint = style({
  margin: 0,
  color: color.text.muted,
  fontSize: font.size.xs,
});
