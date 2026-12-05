import {
  currentResumeAtom,
  jobDecisionsAtom,
  jobDecisionsNowAtom,
  mySkillsMarketAtom,
} from '@repo/api-client';
import { describe, expect, it } from 'vitest';
import { pageData } from './Prefetch';

describe('pageData', () => {
  it('starts what each page reads', () => {
    expect(pageData('/dashboard/editor', '')).toContain(currentResumeAtom);
    // JobsPage reads the decisions (an older list of matches was fetched).
    expect(pageData('/dashboard/jobs', '')).toEqual([
      jobDecisionsNowAtom,
      jobDecisionsAtom,
      mySkillsMarketAtom,
    ]);
    expect(pageData('/dashboard/unknown', '')).toEqual([]);
  });
});
