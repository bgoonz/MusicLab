const tools = new Set<() => boolean>();

/** Each tool on the page says whether it plays, listens or records right now (sandbox/ToolFrame.tsx). */
export function watchTool(busy: () => boolean): () => void {
  tools.add(busy);
  return () => tools.delete(busy);
}

/** Someone is playing or recording: nothing the app wants to say by itself comes now. */
export const toolBusy = (): boolean => [...tools].some((busy) => busy());
