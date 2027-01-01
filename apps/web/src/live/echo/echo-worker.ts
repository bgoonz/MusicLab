/// <reference lib="webworker" />
/** The echo check (echo-match.ts) off the page's thread: a few tenths of a second of sums each time. */
import { checkEcho } from "./echo-match";
import type { Heard } from "./echo-listen";

self.onmessage = (event: MessageEvent<Heard & { id: number }>) => {
  const { id, mic, played, rate } = event.data;
  (self as unknown as DedicatedWorkerGlobalScope).postMessage({
    id,
    check: checkEcho(mic, played, rate),
  });
};
