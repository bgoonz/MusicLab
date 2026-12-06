import { OpenSheetMusicDisplay } from "opensheetmusicdisplay";

declare const __APP_ORIGINS__: string[];

/**
 * The score page: shows a MusicXML file the musician chose, with OpenSheetMusicDisplay. It lives on
 * the sandbox site, away from the signed-in app, because the file is outside data. The app sends the
 * text once it hears "lab-score-ready"; the page answers with "lab-score-state" (shown, or an error)
 * and its height, so the app can size the frame.
 */
const MAX_CHARS = 50 * 1024 * 1024;
const allowed = new Set(__APP_ORIGINS__);
const params = new URLSearchParams(location.hash.slice(1));
const dark = params.get("theme") === "dark";
document.documentElement.dataset.theme = dark ? "dark" : "light";

const status = document.getElementById("status")!;
const container = document.getElementById("score")!;
let host: string | null = null;
let osmd: OpenSheetMusicDisplay | null = null;
let zoom = 1;

function send(message: Record<string, unknown>) {
  if (host) window.parent.postMessage({ type: "lab-score-state", ...message, height: document.documentElement.scrollHeight }, host);
}

function show(text: string, error = false) {
  status.textContent = text;
  status.className = error ? "error" : "";
}

async function render(xml: string) {
  show("Drawing the score…");
  const ink = dark ? "#e9eaee" : "#1b1d22";
  osmd ??= new OpenSheetMusicDisplay(container, {
    autoResize: true,
    backend: "svg",
    drawTitle: true,
    drawingParameters: "compacttight",
    defaultColorMusic: ink,
    defaultColorLabel: ink,
    defaultColorTitle: ink,
    defaultColorRest: ink,
    defaultColorNotehead: ink,
    defaultColorStem: ink,
  });
  try {
    await osmd.load(xml);
    osmd.zoom = zoom;
    osmd.render();
    show("");
    document.getElementById("bar")!.hidden = false;
    send({ status: "shown", title: osmd.Sheet?.TitleString ?? "" });
  } catch {
    container.replaceChildren();
    show("This file couldn't be drawn as a score. Export it again as MusicXML (.musicxml or .mxl) and try once more.", true);
    send({ status: "error" });
  }
}

function setZoom(next: number) {
  zoom = Math.min(2, Math.max(0.5, Math.round(next * 10) / 10));
  document.getElementById("zoom")!.textContent = `${Math.round(zoom * 100)}%`;
  if (!osmd) return;
  osmd.zoom = zoom;
  osmd.render();
  send({ status: "shown" });
}
document.getElementById("smaller")!.addEventListener("click", () => setZoom(zoom - 0.1));
document.getElementById("larger")!.addEventListener("click", () => setZoom(zoom + 0.1));

window.addEventListener("message", (event) => {
  // Only the app that embeds this page, and only the first app origin that writes to it.
  if (event.source !== window.parent || !allowed.has(event.origin)) return;
  if (host && event.origin !== host) return;
  const data = event.data as { type?: unknown; xml?: unknown };
  if (data?.type !== "lab-score" || typeof data.xml !== "string" || data.xml.length > MAX_CHARS) return;
  host = event.origin;
  void render(data.xml);
});
new ResizeObserver(() => send({ status: osmd ? "shown" : "waiting" })).observe(document.body);

// Say we're ready to each app origin; only the real parent's origin receives it.
for (const origin of allowed) window.parent.postMessage({ type: "lab-score-ready" }, origin);
