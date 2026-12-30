import type { SaveHint } from "../layout";

/** A file that was just downloaded, still in memory. */
export interface Downloaded {
  name: string;
  blob: Blob;
  hint?: SaveHint;
}

let offer: ((file: Downloaded) => boolean) | null = null;

/** Set by sync/drive-files.ts while it runs: whether it offers to connect a cloud for this file. */
export function setDownloadOffer(to: typeof offer) {
  offer = to;
}

/** After a plain download, in the click, without loading any of the Drive code. True when an offer comes. */
export const offerAfterDownload = (file: Downloaded): boolean =>
  offer?.(file) ?? false;

/** The browser didn't allow the new tab. Nothing happened, and the same button can be pressed again. */
export class TabBlocked extends Error {}
