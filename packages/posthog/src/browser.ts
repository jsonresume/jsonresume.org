import type { PostHog, PostHogConfig } from 'posthog-js';
import { isNoise } from './noise';
import { watchShifts } from './shifts';

/**
 * PostHog in the browser, loaded after the page is idle so it never delays
 * the first paint. Cookieless: nothing is stored on the device, and PostHog
 * counts visitors with a hash that changes daily, as our own resume
 * analytics do. Everything goes through /ingest on our domain.
 */
export const browserOptions = (
  uiHost: string,
  country?: string
): Partial<PostHogConfig> => ({
  api_host: '/ingest',
  ui_host: uiHost,
  defaults: '2026-08-30',
  cookieless_mode: 'always',
  // The router uses the History API; page views follow it.
  capture_pageview: 'history_change',
  capture_pageleave: true,
  capture_exceptions: true,
  person_profiles: 'identified_only',
  respect_dnt: true,
  // Typing in the editor is resume text: never recorded.
  disable_session_recording: true,
  disable_surveys: true,
  // Core Web Vitals (LCP, CLS, FCP, INP) from real visits, so speed work can
  // be measured. Network timing stays off: it would record request URLs.
  capture_performance: { web_vitals: true, network_timing: false },
  // Exceptions nobody can act on are dropped. Cookieless mode drops the
  // address before PostHog could place it, so the country goes in our own
  // property and in PostHog's, for its world map.
  before_send: (event) => {
    if (!event || isNoise(event)) return null;
    if (!country) return event;
    return {
      ...event,
      properties: {
        ...event.properties,
        country,
        $geoip_country_code: country,
      },
    };
  },
});

/** The visitor's country from Cloudflare's trace, which fronts the site. */
export const countryOf = (trace: string) =>
  /^loc=([A-Z]{2})$/m.exec(trace)?.[1];

const country = () =>
  fetch('/cdn-cgi/trace')
    .then((r) => (r.ok ? r.text() : ''))
    .then(countryOf)
    .catch(() => undefined);

let client: Promise<PostHog> | undefined;

const later = (run: () => void) =>
  typeof window.requestIdleCallback === 'function'
    ? window.requestIdleCallback(run, { timeout: 4000 })
    : window.setTimeout(run, 1);

/** Starts PostHog once; without a project token it stays off. */
export function startPostHog(token: string | undefined, uiHost: string) {
  if (!token || client) return;
  // Names what moved when a page shifts noticeably (CLS gives only a score).
  watchShifts((report) => track('page_shifted', report));
  client = new Promise((resolve) =>
    later(() => {
      void Promise.all([import('posthog-js'), country()]).then(
        ([{ default: posthog }, where]) => {
          posthog.init(token, browserOptions(uiHost, where));
          resolve(posthog);
        }
      );
    })
  );
}

const withClient = (run: (posthog: PostHog) => void) => {
  void client?.then(run);
};

/** Ties this page load's events to an account: by id, with the username only. */
export const identify = (accountId: string, username: string) =>
  withClient((posthog) => posthog.identify(accountId, { username }));

/** On sign out: later events belong to nobody. */
export const forget = () => withClient((posthog) => posthog.reset());

/** Something a person did on the page, with plain values only (never their words). */
export const track = (
  event: string,
  properties: Readonly<Record<string, string | number | boolean | null>> = {}
) => withClient((posthog) => void posthog.capture(event, properties));

/**
 * The same, as the page closes or right before a click or redirect leaves
 * it: sent at once by beacon, which outlives the page, where a queued event
 * is often lost. Of 51 sessions that sent the sign-up form and reached the
 * dashboard in two weeks, 21 never sent sign_up_completed (2026-12-08).
 */
export const trackLeaving = (
  event: string,
  properties: Readonly<Record<string, string | number | boolean | null>> = {}
) =>
  withClient(
    (posthog) =>
      void posthog.capture(event, properties, {
        send_instantly: true,
        transport: 'sendBeacon',
      })
  );

/** An error React caught, so it never reached window.onerror. */
export const captureError = (error: unknown) =>
  withClient((posthog) => posthog.captureException(error));
