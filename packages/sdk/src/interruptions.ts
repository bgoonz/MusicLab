/**
 * The phone needed the sound (a call, Siri, an alarm): the iPhone app sends the "interrupted" input event
 * (phone app plan M7). The tool stops as if its Stop were pressed: lab.clock stops, which tells the tool
 * (its "stop" listeners put Play back) and the app, and every note and drone ends. Without this the clock
 * would carry on by itself when the phone gives the sound back. What createLab does; tests drive it with
 * stand-ins.
 */
export function connectInterruptions(sources: {
  onInput: (listener: (event: { kind: string }) => void) => void;
  clock: { readonly running: boolean; stop(): void };
  sound: { stopAll(): void };
}) {
  sources.onInput((event) => {
    if (event.kind !== "interrupted") return;
    if (sources.clock.running) sources.clock.stop();
    sources.sound.stopAll();
  });
}
