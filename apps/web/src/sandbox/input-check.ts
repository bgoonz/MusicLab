/**
 * The record input picker's level check (RecordInputPicker): at most one input open at a time. A
 * second Check while the browser's prompt is open is ignored, and an input that opens after the
 * check was stopped (or the panel closed) is shut at once, so the microphone never stays on unseen.
 */
export class InputCheck<T extends { stop(): void }> {
  #current: T | null = null;
  #attempt = 0;
  #opening = false;

  /** The input open now. */
  get current(): T | null {
    return this.#current;
  }

  /** Waiting for the input to open (the browser may be asking). */
  get opening(): boolean {
    return this.#opening;
  }

  /** Open an input; null if one is already open or opening, or if stop() came first. */
  async start(open: () => Promise<T>): Promise<T | null> {
    if (this.#opening || this.#current) return null;
    const attempt = ++this.#attempt;
    this.#opening = true;
    try {
      const opened = await open();
      if (attempt !== this.#attempt) {
        opened.stop();
        return null;
      }
      this.#current = opened;
      return opened;
    } finally {
      if (attempt === this.#attempt) this.#opening = false;
    }
  }

  /** Close the input, and any that is still opening once it opens. */
  stop() {
    this.#attempt++;
    this.#opening = false;
    this.#current?.stop();
    this.#current = null;
  }
}
