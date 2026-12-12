import { JsonResumeApi, type AnalyticsRange } from '@repo/api';
import { FetchHttpClient } from 'effect/http';
import { Atom, AtomHttpApi } from 'effect/reactivity';

/**
 * The jsonresume.org API from the browser, same origin (cookies included).
 * Queries are atoms; mutations are atom functions that refresh the queries
 * sharing their reactivity keys.
 */
export class ApiClient extends AtomHttpApi.Service<ApiClient>()(
  '@repo/api-client/ApiClient',
  {
    api: JsonResumeApi,
    httpClient: FetchHttpClient.layer,
    baseUrl:
      typeof location === 'undefined' ? 'http://localhost' : location.origin,
  }
) {}

/** Keys mutations invalidate, so the queries reading that data refetch. */
export const keys = {
  session: ['session'],
  account: ['account'],
  analytics: ['analytics'],
  jobs: ['jobs'],
  apiKeys: ['apiKeys'],
  connections: ['connections'],
  oauthApps: ['oauthApps'],
  explore: ['explore'],
  career: ['career'],
  versions: ['versions'],
  emails: ['emails'],
} as const;

export const sessionAtom = ApiClient.query('auth', 'session', {
  reactivityKeys: keys.session,
});
export const accountAtom = ApiClient.query('account', 'get', {
  reactivityKeys: keys.account,
});
/** The resume /@username shows now (the editor's starting point). */
export const currentResumeAtom = ApiClient.query('editor', 'resume', {
  reactivityKeys: keys.account,
});
/**
 * The editor's copy of the same: read once as the draft's start, so it is
 * not fetched again when a save changes the account. Here, not in the
 * editor, so the dashboard can start it alongside the session check.
 */
export const editorResumeAtom = ApiClient.query('editor', 'resume', {});
export const overviewAtom = Atom.family((range: AnalyticsRange) =>
  ApiClient.query('analytics', 'overview', {
    query: { range },
    reactivityKeys: keys.analytics,
  })
);
export const usernameCheckAtom = Atom.family((name: string) =>
  ApiClient.query('auth', 'checkUsername', { query: { name } })
);
/** Jobs ranked against the resume; a new resume (account key) reranks them. */
export const jobMatchesAtom = ApiClient.query('myJobs', 'matches', {
  reactivityKeys: [...keys.jobs, ...keys.account],
});
/**
 * Decisions on the open jobs (apply, stretch, skip, ruled out) and what the
 * person wants; saving preferences or a new resume decides again.
 */
export const jobDecisionsAtom = ApiClient.query('jobDecisions', 'decisions', {
  query: {},
  reactivityKeys: [...keys.jobs, ...keys.account],
});
/** The career graph Pathways → Tree draws, and where people go next. */
export const careerGraphAtom = ApiClient.query('career', 'graph', {
  reactivityKeys: [...keys.career, ...keys.jobs, ...keys.account],
});
/** The graph as it was in a month ("2026-10"). */
export const careerSnapshotAtom = Atom.family((month: string) =>
  ApiClient.query('career', 'snapshot', { params: { month } })
);
export const careerMovesAtom = ApiClient.query('career', 'moves', {
  reactivityKeys: [...keys.career, ...keys.account],
});
export const plansAtom = ApiClient.query('career', 'plans', {
  reactivityKeys: keys.career,
});
export const createPlanAtom = ApiClient.mutation('career', 'createPlan');
export const setPlanStepAtom = ApiClient.mutation('career', 'setStep');
export const deletePlanAtom = ApiClient.mutation('career', 'deletePlan');
export const pendingGithubAtom = ApiClient.query('auth', 'pendingGithub', {});

export const signUpAtom = ApiClient.mutation('auth', 'signUp');
export const signInAtom = ApiClient.mutation('auth', 'signIn');
export const signOutAtom = ApiClient.mutation('auth', 'signOut');
export const completeGithubAtom = ApiClient.mutation('auth', 'completeGithub');
export const resendVerificationAtom = ApiClient.mutation(
  'auth',
  'resendVerification'
);
export const saveResumeAtom = ApiClient.mutation('account', 'saveResume');
export const setSourceAtom = ApiClient.mutation('account', 'setSource');
/**
 * The resume's history, a page at a time (0: the newest), refetched after
 * any save; restoring refreshes the account and the history.
 */
