import { afterEach, describe, expect, it } from 'vitest';
import { connect, disposeEndpoint, setup } from './test/endpoint';

afterEach(disposeEndpoint);

describe('hiring trends tools', () => {
  it('give the market, and say when a skill has too few posts', async () => {
    const { handler, key } = await setup();
    const { call } = await connect(handler, key);
    const trends = await call('get_hiring_trends', {});
    expect(trends).toMatchObject({
      isError: false,
      value: { url: 'https://jsonresume.org/jobs/trends', months: [] },
    });
    // Ada's resume lists no skills yet.
    expect(await call('get_my_skills_market', {})).toMatchObject({
      isError: true,
      value: { kind: 'no_skills' },
    });
    await call('update_resume_section', {
      section: 'skills',
      value: [{ name: 'Rust', keywords: ['Tokio'] }],
    });
    expect(await call('get_my_skills_market', {})).toMatchObject({
      isError: false,
      value: { skills: [{ key: 'rust' }, { key: 'tokio' }] },
    });
    const post = await call('get_my_seeking_post', {});
    expect(post).toMatchObject({ isError: false, value: { thread: null } });
    expect(JSON.stringify(post.value)).toContain('Technologies: Rust, Tokio');
    expect(await call('get_skill_trend', { skill: 'COBOL' })).toMatchObject({
      isError: true,
      value: { kind: 'not_tracked' },
    });
    // No posts have been read for industries yet.
    expect(
      await call('get_industry_trend', { industry: 'fintech' })
    ).toMatchObject({ isError: true, value: { kind: 'not_tracked' } });
    // No thread has been read yet.
    expect(await call('get_month_trend', { month: '2026-12' })).toMatchObject({
      isError: true,
      value: { kind: 'not_tracked' },
    });
    // No one has posted from anywhere yet.
    expect(await call('get_country_trend', { country: 'India' })).toMatchObject(
      { isError: true, value: { kind: 'not_tracked' } }
    );
  });
});
