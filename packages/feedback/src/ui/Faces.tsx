import type { FeedbackScore } from '@repo/api';
import * as s from './card.css';

export const FACES: ReadonlyArray<{
  score: FeedbackScore;
  emoji: string;
  label: string;
}> = [
  { score: 'sad', emoji: '😞', label: 'Not good' },
  { score: 'okay', emoji: '😐', label: 'Okay' },
  { score: 'happy', emoji: '😊', label: 'Good' },
];

/** The three faces: one click is the answer. */
export function Faces({
  busy,
  onPick,
}: {
  busy: boolean;
  onPick: (score: FeedbackScore) => void;
}) {
  return (
    <div className={s.faces}>
      {FACES.map((f) => (
        <button
          key={f.score}
          type="button"
          className={s.face}
          disabled={busy}
          onClick={() => onPick(f.score)}
        >
          <span className={s.emoji} aria-hidden="true">
            {f.emoji}
          </span>
          <span className={s.label}>{f.label}</span>
        </button>
      ))}
    </div>
  );
}
