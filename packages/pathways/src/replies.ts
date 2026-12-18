import type { CopilotEvent } from '@repo/api';
import { Stream } from 'effect';

// What Pathways says when it can’t answer.

export const unavailable: Stream.Stream<CopilotEvent> = Stream.make({
  type: 'error',
  message: 'Pathways is not set up on this server (OPENAI_API_KEY).',
});

/**
 * The model account refuses work (out of credit from 2026-12-13): every
 * reply failed as "Something went wrong. Try again in a moment.", and
 * trying again can't help.
 */
export const refused: CopilotEvent = {
  type: 'error',
  message:
    'Pathways’ AI is unavailable for now, so it can’t answer. Everything else still works: your resume, themes, PDFs and the job board.',
};

/** A reply with no words: the model failed without saying so. */
export const silent: CopilotEvent = {
  type: 'error',
  message: 'Pathways couldn’t answer just now. Try again in a while.',
};
