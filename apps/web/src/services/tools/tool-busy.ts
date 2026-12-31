const tools = new Set<() => boolean>();

/** Each tool on the page says whether it plays, listens or records right now (sandbox/ToolFrame.tsx). */
export function watchTool(busy: () => boolean): () => void {
  tools.add(busy);
  return () => tools.delete(busy);
}

/** Someone is playing or recording: nothing the app wants to say by itself comes now. */
export const toolBusy = (): boolean => [...tools].some((busy) => busy());

let held = 0;
/** Work goes on that a reload would lose: the app doesn't load a newer build of itself on a page change meanwhile. */
export const pageHeld = (): boolean => held > 0;
/** Holds the page until the function it returns is called (once; more calls do nothing). */
export function holdPage(): () => void {
  held++;
  let done = false;
  return () => {
    if (!done) held--;
    done = true;
  };
}
