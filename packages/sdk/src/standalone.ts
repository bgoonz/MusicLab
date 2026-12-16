// Player for a tool file someone exported from Practice Lab and opened on its own.
// The site's sandbox does this job inside the app. Here there is no host window, so storage
// stays in this browser and saving a file downloads it. Microphone, video and recording still
// need the app.
import {
  LIMITS,
  LinkOpenRequestSchema,
  MemoryRequestSchema,
  mayOpenLink,
  openableLink,
  handleMemoryRequest,
  jsonByteLength,
  parseToolFile,
  prepareExport,
  type RequestMethod,
  type Tool,
} from "@practice-lab/protocol";
import { createStandaloneMemory } from "./standalone-memory";
import { installLab } from "./index";

const STORAGE_PREFIX = "practice-lab:exported-tool:";

function downloadBytes(name: string, bytes: Uint8Array, mime: string) {
  const url = URL.createObjectURL(new Blob([bytes.slice()], { type: mime }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** Scripts parsed by DOMParser are inert; recreate them so they execute, in document order. */
function activateScripts(root: Node) {
  const scripts =
    root instanceof HTMLScriptElement
      ? [root]
      : root instanceof Element
        ? [...root.querySelectorAll("script")]
        : [];
  for (const inert of scripts) {
    const live = document.createElement("script");
    for (const attribute of inert.attributes)
      live.setAttribute(attribute.name, attribute.value);
    live.textContent = inert.textContent;
    inert.replaceWith(live);
  }
}

function applyTheme() {
  const dark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  document.documentElement.style.colorScheme = dark ? "dark" : "light";
}

function fail(error: unknown) {
  const message =
    error instanceof Error ? error.message : "This tool didn't start.";
  const note = document.createElement("p");
  note.textContent = message;
  document.body.prepend(note);
}

/** Read the embedded tool, install lab, and run the tool's own page. */
export function bootDownloadedTool() {
  const holder = document.querySelector('script[type="application/lab-tool"]');
  if (!holder?.textContent) return;
  let tool: Tool;
  try {
    const source = (holder.textContent ?? "").replace(
      /<\\\/script/gi,
      "</script",
    );
    tool = parseToolFile(source);
  } catch (error) {
    fail(error);
    return;
  }

  applyTheme();
  window
    .matchMedia("(prefers-color-scheme: dark)")
    .addEventListener("change", applyTheme);
  document.title = tool.manifest.title;
  const storageKey = STORAGE_PREFIX + tool.manifest.id;
  const memory = createStandaloneMemory();

  installLab({
    manifest: tool.manifest,
    // A browser: headset and lock-screen Play and Stop (remote.ts).
    mediaSession: true,
    onInput() {},
    async request(method: RequestMethod, params?: unknown) {
      if (method === "storage.load") {
        const raw = localStorage.getItem(storageKey);
        if (!raw) return null;
        try {
          return JSON.parse(raw) as unknown;
        } catch {
          return null;
        }
      }
      if (method === "storage.carried") return {};
      if (method === "tool.open") return false;
      if (method === "storage.save") {
        const value = params ?? null;
        if (jsonByteLength(value) > LIMITS.stateBytes) {
          throw new Error(
            `Saved data must be at most ${LIMITS.stateBytes} bytes.`,
          );
        }
        localStorage.setItem(storageKey, JSON.stringify(value));
        return null;
      }
      if (method === "file.export") {
        if (!tool.manifest.permissions.includes("export")) {
          throw new Error(
            'This tool needs "export" in its manifest permissions to save files.',
          );
        }
        const prepared = prepareExport(params);
        if (!prepared.ok) throw new Error(prepared.error);
        downloadBytes(
          prepared.file.name,
          prepared.file.bytes,
          prepared.file.mime,
        );
        return { saved: true, name: prepared.file.name };
      }
      if (method === "memory") {
        const parsed = MemoryRequestSchema.safeParse(params);
        if (!parsed.success)
          throw new Error(
            `Invalid lab.memory request: ${parsed.error.issues[0]?.message ?? "unknown"}`,
          );
        return handleMemoryRequest(memory, tool.manifest.id, parsed.data);
      }
      // A saved tool file is already the whole page; there is no app around it to cover.
      if (method === "view") return false;
      // A saved tool file runs as its own page: it opens the (already checked) link itself.
      if (method === "link.open") {
        const link = openableLink(LinkOpenRequestSchema.parse(params).url);
        if (!link || !mayOpenLink(tool.manifest.permissions, link.provider))
          return false;
        window.open(link.url, "_blank", "noopener,noreferrer");
        return true;
      }
      throw new Error("Open this tool in Practice Lab to use that.");
    },
  });

  const parsed = new DOMParser().parseFromString(tool.html, "text/html");
  for (const node of [...parsed.head.childNodes, ...parsed.body.childNodes]) {
    const imported = document.importNode(node, true);
    document.body.appendChild(imported);
    try {
      activateScripts(imported);
    } catch (error) {
      fail(error);
    }
  }
}

bootDownloadedTool();
