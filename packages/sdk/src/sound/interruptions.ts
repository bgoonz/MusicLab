import { readsAsStop } from "../timing/remote";

export interface StopSources {
  clock: { readonly running: boolean; stop(): void };
  sound: { stopAll(): void };
  /** The tool's Start/Stop button (keys.ts's startStopTarget). */
  startStop?: () => Element | null;
}

/**
 * Stop the tool from outside it: its Start/Stop button is pressed when it reads as Stop (a drone, a score or
 * a warm-up keeps its own time, so the clock's stop doesn't reach it), then the clock and every sound end.
 */
export function stopTool({ clock, sound, startStop }: StopSources) {
  try {
    const button = startStop?.() as HTMLElement | null | undefined;
    if (button && readsAsStop(button)) button.click();
  } catch {
    /* the tool's own fault never keeps its sound going */
  }
  if (clock.running) clock.stop();
  sound.stopAll();
}

/**
 * The phone needed the sound (a call, Siri, an alarm): the iPhone app sends the "interrupted" input event
 * (phone app plan M7). The tool stops as if its Stop were pressed: its button is, and lab.clock stops, which
 * tells the tool (its "stop" listeners put Play back) and the app, and every note and drone ends. Without
 * this the tool would carry on by itself when the phone gives the sound back. What createLab does; tests
 * drive it with stand-ins.
 */
export function connectInterruptions(
  sources: StopSources & {
    onInput: (listener: (event: { kind: string }) => void) => void;
  },
) {
  sources.onInput((event) => {
    if (event.kind === "interrupted") stopTool(sources);
  });
}
