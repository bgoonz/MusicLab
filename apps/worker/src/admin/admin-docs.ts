import type { ContextDoc } from "./admin-context";

// The admin chat's docs, bundled into the Worker by Vite at build time (like sources.ts), so the
// chat knows the code as of the last Worker deploy. Most important first: if the bundle grows past
// its budget, the last ones are left out. Never add `.env`, `.dev.vars` or anything with secrets.
import handoff from "../../../../HANDOFF.md?raw";
import rules from "../../../../docs/rules.md?raw";
import setup from "../../../../docs/setup.md?raw";
import docsIndex from "../../../../docs/README.md?raw";
import credits from "../../../../docs/features/app/credits.md?raw";
import liveLessons from "../../../../docs/features/app/live-lessons.md?raw";
import search from "../../../../docs/features/operations/search-and-indexing.md?raw";
import sandboxSecurity from "../../../../docs/security/sandbox-security.md?raw";
import services from "../../../web/src/admin/system/services.ts?raw";
import wrangler from "../../wrangler.toml?raw";
import settings from "../settings.ts?raw";
import firebase from "../../../../firebase.json?raw";
import reference from "../../../../packages/sdk/REFERENCE.md?raw";
import proposals from "../../../../docs/proposals/README.md?raw";
import readme from "../../../../README.md?raw";
import firestoreRules from "../../../../firestore.rules?raw";

const architecture = import.meta.glob<string>(
  "../../../../docs/code-architecture/*.md",
  { query: "?raw", import: "default", eager: true },
);

const repoPath = (path: string) => path.replace(/^(\.\.\/)+/, "");

export const adminDocs: ContextDoc[] = [
  // What's live, unfinished and next. The gotchas stay out: they're per area and long, and leaving them
  // out keeps rules.md and the architecture chapters inside the budget.
  { path: "HANDOFF.md", text: handoff },
  { path: "docs/rules.md", text: rules },
  ...Object.entries(architecture)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([path, text]): ContextDoc => ({ path: repoPath(path), text })),
  { path: "docs/features/app/credits.md", text: credits },
  { path: "apps/web/src/admin/system/services.ts", text: services },
  // Small config files before the long feature docs, so a growing doc can't push them out.
  { path: "apps/worker/wrangler.toml", text: wrangler },
  { path: "apps/worker/src/settings.ts", text: settings },
  { path: "firebase.json", text: firebase },
  { path: "firestore.rules", text: firestoreRules },
  { path: "docs/features/app/live-lessons.md", text: liveLessons },
  { path: "docs/security/sandbox-security.md", text: sandboxSecurity },
  { path: "docs/features/operations/search-and-indexing.md", text: search },
  { path: "docs/setup.md", text: setup },
  { path: "docs/README.md", text: docsIndex },
  { path: "packages/sdk/REFERENCE.md", text: reference, mode: "outline" },
  { path: "docs/proposals/README.md", text: proposals },
  { path: "README.md", text: readme },
];
