import { IS_NATIVE } from "../../platform";
import { showNotice } from "../../app/interaction/undo";
import { t } from "../../i18n";
import { announce } from "../../files/saving/announce";
import { countDownloadForTip, savesToMyFiles } from "../../files/flags";
import type { SaveHint } from "../../files/layout";
import { offerAfterDownload } from "../../files/saving/offer";

/**
 * Every save in Practice Lab goes through here (docs/plans/my-files.md). Where it goes:
 *
 * - **My files**, when there is one: the phone app's own folder, or the folder the musician picked on the
 *   website, or the browser's own folder once Google Drive is connected. The file lands in its folder (files/layout.ts, from `hint` or its type) and a toast says where.
 * - Otherwise **a download** on the website, under the name the app chose. The link is only released after
 *   a minute: Safari starts the download after the click returns.
 * - Otherwise, in the app, **the share sheet** (native/save-file.ts): a `blob:` link does nothing in its web
 *   view. Where neither plugin is in the app it falls back to the link.
 *
 * A save My files couldn't take (the folder was moved, the disk is full) is downloaded instead and the
 * toast says why, so a file is never lost silently.
 */
export interface SaveOptions {
  /** Which folder of My files: the top folder and the folder inside it (usually the tool's title). */
  hint?: SaveHint;
  doc?: Document;
  release?: (url: string) => void;
  native?: boolean;
}

export function downloadBlob(
  name: string,
  blob: Blob,
  options: SaveOptions = {},
) {
  const {
    hint,
    doc = document,
    release = (url) =>
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000),
    native = IS_NATIVE,
  } = options;
  const viaLink = () => clickDownloadLink(name, blob, doc, release);
  // The website with no folder picked: the download it always was, right in the click.
  if (!native && !savesToMyFiles()) {
    viaLink();
    if (!offerAfterDownload({ name, blob, hint }) && countDownloadForTip())
      announce({ type: "tip", name });
    return;
  }
  void (async () => {
    try {
      const { saveToMyFiles } = await import("../../files/saving/save");
      if (await saveToMyFiles(name, blob, hint, native)) return;
    } catch (error) {
      announce({
        type: "failed",
        name,
        reason: error instanceof Error ? error.message : "",
      });
    }
    if (!native) {
      viaLink();
      return;
    }
    try {
      const { shareFile } = await import("../../native/save-file");
      await shareFile(name, blob, viaLink);
    } catch (error) {
      // Rare (out of space, a file over 512 MB): say so rather than lose the file silently.
      showNotice(
        t("{name} couldn't be saved.", { name }) +
          (error instanceof Error && error.message ? ` ${error.message}` : ""),
      );
    }
  })();
}

/**
 * Always a download, never My files: "Download a copy" of a file already in My files on the website, which
 * would otherwise be saved straight back into the same folder.
 */
export function downloadCopy(
  name: string,
  blob: Blob,
  doc: Document = document,
) {
  clickDownloadLink(name, blob, doc, (url) =>
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000),
  );
}

function clickDownloadLink(
  name: string,
  blob: Blob,
  doc: Document,
  release: (url: string) => void,
) {
  const url = URL.createObjectURL(blob);
  const link = doc.createElement("a");
  link.href = url;
  link.download = name;
  link.rel = "noopener";
  link.style.display = "none";
  doc.body.appendChild(link);
  link.click();
  link.remove();
  release(url);
}
