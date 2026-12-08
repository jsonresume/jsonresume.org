import { Callout, Progress, Text } from '@jsonresume/ui';
import { useEffect, useState } from 'react';
import * as s from './start.css';

/**
 * What is happening, by how long reading has taken so far. Half of PDFs
 * take 14 seconds or less and nine in ten under 30 (2026-12-08); people
 * who saw only a still note left after 12 to 30 seconds, before it ended.
 */
export const stage = (seconds: number) =>
  seconds < 4
    ? 'Opening it'
    : seconds < 14
    ? 'Finding your jobs, schooling and skills'
    : seconds < 30
    ? 'Putting it in order'
    : 'Still reading: a long resume takes a little longer';

/** Moving all the time, slower as it goes, and never full until it's done. */
export const progressAt = (seconds: number) =>
  Math.min(95, Math.round(100 * (1 - Math.exp(-seconds / 12))));

/** Shown while a resume is read: what it's doing, and how far along. */
export function Reading() {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const started = Date.now();
    const tick = window.setInterval(
      () => setSeconds(Math.floor((Date.now() - started) / 1000)),
      1000
    );
    return () => window.clearInterval(tick);
  }, []);
  return (
    <Callout tone="info" title="Reading your resume">
      <div className={s.reading}>
        <Text size="sm">
          {stage(seconds)}… It usually takes 10 to 30 seconds. Keep this page
          open.
        </Text>
        <Progress value={progressAt(seconds)} label="Reading your resume" />
      </div>
    </Callout>
  );
}
