import { style } from '@vanilla-extract/css';

/**
 * At least a screen tall, so the footer starts below it: the consent that
 * replaces the loading card is far taller (every MCP tool group), and it
 * pushed the footer down the screen (layout shift 0.15 to 0.17 on desktop).
 */
export const page = style({ minHeight: '100dvh' });
