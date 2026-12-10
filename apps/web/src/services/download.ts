import { IS_NATIVE } from "../platform";

/**
 * Save a Blob through the browser's download prompt, under a name the app chose. The link is only
 * released after a minute: Safari starts the download after the click returns.
 *
 * In the iOS and Android app a `blob:` download link does nothing (the web view hands it to the system,
 * which can't open it), so the app's build opens the share sheet instead (native/save-file.ts), where
 * the musician picks Save to Files, AirDrop or another app.
 */
export function downloadBlob(
  name: string,
  blob: Blob,
  doc: Document = document,
  release: (url: string) => void = (url) =>
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000),
  native: boolean = IS_NATIVE,
) {
  const viaLink = () => clickDownloadLink(name, blob, doc, release);
  if (!native) {
    viaLink();
    return;
  }
  void import("../native/save-file")
    .then(({ shareFile }) => shareFile(name, blob, viaLink))
    .catch((error: unknown) => {
      // Rare (out of space, a file over 512 MB): say so rather than lose the file silently.
      window.alert(
        `${name} couldn't be saved. ${error instanceof Error ? error.message : ""}`.trim(),
      );
    });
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
