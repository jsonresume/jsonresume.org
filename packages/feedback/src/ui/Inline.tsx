import { RegistryProvider, useAtomSet } from '@effect/atom-react';
import { Text } from '@jsonresume/ui';
import type { FeedbackScore } from '@repo/api';
import { feedbackAnswerAtom, feedbackCommentAtom } from '@repo/api-client';
import { Exit } from 'effect';
import { useEffect, useState } from 'react';
import { cardEvent } from '../events';
import { type FeedbackQuestion, IMPORT_READ } from '../questions';
import { finished, recall, remember } from '../remember';
import * as s from './card.css';
import { CommentStep } from './CommentStep';
import { Faces } from './Faces';
import * as i from './inline.css';

/**
 * After an import on /start: did it read the resume right? Read by rules
 * (no model), 15 of 29 who reviewed an import left without saving it,
 * against 2 of 49 read by the model (30 days to 2026-12-20), and nothing
 * said what was wrong: the resume's text is never stored or tracked. Kept
 * apart by reader, so the two can be compared.
 */
export const importRead = (withoutAi: boolean): FeedbackQuestion =>
  withoutAi ? IMPORT_READ.rules : IMPORT_READ.ai;

type Step =
  | { at: 'ask'; busy: boolean; failed: boolean }
  | {
      at: 'more';
      score: FeedbackScore;
      id: string;
      busy: boolean;
      failed?: boolean;
    }
  | { at: 'done' };

function Inline({
  question,
  path,
}: {
  question: FeedbackQuestion;
  path: string;
}) {
  const answer = useAtomSet(feedbackAnswerAtom, { mode: 'promiseExit' });
  const send = useAtomSet(feedbackCommentAtom, { mode: 'promiseExit' });
  // Answered before in this browser (another import): not asked again.
  const [before] = useState(() => recall().done.includes(question.id));
  const [step, setStep] = useState<Step>({
    at: 'ask',
    busy: false,
    failed: false,
  });
  const at = { question: question.id, path, invited: false };

  useEffect(() => {
    if (!before) cardEvent('shown', at);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [question.id]);

  if (before) return null;

  const pick = async (score: FeedbackScore) => {
    setStep({ at: 'ask', busy: true, failed: false });
    const exit = await answer({
      payload: { question: question.id, score, path },
    });
    if (Exit.isFailure(exit)) {
      cardEvent('failed', at, { score });
      return setStep({ at: 'ask', busy: false, failed: true });
    }
    // No id: the server let the answer go (a question it doesn't know).
    // Counted as failed, and no comment asked for that can't be kept.
    if (exit.value.id === '') {
      cardEvent('failed', at, { score });
      return setStep({ at: 'done' });
    }
    remember((r) => finished(r, question.id, false, Date.now()));
    cardEvent('answered', at, { score });
    setStep({ at: 'more', score, id: exit.value.id, busy: false });
  };

  const submit = async (comment: string, reply: boolean) => {
    if (step.at !== 'more') return;
    setStep({ ...step, busy: true, failed: false });
    const exit = await send({ payload: { id: step.id, comment, reply } });
    if (Exit.isFailure(exit)) {
      cardEvent('failed', at, { score: step.score });
      return setStep({ ...step, busy: false, failed: true });
    }
    // Not kept (late, or a second one): counted, not retried, as a retry
    // would be refused the same way.
    cardEvent(exit.value.saved ? 'commented' : 'failed', at, {
      score: step.score,
      reply,
    });
    setStep({ at: 'done' });
  };

  return (
    <section className={i.inline} aria-label="Feedback on the import">
      <p className={s.question} aria-live="polite">
        {step.at === 'ask'
          ? question.text
          : step.at === 'more'
          ? `Thanks! ${question.ask[step.score]}`
          : 'Thank you. We read every one.'}
      </p>
      {step.at === 'ask' ? (
        <>
          <Faces busy={step.busy} onPick={(score) => void pick(score)} />
          {step.failed ? (
            <Text size="sm" tone="danger" role="alert">
              That didn’t send. Try again in a moment.
            </Text>
          ) : null}
        </>
      ) : null}
      {step.at === 'more' ? (
        <CommentStep
          prompt={question.ask[step.score]}
          busy={step.busy}
          failed={step.failed === true}
          focus={false}
          onSend={(comment, reply) => void submit(comment, reply)}
          onSkip={() => {
            cardEvent('skipped', at);
            setStep({ at: 'done' });
          }}
        />
      ) : null}
    </section>
  );
}

/**
 * One question in the page's flow, with the card's three faces and
 * optional comment, kept in app.feedback like the card's answers. No ✕:
 * it asks nothing of anyone who scrolls past.
 */
export default function InlineQuestion(props: {
  question: FeedbackQuestion;
  path: string;
}) {
  return (
    <RegistryProvider>
      <Inline {...props} />
    </RegistryProvider>
  );
}
