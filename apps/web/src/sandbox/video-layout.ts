/**
 * Where the video panel goes and how big its player is (VideoPanel.tsx). The player page on the sandbox
 * origin shows the video with its Practice playback controls under it, so its height is the video's
 * (kept at the provider's shape) plus room for those controls.
 */

/** The narrowest the tool may get beside the video; below this the video goes above the tool. */
export const TOOL_MIN_WIDTH = 360;
/** The narrowest the player itself gets (and the slider's lowest setting). */
export const PLAYER_MIN_WIDTH = 320;
/** The panel's padding on each side (--space-2). */
export const PANEL_PADDING = 8;
/** Full page: the panel's bar (Exit full page) above the player. */
export const FULL_PAGE_BAR = 56;
/** Full page: the markers row under the player. */
const MARKERS_ROW = 40;
/** The widest a portrait (TikTok, Instagram) video gets; wider only adds empty space beside it. */
const PORTRAIT_MAX_WIDTH = 420;
/** The video never gets shorter than this, even on a short window (the page scrolls instead). */
const VIDEO_MIN_HEIGHT = 180;

/**
 * The player page's controls under the video (the Practice playback box, 2 to 5 rows as it wraps)
 * and its margins, measured in the YouTube player page in Chromium (9 December 2026: 132px from 560px
 * wide, 159 at 520, 208 to 211 from 360 to 480, 236 at 320). A compact player (the passage row
 * collapsed, one play row) is shorter: about 148px from 400px wide, 176 below that
 * (the play row wraps, and the status line is included).
 */
export function controlsHeight(playerWidth: number, compact = false) {
  if (compact) return playerWidth >= 400 ? 148 : 176;
  if (playerWidth >= 560) return 136;
  if (playerWidth >= 520) return 164;
  if (playerWidth >= 360) return 214;
  if (playerWidth >= 320) return 240;
  return 280;
}

export type VideoLayout = {
  /** Beside the tool (true) or above it (false). Always false in full page. */
  side: boolean;
  /** The panel's own width beside the tool, padding included. */
  panelWidth: number;
  /** The player frame's size. */
  playerWidth: number;
  playerHeight: number;
  /**
   * Phone, stacked: the player page collapses Start and end, so the tool's own controls stay
   * on the first screen. Full page and a player beside the tool stay expanded.
   */
  compact: boolean;
};

/**
 * @param frame the tool frame's width (or, in full page, the window's)
 * @param viewport the window's height: the video plus its controls fit in it where they can
 * @param size the Player size slider, 0 to 100
 * @param window the window's width; a narrow tool frame in a wide window (a computer) stays expanded
 */
export function videoLayout({
  frame,
  viewport,
  size,
  portrait = false,
  fullPage = false,
  window: windowWidth,
}: {
  frame: number;
  viewport: number;
  size: number;
  window?: number;
  portrait?: boolean;
  fullPage?: boolean;
}): VideoLayout {
  const place = (compact: boolean): VideoLayout => {
    const room = Math.max(0, frame - 2 * PANEL_PADDING);
    // The slider runs from the smallest player to the whole width; full page always takes the whole width.
    const wanted = fullPage
      ? room
      : Math.min(
          room,
          PLAYER_MIN_WIDTH +
            (Math.max(0, room - PLAYER_MIN_WIDTH) *
              Math.min(100, Math.max(0, size))) /
              100,
        );
    // Short windows: keep the video and its controls on screen. Full page also keeps its bar above and
    // the markers row (Add marker, about 40px) below in view, with the gaps between them.
    const reserved = fullPage
      ? FULL_PAGE_BAR + 3 * PANEL_PADDING + MARKERS_ROW
      : 120;
    const tallest = Math.max(
      VIDEO_MIN_HEIGHT,
      viewport - reserved - controlsHeight(wanted, compact),
    );
    const shape = portrait ? 16 / 9 : 9 / 16;
    const videoWidth = Math.min(
      wanted,
      tallest / shape,
      portrait ? PORTRAIT_MAX_WIDTH : Infinity,
    );
    // A portrait video's player is no wider than the video, unless the controls need more room.
    const playerWidth = Math.round(
      portrait
        ? Math.min(wanted, Math.max(videoWidth, PLAYER_MIN_WIDTH))
        : videoWidth,
    );
    const playerHeight = Math.round(
      videoWidth * shape + controlsHeight(playerWidth, compact),
    );
    const panelWidth = playerWidth + 2 * PANEL_PADDING;
    return {
      side: !fullPage && frame - panelWidth >= TOOL_MIN_WIDTH,
      panelWidth,
      playerWidth,
      playerHeight,
      compact,
    };
  };
  const expanded = place(false);
  // A phone with the video stacked: collapse the passage row. A wide window keeps it, even when
  // the slider has stacked the video, and full page always shows every control.
  const narrow = (width: number) => width > 0 && width <= 720;
  const compact =
    !fullPage &&
    !expanded.side &&
    narrow(frame) &&
    narrow(windowWidth ?? frame);
  return compact ? place(true) : expanded;
}
