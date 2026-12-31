import { liveCallInProgress } from "../../app/frame/live-dock";

/**
 * The site's headers allow the camera on the live-lesson pages only (firebase.json), and Chrome and Edge go by
 * the page they loaded, not by the address the app has moved to since. So arriving here from another page of the
 * site left the camera refused, and the lesson quietly had no picture. The lesson pages (LiveGate) load
 * themselves once for real then: the same address, with the router's state.
 */

/** Set in this tab before that load, and cleared once the camera is allowed: it can never go round. */
const TRIED = "practice-lab:live-page-loaded";

/** Whether to load the page again: the camera is refused here, no call would be hung up, and it wasn't tried yet. */
export const wantsPageLoad = (now: {
  cameraAllowed: boolean;
  inCall: boolean;
  tried: boolean;
}) => !now.cameraAllowed && !now.inCall && !now.tried;

/** What the loaded page may use. Browsers that don't say (Safari, Firefox) don't go by the header either. */
function cameraAllowed() {
  const page = document as Document & {
    featurePolicy?: { allowsFeature(name: string): boolean };
  };
  return page.featurePolicy?.allowsFeature("camera") !== false;
}

export function needsPageLoad(): boolean {
  try {
    return wantsPageLoad({
      cameraAllowed: cameraAllowed(),
      inCall: liveCallInProgress(),
      tried: sessionStorage.getItem(TRIED) !== null,
    });
  } catch {
    return false; // Without storage it couldn't be kept to once.
  }
}

export function loadPageAgain() {
  try {
    sessionStorage.setItem(TRIED, "1");
  } catch {
    return;
  }
  location.reload();
}

/** The camera is allowed on this page: a later visit from another page may load again. */
export function pageLoadSettled() {
  if (!cameraAllowed()) return;
  try {
    sessionStorage.removeItem(TRIED);
  } catch {
    // Nothing was kept.
  }
}
