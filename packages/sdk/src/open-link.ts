import {
  mayOpenLink,
  openableLink,
  type RequestMethod,
} from "@practice-lab/protocol";

/**
 * `lab.openLink(url)`: open a YouTube, TikTok or Instagram search, or one video, in a new tab
 * (in the phone apps, in that site's app when it's installed). Tools can't open
 * windows themselves, so the app does it, only right after a press in the tool (call it from a click
 * handler). Resolves true when the app opened it (a browser's pop-up blocker can still stop the tab),
 * false when it didn't (no press, or the app here can't). Keep showing the link too, to copy.
 */
export function createOpenLink(
  permissions: readonly string[],
  request: (method: RequestMethod, params?: unknown) => Promise<unknown>,
) {
  return async function openLink(url: string): Promise<boolean> {
    const link = openableLink(url);
    if (!link) {
      throw new TypeError(
        "lab.openLink opens only a YouTube, TikTok or Instagram search (youtube.com/results?search_query=…) or a video link.",
      );
    }
    if (!mayOpenLink(permissions, link.provider)) {
      throw new Error(
        `This tool needs "video"${link.provider === "youtube" ? ' or "youtube"' : ""} in its manifest permissions to use lab.openLink.`,
      );
    }
    return (await request("link.open", { url: link.url })) === true;
  };
}
