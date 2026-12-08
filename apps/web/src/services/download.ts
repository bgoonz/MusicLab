/**
 * Save a Blob through the browser's download prompt, under a name the app chose. The link is only
 * released after a minute: Safari starts the download after the click returns.
 */
export function downloadBlob(
  name: string,
  blob: Blob,
  doc: Document = document,
  release: (url: string) => void = (url) =>
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000),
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
