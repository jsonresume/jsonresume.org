import { describe, expect, it } from 'vitest';
import { redirectOrigins } from './oauthLog';

describe('redirectOrigins', () => {
  it('keeps where each redirect goes, not its path or query', () => {
    expect(
      redirectOrigins([
        'http://192.168.1.5:3000/callback?x=1',
        'cursor://anysphere.cursor-mcp/oauth/callback',
        'com.example.app:/oauth',
        'not a uri',
      ])
    ).toBe(
      'http://192.168.1.5:3000 cursor://anysphere.cursor-mcp com.example.app: unparsable'
    );
  });
});
