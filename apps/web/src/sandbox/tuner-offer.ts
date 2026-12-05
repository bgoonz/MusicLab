import type { Tool } from "@practice-lab/protocol";

/**
 * Tools that hear an instrument (a microphone, a MIDI keyboard, or a recording input such as
 * a guitar into an audio interface) can open the chromatic tuner. The tuner page itself
 * already is that tuner, so it doesn't offer a second one.
 */
export function offersTuner(tool: Pick<Tool, "manifest">): boolean {
  if (tool.manifest.id === "chromatic-tuner") return false;
  const permissions = tool.manifest.permissions;
  return permissions.includes("microphone") || permissions.includes("midi") || permissions.includes("record");
}
