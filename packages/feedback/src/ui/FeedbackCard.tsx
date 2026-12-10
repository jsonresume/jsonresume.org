import { RegistryProvider, useAtomSet } from '@effect/atom-react';
import { Button, Text, Textarea, visuallyHidden } from '@jsonresume/ui';
import type { FeedbackScore } from '@repo/api';
import { feedbackAnswerAtom, feedbackCommentAtom } from '@repo/api-client';
import { Exit } from 'effect';
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { cardEvent } from '../events';
import type { FeedbackQuestion } from '../questions';
import { finished, remember } from '../remember';
import * as s from './card.css';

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
  path: string;
  onDone: () => void;
}

type Step =
  | { at: 'ask'; busy: boolean; failed: boolean }
  | { at: 'more'; score: FeedbackScore; id: string; busy: boolean }
  | { at: 'thanks' };

function Card({ question, path, onDone }: Props) {
  const answer = useAtomSet(feedbackAnswerAtom, { mode: 'promiseExit' });
  const send = useAtomSet(feedbackCommentAtom, { mode: 'promiseExit' });
  const [step, setStep] = useState<Step>({
    at: 'ask',
    busy: false,
    failed: false,
  });
  const [comment, setComment] = useState('');
  const box = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    cardEvent('shown', question.id, path);
    // Once per question shown, not per page it stays open on.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [question.id]);
  useEffect(() => {
    if (step.at === 'more') box.current?.focus();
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
      cardEvent('failed', question.id, path, score);
      return setStep({ at: 'ask', busy: false, failed: true });
    }
    remember((r) => finished(r, question.id, false, Date.now()));
    cardEvent('answered', question.id, path, score);
    setStep({ at: 'more', score, id: exit.value.id, busy: false });
  };

  const close = () => {
    if (step.at === 'ask') {
      remember((r) => finished(r, question.id, true, Date.now()));
      cardEvent('closed', question.id, path);
    } else if (step.at === 'more') cardEvent('skipped', question.id, path);
    onDone();
  };

  const submit = async () => {
    if (step.at !== 'more' || !comment.trim()) return;
    setStep({ ...step, busy: true });
    await send({ payload: { id: step.id, comment: comment.trim() } });
    cardEvent('commented', question.id, path, step.score);
    setStep({ at: 'thanks' });
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape') close();
  };

  return (
    <section className={s.card} aria-label="Feedback" onKeyDown={onKeyDown}>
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
                {f.label}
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
        <form
          className={s.more}
          onSubmit={(event) => {
            event.preventDefault();
            void submit();
          }}
        >
          <Textarea
            ref={box}
            rows={3}
            maxLength={2000}
            value={comment}
            aria-label={`${question.ask[step.score]} (optional)`}
            placeholder="Optional"
            onChange={(event) => setComment(event.target.value)}
          />
          <div className={s.actions}>
            <Button
              type="submit"
              size="sm"
              variant="primary"
              loading={step.busy}
              disabled={!comment.trim()}
            >
              Send
            </Button>
            <Button type="button" size="sm" variant="ghost" onClick={close}>
              No thanks
            </Button>
          </div>
        </form>
      ) : null}
    </section>
  );
}

/**
 * The feedback card: the week's question with three faces. A face is the
 * answer, sent at once; a comment is an optional second step. ✕ or Escape
 * closes it, and closing unanswered keeps every question away for a month
 * (remember.ts). Loaded by FeedbackGate only when it is due.
 */
export default function FeedbackCard(props: Props) {
  return (
    <RegistryProvider>
      <Card {...props} />
    </RegistryProvider>
  );
}
