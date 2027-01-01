import { cutName } from "./cut-name";
import type { ZipBlobEntry } from "../../library/export/zip";
import { toDateKey } from "../practice/calendar/calendar";
import type { MemoryFileStore, MemoryRepository } from "../tools/memory";
import {
  extensionFor,
  finishedRecordings,
  recordingBlob,
} from "../lessons/recordings";
import {
  allLoops,
  allTakes,
  type SavedLoop,
  type Take,
} from "../recordings/takes";
import { deviceTakeStore, type TakeStore } from "../recordings/tool-takes";
import type { ToolRepository } from "../tools/tools";

/**
 * The files Practice Lab keeps on this device, which the JSON export can't carry: files tools kept
 * with lab.memory (this person's), takes recorded in tools, the retired Audio page's takes and saved
 * sections, and finished lesson recordings. Settings → Your data downloads them as one zip; import doesn't read it back.
 */
export interface DeviceFile extends ZipBlobEntry {
  size: number;
}

export interface DeviceFileSources {
  memory?: MemoryRepository;
  memoryFiles?: MemoryFileStore;
  tools: Pick<ToolRepository, "get">;
  toolTakes?: TakeStore;
  audioTakes?: () => Promise<
    (Pick<Take, "id" | "createdAt" | "blob"> & Partial<Take>)[]
  >;
  audioLoops?: () => Promise<SavedLoop[]>;
  recordings?: () => Promise<
    { id: string; title: string; mimeType: string; bytes: number }[]
  >;
  recording?: (id: string) => Promise<Blob | null>;
}

const UNSAFE = /[\\/:*?"<>|\u0000-\u001f]+/g;

/** A name that's safe as a file or folder name on Windows, macOS and Linux. */
function safe(text: string, fallback: string) {
  const name = cutName(
    text.replace(UNSAFE, " ").replace(/\s+/g, " ").trim().replace(/^\.+/, ""),
    80,
  ).trim();
  return name || fallback;
}

/** "name.ext", "name (2).ext"… so no two files in the zip share a path. */
function unique(used: Set<string>, folder: string, base: string, ext: string) {
  const dot = ext ? `.${ext}` : "";
  let path = `${folder}/${base}${dot}`;
  for (let n = 2; used.has(path.toLowerCase()); n++)
    path = `${folder}/${base} (${n})${dot}`;
  used.add(path.toLowerCase());
  return path;
}

/** The extension an audio or video type is saved with. */
export function audioExtension(type: string) {
  const t = type.toLowerCase();
  if (t.includes("wav")) return "wav";
  if (t.includes("ogg")) return "ogg";
  if (t.includes("mpeg") || t.includes("mp3")) return "mp3";
  if (t.includes("webm")) return "webm";
  if (t.includes("mp4") || t.includes("aac"))
    return t.startsWith("video") ? "mp4" : "m4a";
  return "bin";
}

const day = (time: number) => toDateKey(new Date(time));

/** A list that goes with the retired Audio page's takes. */
function jsonFile(name: string, list: object[]): DeviceFile {
  const blob = new Blob([JSON.stringify(list, null, 2)], {
    type: "application/json",
  });
  return { path: `Audio page takes/${name}.json`, size: blob.size, blob };
}

/** Every file to download, with its place in the zip; nothing is read until the zip asks for it. */
export async function deviceFiles(
  sources: DeviceFileSources,
): Promise<DeviceFile[]> {
  const files: DeviceFile[] = [];
  const used = new Set<string>();
  const {
    memory,
    memoryFiles,
    tools,
    toolTakes = deviceTakeStore,
    audioTakes = allTakes,
    audioLoops = allLoops,
    recordings = finishedRecordings,
    recording = recordingBlob,
  } = sources;

  if (memory && memoryFiles) {
    const here = new Set((await memoryFiles.list()).map((info) => info.id));
    const deleted = new Map<string, boolean>();
    for (const item of await memory.list()) {
      if (!item.file || !here.has(item.id)) continue;
      if (!deleted.has(item.tool))
        deleted.set(
          item.tool,
          Boolean(
            (await tools.get(item.tool, { includeDeleted: true }))?.deletedAt,
          ),
        );
      if (deleted.get(item.tool)) continue;
      const { name, type, size } = item.file;
      const dot = name.lastIndexOf(".");
      const ext = dot > 0 ? safe(name.slice(dot + 1), "") : "";
      const base = safe(dot > 0 ? name.slice(0, dot) : name, item.name);
      const id = item.id;
      files.push({
        path: unique(
          used,
          `Kept by tools/${safe(item.tool, "Tool")}`,
          base,
          ext,
        ),
        size,
        blob: async () => {
          const bytes = await memoryFiles.read(id);
          return new Blob(bytes ? [bytes as BlobPart] : [], { type });
        },
      });
    }
  }

  for (const take of await toolTakes.all()) {
    files.push({
      path: unique(
        used,
        `Takes/${safe(take.tool, "Tool")}`,
        safe(take.name, `Take ${day(take.createdAt)}`),
        audioExtension(take.mime || take.blob.type),
      ),
      size: take.blob.size,
      blob: take.blob,
    });
  }

  // The Audio page is gone, so what it showed beside each take (its song, place, speed and note) and the
  // saved sections go in two lists next to the takes.
  const about: object[] = [];
  for (const take of await audioTakes()) {
    const path = unique(
      used,
      "Audio page takes",
      `Take ${day(take.createdAt)}`,
      audioExtension(take.blob.type),
    );
    files.push({ path, size: take.blob.size, blob: take.blob });
    if (take.fileKey)
      about.push({
        take: path.split("/")[1],
        file: take.fileKey.split("::")[0],
        startSeconds: take.refStart,
        speed: take.rate,
        note: take.note,
      });
  }
  if (about.length) files.push(jsonFile("About the takes", about));

  const loops = await audioLoops();
  if (loops.length) {
    const sections = loops.map((loop) => ({
      file: loop.fileKey.split("::")[0],
      name: loop.name,
      startSeconds: loop.start,
      endSeconds: loop.end,
      speed: loop.rate,
      note: loop.note,
    }));
    files.push(jsonFile("Saved sections", sections));
  }

  for (const info of await recordings()) {
    const id = info.id;
    files.push({
      path: unique(
        used,
        "Lesson recordings",
        safe(info.title, "Lesson"),
        extensionFor(info.mimeType),
      ),
      size: info.bytes,
      blob: async () => (await recording(id)) ?? new Blob([]),
    });
  }
  return files;
}
