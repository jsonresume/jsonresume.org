import { ResumeUnavailablePage } from '@repo/site/resume-unavailable';
import { createLazyRoute, getRouteApi } from '@tanstack/react-router';

const resume = getRouteApi('/_site/@{$handle}');

export const Route = createLazyRoute('/_site/@{$handle}')({
  component: function ResumeRoute() {
    const { problem, owner } = resume.useLoaderData();
    return <ResumeUnavailablePage problem={problem} owner={owner} />;
  },
});
