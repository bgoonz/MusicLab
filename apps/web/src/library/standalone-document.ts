import {
  embedToolSource,
  serializeToolFile,
  type Tool,
} from "@practice-lab/protocol";

/**
 * The downloaded file is the tool, sitting on the site's page the way the tool stage does.
 * The SDK stylesheet comes after the page stylesheet, so controls keep the look they have in the app.
 * A last rule puts that tool page on the site's paper background.
 */
const FRAME_CSS = `
html { background: var(--bg); }
body {
  border: 1px solid var(--line);
  border-radius: 20px;
  box-shadow: var(--shadow);
  margin-top: 24px;
  margin-bottom: 24px;
}
`;

function escapeText(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

/** A single HTML file: site styles, SDK styles, the original tool, and the player that runs it. */
export function standaloneToolDocument(
  tool: Tool,
  runtime: string,
  styles: { page: string; sdk: string },
): string {
  const title = escapeText(tool.manifest.title);
  const source = embedToolSource(serializeToolFile(tool));
  const player = runtime.replace(/<\/script/gi, "<\\/script");
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<script>document.documentElement.dataset.theme=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"</script>
<style id="lab-page">
${styles.page}
</style>
<style id="lab-base">
${styles.sdk}
${FRAME_CSS}
</style>
</head>
<body>
<script type="application/lab-tool">
${source}
</script>
<script>
${player}
</script>
</body>
</html>
`;
}
