import {
  currentResumeAtom,
  editorResumeAtom,
  jobDecisionsAtom,
  jobDecisionsNowAtom,
  mySkillsMarketAtom,
} from '@repo/api-client';
import { describe, expect, it } from 'vitest';
import { pageData } from './Prefetch';

describe('pageData', () => {
  it('starts what each page reads', () => {
    // The atom the editor reads: the same request through another atom
    // was fetched twice, the editor's copy only after the session.
    expect(pageData('/dashboard/editor', '')).toContain(editorResumeAtom);
    expect(pageData('/dashboard/editor', '')).not.toContain(currentResumeAtom);
    expect(pageData('/dashboard/resume', '')).toContain(currentResumeAtom);
    // JobsPage reads the decisions (an older list of matches was fetched).
    expect(pageData('/dashboard/jobs', '')).toEqual([
      jobDecisionsNowAtom,
      jobDecisionsAtom,
      mySkillsMarketAtom,
    ]);
    expect(pageData('/dashboard/unknown', '')).toEqual([]);
  });
});
