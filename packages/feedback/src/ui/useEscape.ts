import { useEffect, useRef } from 'react';

/** Layers that own Escape while open: closing them comes first. */
const OTHER_LAYERS =
  '[role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"]';

/**
 * Escape closes the card wherever focus is (it never takes focus itself),
 * unless the key belongs to something else: an open menu or dialog, or
 * typing in another field. Returns the ref for the card.
 */
export function useEscape(onEscape: () => void) {
  const card = useRef<HTMLElement>(null);
  const latest = useRef(onEscape);
  latest.current = onEscape;
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      const focus = document.activeElement;
      const inCard = card.current?.contains(focus) ?? false;
      if (!inCard && document.querySelector(OTHER_LAYERS)) return;
      if (
        !inCard &&
        focus?.matches('input, textarea, select, [contenteditable="true"]')
      )
        return;
      latest.current();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);
  return card;
}
