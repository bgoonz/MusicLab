import {
  VideoPlayerCommandSchema,
  type VideoPlayback,
  type VideoPlayerControl,
} from "@practice-lab/protocol";

declare const __APP_ORIGINS__: string[];

/**
 * The player page's line to the app that embeds it. Only the app (one of __APP_ORIGINS__, and the
 * page's own parent) may send commands; state goes back only to the app origin that said hello.
 */
export function connectBridge(
  onCommand: (command: VideoPlayerControl) => void,
  onHello: () => void,
) {
  const allowed = new Set(__APP_ORIGINS__);
  let host: string | null = null;
  window.addEventListener("message", (event) => {
    if (event.source !== window.parent || !allowed.has(event.origin)) return;
    if (host && event.origin !== host) return;
    const parsed = VideoPlayerCommandSchema.safeParse(event.data);
    if (!parsed.success) return;
    host = event.origin;
    const { command } = parsed.data;
    if (command.action === "hello") onHello();
    else onCommand(command);
  });
  // Keys pressed in this page never reach the app's page: pass on Escape (it leaves the app's full page).
  window.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && host)
      window.parent.postMessage({ type: "lab-video-key", key: "Escape" }, host);
  });
  return {
    send(state: VideoPlayback) {
      if (host)
        window.parent.postMessage({ type: "lab-video-state", state }, host);
    },
  };
}
