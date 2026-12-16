import { RegistryProvider, useAtomSet } from '@effect/atom-react';
import { Button, Text, visuallyHidden } from '@jsonresume/ui';
import type { FeedbackScore } from '@repo/api';
import { feedbackAnswerAtom, feedbackCommentAtom } from '@repo/api-client';
import { Exit } from 'effect';
import { useEffect, useState } from 'react';
import { cardEvent } from '../events';
import type { FeedbackQuestion } from '../questions';
import { finished, remember } from '../remember';
import * as s from './card.css';
import { CommentStep } from './CommentStep';
import { useEscape } from './useEscape';
import { useLeft } from './useLeft';

const FACES: ReadonlyArray<{
  score: FeedbackScore;
  emoji: string;
  label: string;
}> = [
  { score: 'sad', emoji: '😞', label: 'Not good' },
  { score: 'okay', emoji: '😐', label: 'Okay' },
  { score: 'happy', emoji: '😊', label: 'Good' },
];

interface Props {
  question: FeedbackQuestion;
  /** Opened from a Feedback link: closing it is no reason to stay quiet. */
  invited: boolean;
  /** Asked again after a task put it away. */
  again?: boolean;
  path: string;
  onDone: () => void;
}

type Step =
  | { at: 'ask'; busy: boolean; failed: boolean }
  | { at: 'more'; score: FeedbackScore; id: string; busy: boolean }
  | { at: 'thanks' };

function Card({ question, invited, again = false, path, onDone }: Props) {
  const answer = useAtomSet(feedbackAnswerAtom, { mode: 'promiseExit' });
  const send = useAtomSet(feedbackCommentAtom, { mode: 'promiseExit' });
  const [step, setStep] = useState<Step>({
    at: 'ask',
    busy: false,
    failed: false,
  });
  const at = { question: question.id, path, invited, again };
  const settled = useLeft(at);

  useEffect(() => {
    cardEvent('shown', at);
    // Once per question shown, not per page it stays open on.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [question.id]);
  useEffect(() => {
    if (step.at !== 'thanks') return;
    const timer = window.setTimeout(onDone, 2500);
    return () => window.clearTimeout(timer);
  }, [step.at, onDone]);

  const pick = async (score: FeedbackScore) => {
    setStep({ at: 'ask', busy: true, failed: false });
    const exit = await answer({
      payload: { question: question.id, score, path },
    });
    if (Exit.isFailure(exit)) {
      cardEvent('failed', at, { score });
      return setStep({ at: 'ask', busy: false, failed: true });
    }
    settled();
    remember((r) => finished(r, question.id, false, Date.now()));
    cardEvent('answered', at, { score });
    setStep({ at: 'more', score, id: exit.value.id, busy: false });
  };

  const close = () => {
    settled();
    if (step.at === 'ask') {
      if (!invited) remember((r) => finished(r, question.id, true, Date.now()));
      cardEvent('closed', at);
    } else if (step.at === 'more') cardEvent('skipped', at);
    onDone();
  };

  const submit = async (comment: string, reply: boolean) => {
    if (step.at !== 'more') return;
    setStep({ ...step, busy: true });
    await send({ payload: { id: step.id, comment, reply } });
    cardEvent('commented', at, { score: step.score, reply });
    setStep({ at: 'thanks' });
  };

  const card = useEscape(close);

  return (
    <section ref={card} className={s.card} aria-label="Feedback">
      <div className={s.head}>
        <p className={s.question} aria-live="polite">
          {step.at === 'ask'
            ? question.text
            : step.at === 'more'
            ? `Thanks! ${question.ask[step.score]}`
            : 'Thank you. We read every one.'}
        </p>
        {step.at === 'thanks' ? null : (
          <Button variant="ghost" size="icon" onClick={close}>
            <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true">
              <path
                d="m4 4 8 8M12 4l-8 8"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
            </svg>
            <span className={visuallyHidden}>Close</span>
          </Button>
        )}
      </div>
      {step.at === 'ask' ? (
        <>
          <div className={s.faces}>
            {FACES.map((f) => (
              <button
                key={f.score}
                type="button"
                className={s.face}
                disabled={step.busy}
                onClick={() => void pick(f.score)}
              >
                <span className={s.emoji} aria-hidden="true">
                  {f.emoji}
                </span>
                <span className={s.label}>{f.label}</span>
              </button>
            ))}
          </div>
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
          onSend={(comment, reply) => void submit(comment, reply)}
          onSkip={close}
        />
      ) : null}
    </section>
  );
}

/**
 * The feedback card: the week's question with three faces. A face is the
 * answer, sent at once; a comment is an optional second step. ✕ or Escape
 * closes it; closing one we asked, unanswered, keeps every question away
 * for a month (remember.ts). Loaded by FeedbackGate when it is due or
 * asked for.
 */
export default function FeedbackCard(props: Props) {
  return (
    <RegistryProvider>
      <Card {...props} />
    </RegistryProvider>
  );
}
