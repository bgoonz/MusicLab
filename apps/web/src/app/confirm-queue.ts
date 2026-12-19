/** One question waiting for the musician's answer. `id` keys the dialog so each question starts fresh. */
export interface PendingQuestion<T> {
  id: number;
  request: T;
  resolve: (ok: boolean, note: string, other: boolean) => void;
}

/**
 * The app's questions in order (useConfirm): one is shown at a time, the next once it's answered, and
 * every one still waiting is answered "no" when the page that asked goes away. Without the queue a
 * second question (a tool's export and its take save from one click) replaced the first, which then
 * never answered.
 */
export class ConfirmQueue<T> {
  #items: PendingQuestion<T>[] = [];
  #nextId = 1;
  #closed = false;
  readonly #onChange: (current: PendingQuestion<T> | null) => void;

  constructor(onChange: (current: PendingQuestion<T> | null) => void) {
    this.#onChange = onChange;
  }

  /** The question shown now. */
  get current(): PendingQuestion<T> | null {
    return this.#items[0] ?? null;
  }

  /** Ask; `resolve` is called once, with the answer (false if the page goes away first). */
  add(
    request: T,
    resolve: (ok: boolean, note: string, other: boolean) => void,
  ) {
    if (this.#closed) {
      resolve(false, "", false);
      return;
    }
    this.#items.push({ id: this.#nextId++, request, resolve });
    if (this.#items.length === 1) this.#onChange(this.current);
  }

  /**
   * Answer the question shown (only if it is still `id`, when given), then show the next. `other` is
   * the second choice of a question that offers two (useConfirm's `choose`).
   */
  close(ok: boolean, note = "", id?: number, other = false) {
    if (id !== undefined && this.current?.id !== id) return;
    const answered = this.#items.shift();
    if (!answered) return;
    answered.resolve(ok, note, other);
    this.#onChange(this.current);
  }

  /** Taking questions again (after a React StrictMode remount). */
  open() {
    this.#closed = false;
  }

  /** The page went away: every question still waiting answers "no", and later ones too. */
  dispose() {
    this.#closed = true;
    const waiting = this.#items;
    this.#items = [];
    for (const item of waiting) item.resolve(false, "", false);
  }
}
