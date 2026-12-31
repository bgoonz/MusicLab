/** Tells an open Workshop, and the lists of your tools, that a build whose page was closed was just saved to a tool (collect-builds.ts). */
const listeners = new Set<(toolId: string) => void>();

export function onToolCollected(listener: (toolId: string) => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export const toolCollected = (toolId: string) =>
  listeners.forEach((listener) => listener(toolId));
