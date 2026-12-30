import repoFiles, { builtFrom } from "virtual:practice-lab-repo-files";
import { linkTargets, type DocEntry, type DocsSource } from "./docs";

// Development only (/dev/admin?docs=real): the real docs/ folder, read straight from the repository,
// so the Docs viewer can be seen and screenshotted without a staff sign-in. Only DevAdminPage imports
// this, and only in development (App.tsx), so the docs never reach a production build.

const texts = import.meta.glob<string>("../../../../../docs/**/*.md", {
  query: "?raw",
  import: "default",
  eager: true,
});
const files = import.meta.glob<string>(
  "../../../../../docs/**/*.{png,jpg,jpeg,gif,webp,svg,pdf}",
  { query: "?url", import: "default", eager: true },
);

const repoPath = (path: string) => path.replace(/^(\.\.\/)+/, "");
const title = (path: string, text: string) =>
  /^#\s+(.+?)\s*#*\s*$/m.exec(text)?.[1]?.trim() ??
  path.slice(path.lastIndexOf("/") + 1);

const md = new Map(Object.entries(texts).map(([p, t]) => [repoPath(p), t]));
const bin = new Map(Object.entries(files).map(([p, u]) => [repoPath(p), u]));

export const realDocsSource: DocsSource = {
  list: async () =>
    [
      ...[...md].map(([path, text]): DocEntry => ({
        path,
        title: title(path, text),
        kind: "markdown",
        bytes: new TextEncoder().encode(text).length,
        links: linkTargets(text),
      })),
      ...[...bin].map(([path]): DocEntry => ({
        path,
        title: path.slice(path.lastIndexOf("/") + 1),
        kind: path.endsWith(".pdf") ? "pdf" : "image",
        bytes: 0,
      })),
    ].sort((a, b) => a.path.localeCompare(b.path)),
  text: async (path) => md.get(path) ?? "",
  repoFiles: async () => repoFiles,
  asOf: async () => builtFrom,
  file: async (path) => (await fetch(bin.get(path)!)).blob(),
};
