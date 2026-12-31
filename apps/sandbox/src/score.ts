import {
  createSheet,
  isolationFromKey,
  isolationKey,
  type SheetInfo,
  type SheetIsolation,
  type SheetVoice,
} from "@practice-lab/sdk/sheet";
import { postToParent } from "./parent-origin";

declare const __APP_ORIGINS__: string[];

/**
 * The score page: shows and plays a MusicXML file the musician chose (the SDK's sheet, drawn by
 * OpenSheetMusicDisplay). It lives on the sandbox site, away from the signed-in app, because the
 * file is outside data. The app sends the text once it hears "lab-score-ready"; the page answers
 * with "lab-score-state" (shown, or an error), its height, and where the playing cursor is, so the
 * app can size the frame and keep the cursor on screen.
 */
const MAX_CHARS = 50 * 1024 * 1024;
const allowed = new Set(__APP_ORIGINS__);
const params = new URLSearchParams(location.hash.slice(1));
const dark = params.get("theme") === "dark";
document.documentElement.dataset.theme = dark ? "dark" : "light";

const $ = <T extends HTMLElement = HTMLElement>(id: string) =>
  document.getElementById(id) as T;
const status = $("status");
const container = $("score");
let host: string | null = null;
let shown = false;

function send(message: Record<string, unknown>) {
  if (host)
    window.parent.postMessage(
      {
        type: "lab-score-state",
        status: shown ? "shown" : "waiting",
        ...message,
        height: document.documentElement.scrollHeight,
      },
      host,
    );
}

function show(text: string, error = false) {
  status.textContent = text;
  status.className = error ? "error" : "";
}

// ---------- sound: a small piano-like synth; this page loads no samples ----------
let audio: AudioContext | null = null;
let out: GainNode | null = null;
/** What sounds since the last silence(), which fades it out as one; a new one is made after that. */
let bus: GainNode | null = null;
const sounding = new Set<AudioScheduledSourceNode>();
function context() {
  if (!audio) {
    audio = new AudioContext({ latencyHint: "interactive" });
    out = audio.createGain();
    out.gain.value = 0.5;
    out.connect(audio.destination);
  }
  return audio;
}
/** A note's rise, and how long silence() takes to fade what sounds. */
const ATTACK = 0.008;
const HUSH = 0.02;
function tone(
  frequency: number,
  time: number,
  seconds: number,
  level: number,
  type: OscillatorType,
) {
  const ctx = context();
  if (!bus) {
    bus = ctx.createGain();
    bus.connect(out!);
  }
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.value = frequency;
  const end = time + Math.max(seconds, ATTACK);
  gain.gain.setValueAtTime(0, time);
  gain.gain.linearRampToValueAtTime(level, time + ATTACK);
  // It must end by `end`: a ramp still running then replaces the release, and the note hangs on.
  const fall = Math.min(1.2, seconds);
  if (fall > ATTACK)
    gain.gain.exponentialRampToValueAtTime(
      Math.max(0.0005, level * 0.25),
      time + fall,
    );
  gain.gain.setTargetAtTime(0, end, 0.06);
  osc.connect(gain).connect(bus);
  osc.start(time);
  osc.stop(end + 0.4);
  sounding.add(osc);
  osc.onended = () => {
    sounding.delete(osc);
    gain.disconnect();
  };
}
const voice: SheetVoice = {
  now: () => context().currentTime,
  note(midi, time, seconds) {
    const hz = 440 * 2 ** ((midi - 69) / 12);
    tone(hz, time, seconds, 0.22, "triangle");
    tone(hz * 2, time, Math.min(seconds, 0.4), 0.05, "sine");
  },
  click(time, accent) {
    tone(accent ? 1760 : 1320, time, 0.03, accent ? 0.3 : 0.2, "square");
  },
  jump: () => voice.silence?.(),
  silence() {
    if (!audio || !bus) return;
    const now = audio.currentTime;
    bus.gain.setTargetAtTime(0, now, HUSH / 5);
    bus = null;
    for (const node of sounding)
      try {
        node.stop(now + HUSH);
      } catch {
        /* already stopped */
      }
    sounding.clear();
  },
};

// ---------- the sheet and its controls ----------
const sheet = createSheet(container, {
  voice,
  onClef: (target) => isolate(target),
  ink: dark ? "#e9eaee" : "#1b1d22",
  cursor: dark ? "#5b8cff" : "#2f6bff",
  onMove(position, box) {
    $("where").textContent =
      `Bar ${position.bar}${position.pass ? ` · pass ${position.pass + 1}` : ""}${position.rate !== 1 ? ` · ${Math.round(position.rate * 100)}%` : ""}`;
    document.body.dataset.bar = String(position.bar);
    const bar = $("bar").offsetHeight;
    send({
      cursor: {
        top: box.top + container.offsetTop - bar,
        bottom: box.bottom + container.offsetTop,
      },
    });
  },
  onStop() {
    $("play").textContent = "Play";
    document.body.dataset.playing = "false";
    $("where").textContent = "";
  },
});

const from = $<HTMLInputElement>("from");
const to = $<HTMLInputElement>("to");
const speed = $<HTMLInputElement>("speed");

