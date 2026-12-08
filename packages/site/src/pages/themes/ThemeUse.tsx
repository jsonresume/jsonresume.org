import { Button, CodeBlock } from '@jsonresume/ui';
import { useSignedInHint } from '@repo/api-client/hints';
import type { ThemeSummary } from '@repo/domain';
import { paths } from '../../links';
import * as s from './themeUse.css';
import { UseTheme } from './UseTheme';
import { themeUseClicks } from './useTracking';

/** Signed in: set it in one click, or in the editor. */
function OnYourAccount({ theme }: { theme: ThemeSummary }) {
  return (
    <>
      <UseTheme theme={theme} />
      <p className={s.text}>
        In the editor, pick <strong>{theme.name}</strong> from the Theme menu
        and save. Your page at jsonresume.org/@you changes straight away.
      </p>
      <Button asChild variant="secondary" size="sm" className={s.action}>
        <a href={paths.dashboardEditor} data-action="editor">
          Open the editor
        </a>
      </Button>
      <p className={s.text}>
        No resume here yet?{' '}
        <a
          href={`${paths.start}?theme=${encodeURIComponent(theme.slug)}`}
          data-action="start"
        >
          Start one in {theme.name}
        </a>
        .
      </p>
    </>
  );
}

/**
 * Signed out: start a resume in it, which needs no account. "Open the
 * editor" was the way most took, and led signed-out visitors to a sign-in
 * page: all 15 who clicked it in two weeks met one, and 10 never reached
 * the editor (2026-12-08).
 */
function NewHere({ theme }: { theme: ThemeSummary }) {
  const back = `${paths.signIn}?next=${encodeURIComponent(
    `/themes/${theme.slug}`
  )}`;
  return (
    <>
      <p className={s.text}>
        Upload the resume you have or answer a few questions, and see it in{' '}
        {theme.name}. No account needed to start.
      </p>
      <Button asChild variant="primary" size="sm" className={s.action}>
        <a
          href={`${paths.start}?theme=${encodeURIComponent(theme.slug)}`}
          data-action="start"
        >
          Start your resume in {theme.name}
        </a>
      </Button>
      <p className={s.text}>
        Have an account?{' '}
        <a href={back} data-action="signin">
          Sign in
        </a>{' '}
        to use {theme.name} in one click.
      </p>
    </>
  );
}

/** Every way to put a theme on your own resume, from the preview. */
export function ThemeUse({ theme }: { theme: ThemeSummary }) {
  const signedIn = useSignedInHint();
  const meta = `"meta": { "theme": "${theme.slug}" }`;
  return (
    <section
      className={s.use}
      aria-labelledby="theme-use"
      onClickCapture={themeUseClicks(theme.slug)}
    >
      <h2 id="theme-use" className={s.heading}>
        Use {theme.name}
      </h2>
      <div className={s.way}>
        <h3 className={s.title}>On jsonresume.org</h3>
        {signedIn ? <OnYourAccount theme={theme} /> : <NewHere theme={theme} />}
      </div>
      <div className={s.way}>
        <h3 className={s.title}>In your resume.json</h3>
        <p className={s.text}>
          Set the theme in <code>meta</code>, whether your resume lives here or
          in a GitHub gist:
        </p>
        <div data-action="copy-meta">
          <CodeBlock code={meta} label="resume.json" />
        </div>
      </div>
      <div className={s.way}>
        <h3 className={s.title}>Try it on your resume first</h3>
        <p className={s.text}>
          Add <code>?theme={theme.slug}</code> to your link, like
          jsonresume.org/@you?theme={theme.slug}. Nothing is saved.
        </p>
      </div>
      <div className={s.way}>
        <h3 className={s.title}>Ask your AI assistant</h3>
        <p className={s.text}>
          With jsonresume.org connected, say “Switch my resume theme to{' '}
          {theme.name}.”
        </p>
        <Button asChild variant="ghost" size="sm" className={s.action}>
          <a href={paths.mcp} data-action="mcp">
            Connect an assistant
          </a>
        </Button>
      </div>
    </section>
  );
}
