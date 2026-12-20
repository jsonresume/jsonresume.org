import { RegistryProvider, useAtom, useAtomValue } from '@effect/atom-react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearStartDraft, readStartDraft, writeStartDraft } from './draft';

const track = vi.hoisted(() => vi.fn());
vi.mock('@repo/posthog/browser', () => ({ track, trackLeaving: track }));
import { parseSkills, skillsText, tidy } from './guided';
import { Choose } from './Choose';
import { Guided } from './Guided';
import { Preview } from './Preview';
import { StartPage } from './StartPage';
import { pathOf, pointerLabel } from './pointer';
import { foundSummary, Review } from './Review';
import {
  startImportAtom,
  startResumeAtom,
  START_THEMES,
  startStepAtom,
  startThemeAtom,
  withTheme,
} from './state';

/** Guided while writing; a stand-in preview with its way back otherwise. */
function Steps() {
  const [step, setStep] = useAtom(startStepAtom);
  return step === 'guided' ? (
    <Guided />
  ) : (
    <button onClick={() => setStep('guided')}>Back to editing</button>
  );
}

function Resume() {
  return (
    <output data-testid="resume">
      {JSON.stringify(useAtomValue(startResumeAtom))}
    </output>
  );
}
const resumeShown = (): unknown =>
  JSON.parse(screen.getByTestId('resume').textContent ?? 'null');

describe('start helpers', () => {
  afterEach(clearStartDraft);

  it('reads pointers as paths and as words', () => {
    expect(pathOf('/work/0/startDate')).toEqual(['work', 0, 'startDate']);
    expect(pathOf('/a~1b/c~0d')).toEqual(['a/b', 'c~d']);
    expect(pointerLabel('/work/0/startDate')).toBe('Work 1 › start date');
    expect(pointerLabel('/basics/location/city')).toBe('Location › city');
  });

  it('tidies empty answers away and keeps the rest', () => {
    expect(
      tidy({
        basics: { name: ' Ada ', email: '', location: { city: '' } },
        work: [{ name: 'Engines', highlights: ['Bernoulli', ''] }, {}],
        education: [{ institution: '' }],
      })
    ).toEqual({
      basics: { name: 'Ada' },
      work: [{ name: 'Engines', highlights: ['Bernoulli'] }],
    });
  });

  it('writes skills as lines and reads them back', () => {
    const skills = parseSkills('Frontend: React, CSS\nLeadership\n\n');
    expect(skills).toEqual([
      { name: 'Frontend', keywords: ['React', 'CSS'] },
      { name: 'Leadership' },
    ]);
    expect(skillsText(skills)).toBe('Frontend: React, CSS\nLeadership');
  });

  it('sets the theme in meta, keeping what meta had', () => {
    expect(withTheme({ meta: { version: 'v1' } }, 'pro')).toEqual({
      meta: { version: 'v1', theme: 'pro' },
    });
  });

  it('keeps a draft through sign-up, but not a day-old one', () => {
    writeStartDraft({ basics: { name: 'Ada' } });
    expect(readStartDraft()?.resume).toEqual({ basics: { name: 'Ada' } });
    expect(readStartDraft(Date.now() + 25 * 3600_000)).toBeUndefined();
  });
});

