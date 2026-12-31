/** What a browser's keyboard event and React's both have, as far as is needed here. */
interface KeyPress {
  key: string;
  keyCode?: number;
  isComposing?: boolean;
  nativeEvent?: { isComposing?: boolean };
}

/**
 * The key belongs to a word still being composed (Japanese, Chinese, Korean): Enter there takes the word and Escape
 * drops it. Safari ends the word just before that Enter's keydown, and marks it only with the old key code 229.
 */
export function composing(event: Omit<KeyPress, "key">): boolean {
  return Boolean(
    event.isComposing ||
    event.nativeEvent?.isComposing ||
    event.keyCode === 229,
  );
}

/** Enter pressed to send or finish, not to take a word being composed. Every text box that acts on Enter asks this. */
export function isEnter(event: KeyPress): boolean {
  return event.key === "Enter" && !composing(event);
}
