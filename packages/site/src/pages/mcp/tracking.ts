import { track, trackLeaving } from '@repo/posthog/browser';

/**
 * What /mcp visitors do: about 240 sessions a month and nothing counted
 * before 2026-12-10, while new accounts using MCP fell from 12 to 3 a week.
 * Which app's setup they open, what they copy (the server URL or an app's
 * config) and whether they go for an API key (sent by beacon: that link
 * leaves the page). Ids of our own guides and clients only.
 */
export const mcpPageEvent = (
  action: 'guide' | 'copied' | 'api_key',
  what: string
) =>
  (action === 'api_key' ? trackLeaving : track)('mcp_page', { action, what });