describe('Review', () => {
  it('says when rules read it without AI, and only then', () => {
    const shown = (withoutAi?: boolean) => {
      const view = render(
        <RegistryProvider
          initialValues={[
            [startStepAtom, 'review'],
            [startResumeAtom, { basics: { name: 'Ada' } }],
            [
              startImportAtom,
              {
                resume: {},
                confidence: { '/basics/name': 'low' },
                kind: 'text',
                warnings: [],
                fields: 1,
                cached: false,
                ms: 5,
                ...(withoutAi !== undefined && { withoutAi }),
              },
            ],
          ]}
        >
          <Review />
        </RegistryProvider>
      );
      const has = screen.queryByText('Read without AI') !== null;
      view.unmount();
      return has;
    };
    expect(shown(true)).toBe(true);
    expect(shown(undefined)).toBe(false);
  });

  it('puts guesses first, and edits them in place', () => {
    render(
      <RegistryProvider
        initialValues={[
          [startStepAtom, 'review'],
          [
            startResumeAtom,
            { basics: { name: 'Ada', label: 'Prog' }, work: [{ name: 'X' }] },
          ],
          [
            startImportAtom,
            {
              resume: {},
              confidence: {
                '/basics/name': 'high',
                '/basics/label': 'medium',
                '/work/0/name': 'low',
              },
              kind: 'pdf',
              warnings: ['Left out work › 0 › endDate'],
              fields: 3,
              cached: false,
              ms: 10,
            },
          ],
        ]}
      >
        <Review />
        <Resume />
      </RegistryProvider>
    );
    const inputs = screen.getAllByRole('textbox');
    expect(inputs.map((i) => i.getAttribute('value'))).toEqual(['X', 'Prog']);
    expect(screen.getByText('Work 1 › name')).toBeInTheDocument();
    expect(screen.getByText('Left out work › 0 › endDate')).toBeVisible();
    fireEvent.change(screen.getByDisplayValue('X'), {
      target: { value: 'Analytical Engines' },
    });
    expect(resumeShown()).toMatchObject({
      work: [{ name: 'Analytical Engines' }],
    });
    expect(foundSummary(resumeShown())).toBe(
      'Ada · 1 job · 0 schools · 0 skill groups'
    );
    track.mockClear();
    fireEvent.change(screen.getByDisplayValue('Analytical Engines'), {
      target: { value: 'Analytical Engines Ltd' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Looks right' }));
    expect(track).toHaveBeenCalledWith('start_review_done', {
      unsure: 2,
      low: 1,
      corrected: 1,
      warnings: 1,
      without_ai: false,
      next: 'preview',
    });
  });
});

describe('Choose', () => {
  it('takes a resume.json as it is, with no import', async () => {
    function Step() {
      return <output data-testid="step">{useAtomValue(startStepAtom)}</output>;
    }
    const { container } = render(
      <RegistryProvider>
        <Choose />
        <Step />
        <Resume />
      </RegistryProvider>
    );
    const input = container.querySelector('input[type="file"]');
    expect(input?.getAttribute('accept')).toContain('.json');
    const resume = { basics: { name: 'Ada' }, work: [{ name: 'Engines' }] };
    const file = new File([JSON.stringify(resume)], 'resume.json', {
      type: 'application/json',
    });
    if (input) fireEvent.change(input, { target: { files: [file] } });
    await waitFor(() =>
      expect(screen.getByTestId('step').textContent).toBe('review')
    );
    expect(resumeShown()).toEqual(resume);
  });

  it('picks up a resume saved before sign-up, in its theme', async () => {
    const theme = START_THEMES[1] ?? 'elegant';
    const saved = withTheme({ basics: { name: 'Ada' } }, theme);
    writeStartDraft(saved);
    function Where() {
      return (
        <output data-testid="where">
          {useAtomValue(startStepAtom)} {useAtomValue(startThemeAtom)}
        </output>
      );
    }
    render(
      <RegistryProvider>
        <Choose />
        <Where />
        <Resume />
      </RegistryProvider>
    );
    fireEvent.click(
      await screen.findByRole('button', { name: 'Pick up where you left off' })
    );
    expect(screen.getByTestId('where').textContent).toBe(`preview ${theme}`);
    expect(resumeShown()).toEqual(saved);
    clearStartDraft();
  });

  it('offers nothing without a draft, and Start over forgets one', async () => {
    writeStartDraft({ basics: { name: 'Ada' } });
    render(
      <RegistryProvider>
        <Choose />
      </RegistryProvider>
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Start over' }));
    expect(readStartDraft()).toBeUndefined();
    expect(
      screen.queryByRole('button', { name: 'Pick up where you left off' })
    ).toBeNull();
  });
});

describe('Choose, signed in', () => {
  afterEach(() => {
    document.cookie = 'jr_signed_in=; max-age=0';
  });

  it('points to the editor only for someone signed in', () => {
    const { unmount } = render(
      <RegistryProvider>
        <Choose />
      </RegistryProvider>
    );
    expect(
      screen.queryByRole('link', { name: 'Open it in the editor' })
    ).toBeNull();
    unmount();
    document.cookie = 'jr_signed_in=1';
    render(
      <RegistryProvider>
        <Choose />
      </RegistryProvider>
    );
    const link = screen.getByRole('link', { name: 'Open it in the editor' });
    expect(link).toHaveAttribute('href', '/dashboard/editor');
    link.addEventListener('click', (e) => e.preventDefault());
    fireEvent.click(link);
    expect(track).toHaveBeenCalledWith('start_editor_opened', {});
  });

  it('says whether each step was reached signed in', () => {
    document.cookie = 'jr_signed_in=; max-age=0';
    track.mockClear();
    const { unmount } = render(<StartPage />);
    expect(track).toHaveBeenCalledWith('start_step', {
      step: 'choose',
      signed_in: false,
    });
    unmount();
    document.cookie = 'jr_signed_in=1';
    render(<StartPage />);
    expect(track).toHaveBeenCalledWith('start_step', {
      step: 'choose',
      signed_in: true,
    });
  });
});

describe('Guided', () => {
  it('asks a section at a time and adds entries', () => {
    track.mockClear();
    render(
      <RegistryProvider initialValues={[[startStepAtom, 'guided']]}>
        <Guided />
        <Resume />
      </RegistryProvider>
    );
    fireEvent.change(screen.getByLabelText('Full name'), {
      target: { value: 'Ada Lovelace' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    fireEvent.change(screen.getByLabelText('Company'), {
      target: { value: 'Engines' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Add another' }));
    expect(screen.getAllByLabelText('Company')).toHaveLength(2);
    fireEvent.change(screen.getAllByLabelText('Company')[1] as HTMLElement, {
      target: { value: 'Looms' },
    });
    expect(resumeShown()).toEqual({
      basics: { name: 'Ada Lovelace' },
      work: [{ name: 'Engines' }, { name: 'Looms' }],
    });
    expect(
      track.mock.calls.filter(([event]) => event === 'start_section')
    ).toEqual([
      ['start_section', { section: 'about', index: 0, of: 4 }],
      ['start_section', { section: 'work', index: 1, of: 4 }],
    ]);
  });

  it('looks at a theme from any section, and comes back to it', () => {
    render(
      <RegistryProvider initialValues={[[startStepAtom, 'guided']]}>
        <Steps />
      </RegistryProvider>
    );
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(screen.getByLabelText('Company')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'See it in a theme' }));
    fireEvent.click(screen.getByRole('button', { name: 'Back to editing' }));
    expect(screen.getByLabelText('Company')).toBeTruthy();
  });
});

/**
 * The API, for every preview test: the client keeps the first fetch it
 * finds, so one stand-in answers all, by the test's handlers.
 */
const api: { pdf?: (request: Request) => Promise<Response> } = {};
const fakeFetch = async (...args: ConstructorParameters<typeof Request>) => {
  const request = new Request(...args);
  return request.url.endsWith('/api/import/pdf') && api.pdf
    ? api.pdf(request)
    : new Response('<p>preview</p>', {
        headers: { 'content-type': 'text/html' },
      });
};

describe('the preview', () => {
  // jsdom has no ResizeObserver; the preview frame watches its width.
  beforeEach(() => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      }
    );
    vi.stubGlobal('fetch', fakeFetch);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    clearStartDraft();
  });

  const at = (theme: string) =>
    render(
      <RegistryProvider
        initialValues={[
          [startThemeAtom, theme],
          [startResumeAtom, { basics: { name: 'Ada' } }],
        ]}
      >
        <Preview />
      </RegistryProvider>
    );

  it('keeps the resume in this browser as soon as it is seen', () => {
    const theme = START_THEMES[0] ?? 'elegant';
    at(theme);
    expect(readStartDraft()?.resume).toEqual(
      withTheme({ basics: { name: 'Ada' } }, theme)
    );
  });

  it('asks whether an import read the resume right, by reader, and only after one', () => {
    const theme = START_THEMES[0] ?? 'elegant';
    const { unmount } = at(theme);
    expect(screen.queryByText('Did we read your resume right?')).toBeNull();
    unmount();
    render(
      <RegistryProvider
        initialValues={[
          [startThemeAtom, theme],
          [startResumeAtom, { basics: { name: 'Ada' } }],
          [
            startImportAtom,
            {
              resume: {},
              confidence: {},
              kind: 'pdf',
              warnings: [],
              fields: 1,
              cached: false,
              ms: 10,
              withoutAi: true,
            },
          ],
        ]}
      >
        <Preview />
      </RegistryProvider>
    );
    expect(screen.getByText('Did we read your resume right?')).toBeVisible();
    expect(track).toHaveBeenCalledWith(
      'feedback_card',
      expect.objectContaining({
        action: 'shown',
        question: 'start-import-rules',
        area: 'start',
      })
    );
  });

  it('says the listed themes read cleanly in applicant-tracking systems', () => {
    at(START_THEMES[0] ?? 'elegant');
    expect(screen.getByText(/These themes read cleanly/)).toBeInTheDocument();
  });

  it('lets someone without an account take resume.json, and tracks it', async () => {
    const theme = START_THEMES[0] ?? 'elegant';
    const blobs: Blob[] = [];
    // jsdom has no object URLs.
    Object.assign(URL, {
      createObjectURL: (b: Blob) => (blobs.push(b), 'blob:x'),
      revokeObjectURL: () => undefined,
    });
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined);
    at(theme);
    fireEvent.click(screen.getByRole('button', { name: 'resume.json' }));
    expect(track).toHaveBeenCalledWith('start_json_downloaded', { theme });
    expect(click).toHaveBeenCalledOnce();
    // jsdom's Blob has no text().
    const text = await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.readAsText(blobs[0] ?? new Blob());
    });
    expect(JSON.parse(text)).toEqual(
      withTheme({ basics: { name: 'Ada' } }, theme)
    );
    click.mockRestore();
  });

  it('prints it to PDF without an account, and says when that fails', async () => {
    const theme = START_THEMES[0] ?? 'elegant';
    const blobs: Blob[] = [];
    Object.assign(URL, {
      createObjectURL: (b: Blob) => (blobs.push(b), 'blob:x'),
      revokeObjectURL: () => undefined,
    });
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined);
    const sent: unknown[] = [];
    let status = 200;
    api.pdf = async (request) => {
      sent.push(await request.json());
      return status === 200
        ? new Response(new Uint8Array([37, 80, 68, 70]), {
            headers: { 'content-type': 'application/pdf' },
          })
        : Response.json(
            { _tag: 'TooManyAttempts', retryAfterSeconds: 60 },
            { status }
          );
    };
    at(theme);
    fireEvent.click(screen.getByRole('button', { name: 'a PDF' }));
    await waitFor(() => expect(click).toHaveBeenCalledOnce());
    expect(sent).toEqual([
      { resume: withTheme({ basics: { name: 'Ada' } }, theme), theme },
    ]);
    expect(blobs[0]?.type).toBe('application/pdf');
    expect(track).toHaveBeenCalledWith('start_pdf_downloaded', {
      theme,
      ok: true,
      reason: null,
    });

    status = 429;
    fireEvent.click(screen.getByRole('button', { name: 'a PDF' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/a lot of PDFs/);
    expect(track).toHaveBeenCalledWith('start_pdf_downloaded', {
      theme,
      ok: false,
      reason: 'TooManyAttempts',
    });
    click.mockRestore();
  });

  it('names a theme picked from the gallery as the reader’s own choice', () => {
    at('kendall');
    expect(
      screen.getByText(/Kendall is the look you picked/)
    ).toBeInTheDocument();
  });
});
