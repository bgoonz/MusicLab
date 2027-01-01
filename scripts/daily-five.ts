/**
 * The daily five (professional tool plan, rule 1) as public pages, and when each one counts as ready.
 * Used by the time-to-ready budget (measure-ready.ts) and the after-deploy check (golden-path.ts), so a
 * page added here is measured by both.
 */
import type { Frame } from "@playwright/test";

export interface DailyPage {
  /** Short name for command lines (--page) and the check's driver. */
  id:
    | "metronome"
    | "tuner"
    | "drone"
    | "play-along"
    | "video-loop"
    | "transcribe"
    | "looper";
  name: string;
  path: string;
  /**
   * The name of the tool's first action: the page is ready when that button is on screen and enabled. For
   * the metronome, play-along and Looper it is Play or Record; for the tools that start by choosing
   * something (a recording, a video) it is the button that does.
   */
  ready: RegExp;
}

export const DAILY_FIVE: readonly DailyPage[] = [
  {
    id: "metronome",
    name: "Standard Metronome",
    path: "/practice/online-metronome",
    ready: /^Play$/,
  },
  // Tuner and Drone, both modes (Chromatic Tuner and Intonation Drone until 12 December 2026). It opens on
  // the Tuner; the Drone is opened the way its old address now redirects.
  {
    id: "tuner",
    name: "Tuner and Drone, tuner",
    path: "/practice/chromatic-tuner",
    ready: /^Start listening$/,
  },
  {
    id: "drone",
    name: "Tuner and Drone, drone",
    // ?settings= is {"tool":"drone"}, as a shared settings link carries it (tool/settings/settings-link.ts).
    path: "/practice/chromatic-tuner?settings=eyJ0b29sIjoiZHJvbmUifQ",
    ready: /^Start drone$/,
  },
  {
    id: "play-along",
    name: "Chord Play-Along",
    path: "/practice/chord-progression-play-along",
    ready: /^Play$/,
  },
  // Loop a Passage, both modes (Video Loop Practice and Transcribe by Ear until 12 December 2026). A
  // fresh visitor opens Online video; My recording is opened the way its old address now redirects.
  {
    id: "video-loop",
    name: "Loop a Passage, online video",
    path: "/practice/loop-tiktok-instagram-video",
    ready: /^Search YouTube$/,
  },
  {
    id: "transcribe",
    name: "Loop a Passage, my recording",
    // ?settings= is {"source":"recording"}, as a shared settings link carries it (tool/settings/settings-link.ts).
    path: "/practice/loop-tiktok-instagram-video?settings=eyJzb3VyY2UiOiJyZWNvcmRpbmcifQ",
    ready: /^Open a recording$/,
  },
  {
    id: "looper",
    name: "Looper Pedal",
    path: "/practice/online-looper-pedal",
    ready: /^Record$/,
  },
];

/**
 * Waits in the tool frame for a shown, enabled button with that name, and answers when it appeared on the
 * machine's clock (performance.timeOrigin + now, in ms), or null when it never did.
 */
export function readyAt(
  frame: Frame,
  ready: RegExp,
  timeout: number,
): Promise<number | null> {
  return frame
    .waitForFunction(
      (source) => {
        const name = new RegExp(source);
        const shown = [...document.querySelectorAll("button")].filter(
          (b) =>
            name.test(
              (b.getAttribute("aria-label") || b.textContent || "").trim(),
            ) &&
            !b.disabled &&
            b.getBoundingClientRect().width > 0 &&
            b.getBoundingClientRect().height > 0,
        );
        return shown.length > 0
          ? performance.timeOrigin + performance.now()
          : false;
      },
      ready.source,
      { polling: "raf", timeout },
    )
    .then((handle) => handle.jsonValue() as Promise<number>)
    .catch(() => null);
}
