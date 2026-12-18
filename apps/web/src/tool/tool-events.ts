/**
 * A deleted tool was brought back by the Undo message (tool/useDeleteTool.tsx). The page that listed it
 * has already dropped its card, so a page that lists tools listens and reads its list again.
 */
const listeners = new Set<(toolId: string) => void>();

export function announceToolRestored(toolId: string) {
  for (const listener of listeners) listener(toolId);
}

export function onToolRestored(listener: (toolId: string) => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
