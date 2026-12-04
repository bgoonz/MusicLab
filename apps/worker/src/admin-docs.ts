import type { ContextDoc } from "./admin-context";

// The admin chat's docs, bundled into the Worker by Vite at build time (like sources.ts), so the
// chat knows the code as of the last Worker deploy. Most important first: if the bundle grows past
// its budget, the last ones are left out. Never add `.env`, `.dev.vars` or anything with secrets.
import handoff from "../../../docs/session-handoff.md?raw";
import setup from "../../../docs/handoff.md?raw";
import docsIndex from "../../../docs/README.md?raw";
import credits from "../../../docs/features/credits.md?raw";
import liveLessons from "../../../docs/features/live-lessons.md?raw";
import search from "../../../docs/features/search-and-indexing.md?raw";
import sandboxSecurity from "../../../docs/security/sandbox-security.md?raw";
import services from "../../web/src/admin/services.ts?raw";
import wrangler from "../wrangler.toml?raw";
import firebase from "../../../firebase.json?raw";
import reference from "../../../packages/sdk/REFERENCE.md?raw";
import roadmap from "../../../docs/roadmap.md?raw";
import readme from "../../../README.md?raw";
import firestoreRules from "../../../firestore.rules?raw";

const architecture = import.meta.glob<string>("../../../docs/code-architecture/*.md", { query: "?raw", import: "default", eager: true });

const repoPath = (path: string) => path.replace(/^(\.\.\/)+/, "");

export const adminDocs: ContextDoc[] = [
  { path: "docs/session-handoff.md", text: handoff, mode: "sections", sections: ["Current state", "In flight", "Open tasks", "Decisions and gotchas", "Working rules"] },
  ...Object.entries(architecture).sort(([a], [b]) => a.localeCompare(b)).map(([path, text]): ContextDoc => ({ path: repoPath(path), text })),
  { path: "docs/features/credits.md", text: credits },
  { path: "docs/features/live-lessons.md", text: liveLessons },
  { path: "apps/web/src/admin/services.ts", text: services },
  { path: "apps/worker/wrangler.toml", text: wrangler },
  { path: "docs/security/sandbox-security.md", text: sandboxSecurity },
  { path: "docs/features/search-and-indexing.md", text: search },
  { path: "firebase.json", text: firebase },
  { path: "docs/handoff.md", text: setup },
  { path: "docs/README.md", text: docsIndex },
  { path: "packages/sdk/REFERENCE.md", text: reference, mode: "outline" },
  { path: "docs/roadmap.md", text: roadmap, mode: "outline" },
  { path: "README.md", text: readme },
  { path: "firestore.rules", text: firestoreRules },
];
