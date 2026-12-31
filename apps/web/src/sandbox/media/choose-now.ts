/** Nobody closes a file chooser faster than this after asking for it: a sooner "cancel" is the browser's. */
export const CHOOSER_SHOWN_MS = 250;

/**
 * Opens the browser's file chooser for a press in a tool. Call it in the same task as the tool's message:
 * Safari opens a chooser only from the task that carries the press (up to WebKit's change 325539@main,
 * November 2026), so one opened from a React effect never came, though `userActivation.isActive` was true
 * (docs/investigations/open-a-song-chooser.md).
 *
 * `done` hears the file, "cancelled", or "not-shown" where the browser says "cancel" by itself. A file can still
 * follow "not-shown" (automated Firefox says "cancel" at once, then hands the file over), and `done` hears it too.
 * Safari says nothing when it refuses. Returns a function that forgets the question: a file chosen after it is dropped.
 */
export function chooseNow(
  accept: string,
  done: (answer: File | "cancelled" | "not-shown") => void,
  doc: Document = document,
): () => void {
  const input = doc.createElement("input");
  input.type = "file";
  input.accept = accept;
  input.hidden = true;
  input.dataset.testid = "media-panel-file";
  let settled = false;
  const forget = () => {
    settled = true;
    input.remove();
  };
  const settle = (answer: File | "cancelled" | "not-shown") => {
    if (settled) return;
    forget();
    done(answer);
  };
  const askedAt = performance.now();
  input.addEventListener("change", () =>
    settle(input.files?.[0] ?? "cancelled"),
  );
  input.addEventListener("cancel", () => {
    if (settled) return;
    if (performance.now() - askedAt >= CHOOSER_SHOWN_MS)
      return settle("cancelled");
    // Out of the page, since the player now shows its own; still listening.
    input.remove();
    done("not-shown");
  });
  doc.body.appendChild(input);
  input.click();
  return forget;
}
