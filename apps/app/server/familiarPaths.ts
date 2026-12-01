/**
 * The names other sites give their pages, typed or followed from old links
 * here: /login (about 110 visits a month from 94 addresses), /account and
 * /settings (about 105 each), /register, /profile, /editor. Each goes to
 * ours. A 302, so a page of that name later is not hidden by a cached
 * redirect. Runs only after every page and file missed.
 */
const FAMILIAR: Readonly<Record<string, string>> = {
  '/login': '/signin',
  '/log-in': '/signin',
  '/sign-in': '/signin',
  '/register': '/signup',
  '/sign-up': '/signup',
  '/account': '/dashboard/settings',
  '/settings': '/dashboard/settings',
  '/profile': '/dashboard',
  '/editor': '/dashboard/editor',
};

export const familiarPath = (request: Request) => {
  if (request.method !== 'GET' && request.method !== 'HEAD') return;
  const url = new URL(request.url);
  const ours = FAMILIAR[url.pathname.replace(/\/$/, '').toLowerCase()];
  if (ours === undefined) return;
  return new Response(null, {
    status: 302,
    headers: { location: `${ours}${url.search}` },
  });
};
