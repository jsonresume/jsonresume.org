import { Option } from 'effect';
import { describe, expect, it } from 'vitest';
import { readPost } from './index';

const read = (header: string) =>
  Option.getOrThrow(readPost(`${header}<p>We build tools.</p>`));

describe('role words (#1223)', () => {
  it('reads testers, setters, sysadmins and technical co-founders as roles', () => {
    for (const role of [
      'Penetration Tester',
      'Closer / Setter',
      'Appointment Setter',
      'Linux sysadmin',
      'Technical Co-Founder',
    ])
      expect(read(`Acme | ${role} | REMOTE`).title).toBe(role);
  });

  it('keeps preferences, terms and company names out of roles (review)', () => {
    expect(read('Acme | PhD preferred | Engineer | Berlin').title).toBe(
      'Engineer'
    );
    expect(
      read('Acme | Full-time / co-founder equity | Engineer | Remote').title
    ).toBe('Engineer');
    expect(read('Engineering Manager | Closer AI | Remote').company).toBe(
      'Closer AI'
    );
    expect(
      read('Acme | Engineer | Remote, US (co-founders welcome)').remote
    ).toBe('remote_region');
    expect(
      Option.isNone(readPost('I am a PhD student looking for remote work.'))
    ).toBe(true);
  });
});
