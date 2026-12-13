// @vitest-environment jsdom
import { RegistryProvider } from '@effect/atom-react';
import { cleanup, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  fieldHint,
  hideableAt,
  PRIVACY_SETTINGS,
  SAVED_HERE,
} from './PrivacyHint';

const hidden = vi.hoisted(() => ({
  fields: [] as string[],
  source: 'stored' as 'stored' | 'gist',
}));
vi.mock('@repo/api-client', async (importOriginal) => {
  const { Atom, AsyncResult } = await import('effect/reactivity');
  const real = await importOriginal<Record<string, unknown>>();
  return {
    ...real,
    privacyAtom: Atom.make(() =>
      AsyncResult.success({ hidden: hidden.fields, pagePrivate: false })
    ),
    accountAtom: Atom.make(() =>
      AsyncResult.success({ source: hidden.source, github: 'ada' })
    ),
  };
});
afterEach(cleanup);

/** A fresh registry each time, so the privacy atom reads this test's value. */
const show = (node: ReactNode) =>
  render(
    <RegistryProvider>
      <p>{node}</p>
    </RegistryProvider>
  );

describe('PrivacyHint', () => {
  it('knows which fields Settings can hide', () => {
    expect(hideableAt(['basics', 'email'])).toBe('email');
    expect(hideableAt(['basics', 'phone'])).toBe('phone');
    expect(hideableAt(['basics', 'location', 'address'])).toBe('address');
    expect(hideableAt(['basics', 'location', 'postalCode'])).toBe('address');
    expect(hideableAt(['basics', 'location', 'city'])).toBeUndefined();
    expect(hideableAt(['work', 0, 'name'])).toBeUndefined();
  });

  it('says a shown detail is public, with the way to hide it', () => {
    hidden.fields = [];
    show(fieldHint(['basics', 'phone'], 'Phone number.'));
    expect(
      screen.getByText(/Phone number\. Shown on your public page\./)
    ).toBeTruthy();
    expect(
      screen
        .getByRole('link', { name: 'Hide it in Privacy settings' })
        .getAttribute('href')
    ).toBe(PRIVACY_SETTINGS);
  });

  it('ends the schema description as a sentence before it', () => {
    hidden.fields = [];
    show(fieldHint(['basics', 'email'], 'E.g. ada@example.com'));
    expect(
      screen.getByText(/E\.g\. ada@example\.com\. Shown on your public page\./)
    ).toBeTruthy();
  });

  it('says a hidden detail is kept off the page', () => {
    hidden.fields = ['email'];
    show(fieldHint(['basics', 'email'], undefined));
    expect(
      screen.getByText(/Hidden from your public page and downloads/)
    ).toBeTruthy();
  });

  it('read from a public gist, says the gist shows it, and the way off GitHub', () => {
    hidden.source = 'gist';
    hidden.fields = [];
    show(fieldHint(['basics', 'phone'], undefined));
    expect(
      screen.getByText(/Shown on your public page and in your public gist\./)
    ).toBeTruthy();
    expect(
      screen
        .getByRole('link', { name: 'Hide it on your page' })
        .getAttribute('href')
    ).toBe(PRIVACY_SETTINGS);
    expect(
      screen
        .getByRole('link', { name: 'keep your resume on jsonresume.org' })
        .getAttribute('href')
    ).toBe(SAVED_HERE);
    cleanup();
    hidden.fields = ['phone'];
    show(fieldHint(['basics', 'phone'], undefined));
    expect(
      screen.getByText(/your public gist on GitHub still has it/)
    ).toBeTruthy();
    hidden.source = 'stored';
  });

  it('leaves other fields with their description alone', () => {
    show(fieldHint(['basics', 'label'], 'Your title.'));
    expect(screen.getByText('Your title.')).toBeTruthy();
    expect(screen.queryByRole('link')).toBeNull();
  });
});