export const resumeVersionsAtom = Atom.family((before: number) =>
  ApiClient.query('resumeVersions', 'list', {
    query: before > 0 ? { before } : {},
    reactivityKeys: [...keys.versions, ...keys.account],
  })
);
export const restoreVersionAtom = ApiClient.mutation(
  'resumeVersions',
  'restore'
);
export const forgotPasswordAtom = ApiClient.mutation('auth', 'forgotPassword');
export const resetPasswordAtom = ApiClient.mutation('auth', 'resetPassword');
export const renameAtom = ApiClient.mutation('account', 'rename');
export const deleteAccountAtom = ApiClient.mutation('account', 'delete');
/** Marks a job; the page shows it at once rather than reranking. */
export const markJobAtom = ApiClient.mutation('myJobs', 'mark');
/** The user's API keys; creating or revoking one refreshes the list. */
export const apiKeysAtom = ApiClient.query('keys', 'list', {
  reactivityKeys: keys.apiKeys,
});
export const createApiKeyAtom = ApiClient.mutation('keys', 'create');
export const revokeApiKeyAtom = ApiClient.mutation('keys', 'revoke');
/** Who is asking on the OAuth consent page, if the redirect is theirs. */
export const oauthClientAtom = Atom.family((key: string) => {
  const [client_id = '', redirect_uri = '', scope = ''] = key.split('\n');
  return ApiClient.query('oauth', 'client', {
    query: { client_id, redirect_uri, ...(scope && { scope }) },
  });
});
export const oauthDecideAtom = ApiClient.mutation('oauthConsent', 'decide');
/** Apps connected with OAuth (claude.ai, ChatGPT, …). */
export const connectionsAtom = ApiClient.query('oauthConsent', 'connections', {
  reactivityKeys: keys.connections,
});
export const disconnectAtom = ApiClient.mutation('oauthConsent', 'disconnect');
/** The user's own OAuth apps (Sign in with JSON Resume). */
export const oauthAppsAtom = ApiClient.query('oauthApps', 'list', {
  reactivityKeys: keys.oauthApps,
});
export const createOAuthAppAtom = ApiClient.mutation('oauthApps', 'create');
export const newOAuthSecretAtom = ApiClient.mutation('oauthApps', 'newSecret');
export const deleteOAuthAppAtom = ApiClient.mutation('oauthApps', 'delete');

export const exploreListingAtom = ApiClient.query('myListing', 'get', {
  reactivityKeys: keys.explore,
});
export const setExploreListingAtom = ApiClient.mutation('myListing', 'set');
/** Reads a resume from a file or text, without saving (the start page). */
export const importResumeAtom = ApiClient.mutation('import', 'resume');
/** Prints an unsaved resume in a theme to PDF (the start page, before an account). */
export const importPdfAtom = ApiClient.mutation('import', 'pdf');

/** Whether the page is private, and what stays off it: email, phone, street address. */
export const privacyAtom = ApiClient.query('account', 'privacy', {
  reactivityKeys: keys.account,
});
export const setPrivacyAtom = ApiClient.mutation('account', 'setPrivacy');
/** Sets the page's theme from the gallery (a new version). */
export const setThemeAtom = ApiClient.mutation('account', 'setTheme');

/** Turn off the weekly jobs email from its link (no session needed). */
export const stopJobDigestAtom = ApiClient.mutation('jobDigest', 'stop');

/** List an OAuth app of yours in the public directory (/apps). */
export const setAppListingAtom = ApiClient.mutation('oauthApps', 'setListing');
/** The public apps directory. */
export const appsDirectoryAtom = ApiClient.query('appsDirectory', 'list', {});

/** An OAuth app's webhook (its URL and signing secret), by app id. */
export const appWebhookAtom = Atom.family((id: string) =>
  ApiClient.query('oauthApps', 'webhook', {
    params: { id },
    reactivityKeys: keys.oauthApps,
  })
);
export const setAppWebhookAtom = ApiClient.mutation('oauthApps', 'setWebhook');
/** Variants of your resume (copies for a job): list and make. */
export const variantsAtom = ApiClient.query('variants', 'list', {
  reactivityKeys: keys.account,
});
export const createVariantAtom = ApiClient.mutation('variants', 'create');
export const deleteVariantAtom = ApiClient.mutation('variants', 'delete');

/** Changes apps and assistants suggested, waiting for you. */
export const proposalsAtom = ApiClient.query('proposals', 'list', {
  reactivityKeys: keys.account,
});
export const acceptProposalAtom = ApiClient.mutation('proposals', 'accept');
export const rejectProposalAtom = ApiClient.mutation('proposals', 'reject');
