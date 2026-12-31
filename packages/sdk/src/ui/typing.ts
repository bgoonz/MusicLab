/**
 * Whether a key pressed on `target` is being typed there: a text or number box, a list, editable text.
 * A slider, a tick box or a button keeps the focus after a click but takes no text, so the tool's own
 * keys go on working from it.
 */
const TYPING =
  "input:not([type='range'], [type='checkbox'], [type='radio'], [type='button'], [type='submit'], [type='reset']), textarea, select, [contenteditable]:not([contenteditable='false'])";

export const isTyping = (target: Pick<Element, "closest"> | null | undefined) =>
  Boolean(target?.closest(TYPING));