function playOptions() {
  return {
    from: Number(from.value) || 1,
    to: Number(to.value) || undefined,
    loop: $<HTMLInputElement>("loop").checked,
    countIn: $<HTMLInputElement>("count").checked ? 1 : 0,
    click: $<HTMLInputElement>("click").checked,
    rate: Number(speed.value) / 100,
    ramp: $<HTMLInputElement>("ramp").checked ? 0.05 : 0,
    rampTo: 1,
  };
}

async function start(countIn?: number) {
  await context().resume();
  sheet.markBars(null);
  await sheet.play({
    ...playOptions(),
    ...(countIn === undefined ? {} : { countIn }),
  });
  if (sheet.playing) {
    $("play").textContent = "Stop";
    document.body.dataset.playing = "true";
  }
}

$("play").addEventListener("click", () =>
  sheet.playing ? sheet.stop() : void start(),
);
// Changing a setting while it plays starts again with it.
for (const id of ["from", "to", "loop", "ramp", "count", "click"])
  $(id).addEventListener("change", () => {
    if (sheet.playing) void start();
  });
speed.addEventListener("input", () => {
  $("speed-label").textContent = `${speed.value}%`;
});
speed.addEventListener("change", () => {
  if (sheet.playing) void start();
});
document.addEventListener("keydown", (event) => {
  if (
    event.key !== " " ||
    (event.target as HTMLElement).closest("input, button, select")
  )
    return;
  event.preventDefault();
  if (sheet.playing) sheet.stop();
  else void start();
});

function setZoom(next: number) {
  sheet.zoom = next;
  $("zoom").textContent = `${Math.round(sheet.zoom * 100)}%`;
  send({});
}
$("smaller").addEventListener("click", () => setZoom(sheet.zoom - 0.1));
$("larger").addEventListener("click", () => setZoom(sheet.zoom + 0.1));

function showParts(names: string[]) {
  const list = $("parts");
  list.hidden = names.length < 2;
  list.replaceChildren(
    ...names.map((name, index) => {
      const label = document.createElement("label");
      const box = document.createElement("input");
      box.type = "checkbox";
      box.checked = true;
      box.addEventListener("change", () => sheet.mute(index, !box.checked));
      label.append(box, ` ${name}`);
      return label;
    }),
  );
}

// ---------- one stave on its own: press its clef (or its name); every part still plays ----------
const showList = $<HTMLSelectElement>("show");
const showAll = $<HTMLButtonElement>("show-all");

function isolate(target: SheetIsolation | null) {
  const shown = sheet.isolate(target);
  showAll.hidden = !shown;
  showList.value = isolationKey(shown);
  document.body.dataset.isolated = isolationKey(shown);
  document.body.dataset.staves = String(sheet.drawnStaves);
  send({});
}

function showStaves(info: SheetInfo) {
  const options = [new Option("All staves", "all")];
  info.parts.forEach((name, part) => {
    const own = info.staves.filter((stave) => stave.part === part);
    if (own.length > 1 && info.parts.length > 1)
      options.push(new Option(`${name} (both staves)`, String(part)));
    for (const stave of own)
      options.push(
        new Option(
          stave.name,
          own.length > 1 ? `${part}.${stave.staff}` : String(part),
        ),
      );
  });
  showList.replaceChildren(...options);
  $("show-group").hidden = info.staves.length < 2;
  showAll.hidden = true;
  showList.value = "all";
  document.body.dataset.isolated = "all";
  document.body.dataset.staves = String(sheet.drawnStaves);
}

showList.addEventListener("change", () =>
  isolate(isolationFromKey(showList.value)),
);
showAll.addEventListener("click", () => isolate(null));
// Pressing the music anywhere else: the playing goes to that bar, or Play starts from it.
container.addEventListener("click", (event) => {
  const bar = sheet.barAt(event.clientX, event.clientY)?.from;
  if (!bar) return;
  if (sheet.seek(bar)) return;
  from.value = String(bar);
  if (Number(to.value) < bar) to.value = to.max;
  if (sheet.playing) void start(0);
  else sheet.markBars(bar > 1 ? { from: bar, to: bar } : null);
});

async function render(xml: string) {
  show("Drawing the score…");
  try {
    const info = await sheet.load(xml);
    show("");
    shown = true;
    from.max = to.max = String(info.bars);
    from.value = "1";
    to.value = String(info.bars);
    $("tempo").textContent = `♩ = ${info.bpm}`;
    showParts(info.parts);
    showStaves(info);
    $("bar").hidden = false;
    send({ status: "shown", title: info.title });
  } catch {
    container.replaceChildren();
    show(
      "This file couldn't be drawn as a score. Export it again as MusicXML (.musicxml or .mxl) and try once more.",
      true,
    );
    send({ status: "error" });
  }
}

window.addEventListener("message", (event) => {
  // Only the app that embeds this page, and only the first app origin that writes to it.
  if (event.source !== window.parent || !allowed.has(event.origin)) return;
  if (host && event.origin !== host) return;
  const data = event.data as { type?: unknown; xml?: unknown };
  if (
    data?.type !== "lab-score" ||
    typeof data.xml !== "string" ||
    data.xml.length > MAX_CHARS
  )
    return;
  host = event.origin;
  void render(data.xml);
});
new ResizeObserver(() => send({})).observe(document.body);

// Say we're ready: to the parent's origin when the browser says which it is, else to each app origin
// (only the real parent's receives it; parent-origin.ts).
postToParent({ type: "lab-score-ready" }, allowed);
