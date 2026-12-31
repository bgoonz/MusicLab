import { cutName } from "../files/cut-name";
import { encodeWav, type PcmSource } from "@practice-lab/sdk/wav";
import type { FileEntry, FileStore } from "../../files/store";
import { decodeAudio } from "./decode-audio";
import type { Take } from "./takes";
import type { StoredTake, TakeStore } from "./tool-takes";

/**
 * "Your saved recordings" (lab.media.offer open "saved", Song Studio 2): every recording the musician
 * keeps on this device, newest first, for the media player to open. Tool takes and looper loops
 * (tool-takes.ts), Audio Practice takes (takes.ts) and audio files in My files (files/). The list stays
 * in the app; the tool never sees it, only the player's state once one is opened.
 */

export interface SavedRecording {
  /** Unique across the three places ("tool:…", "practice:…", "file:…"). */
  id: string;
  name: string;
  /** Where it came from, in words: the tool's title (and "loop" for a looper's), Audio Practice, My files. */
  from: string;
  /** Its length in seconds; null when only playing it would tell (a file in My files). */
  seconds: number | null;
  /** When it was recorded or last written, in milliseconds. */
  createdAt: number;
  /** The sound as a file the player opens: a take from where its music starts, at its make-up gain. */
  file(): Promise<File>;
  /** Deletes it here, and resolves with what brings it back. Only where no other place has its Delete. */
  remove?(): Promise<() => Promise<void>>;
}

/** The `data` of a recording the media player kept (sandbox/media/recording/keep-recording.ts): in no tool's own list of takes. */
export const PLAYER_TAKE = { player: true };
const fromPlayer = (take: Pick<StoredTake, "data">) =>
  (take.data as { player?: boolean } | null)?.player === true;

/** Where My files stands for this list: listed, waiting for the browser's OK again, or not here. */
export type SavedFilesStatus = "ready" | "locked" | "none";

export interface SavedSources {
  toolTakes(): Promise<StoredTake[]>;
  /** Where a tool take is deleted and brought back; without it the list offers no Delete. */
  takeStore?: Pick<TakeStore, "put" | "delete">;
  practiceTakes(): Promise<Take[]>;
  /** My files' store when it can be read now, or why not. */
  files(): Promise<
    { status: "ready"; store: FileStore } | { status: "locked" | "none" }
  >;
  /** Turn a take's stored audio into a playable file (decode, trim, gain); tests pass their own. */
  render?: (blob: Blob, offset: number, gain: number) => Promise<Blob | null>;
}

/** Audio files My files may hold (video only where the player that asks can open it: `opens`, below). */
const AUDIO_FILE =
  /\.(mp3|m4a|aac|wav|ogg|oga|opus|flac|weba|webm|caf|aif|aiff)$/i;

export function isAudioName(name: string): boolean {
  return AUDIO_FILE.test(name);
}

/** The extension a stored recording's type gets, so the player and the browser know it. */
export function extensionFor(mime: string): string {
  const type = mime.split(";")[0]!.trim().toLowerCase();
  if (type.includes("wav")) return "wav";
  if (type.includes("mp4") || type.includes("m4a") || type.includes("aac"))
    return "m4a";
  if (type.includes("ogg")) return "ogg";
  if (type.includes("mpeg") || type.includes("mp3")) return "mp3";
  return "webm";
}

const safeName = (name: string) =>
  name.replace(/[\\/:\u0000-\u001f\u007f]/g, " ").trim() || "Recording";

/** Where a tool take came from: its tool, and whether a looper kept it as a loop (or one layer of one). */
export function takeSource(take: Pick<StoredTake, "tool" | "data">): string {
  const looper = (take.data as { looper?: { layer?: number | null } } | null)
    ?.looper;
  const tool = take.tool.trim() || "A tool";
  if (!looper) return tool;
  return looper.layer == null ? `${tool}, loop` : `${tool}, loop layer`;
}

/**
 * Decode a take, start it where its music starts (`offset`, after a count-in and the microphone's
 * delay) and play it at its make-up gain, as a WAV. Null when the browser can't decode it; the stored
 * file is opened as it is then.
 */
export async function renderTake(
  blob: Blob,
  offset: number,
  gain: number,
): Promise<Blob | null> {
  try {
    const buffer = await decodeAudio(blob.arrayBuffer());
    const from = Math.min(
      buffer.length,
      Math.max(0, Math.round(offset * buffer.sampleRate)),
    );
    const channels = Array.from({ length: buffer.numberOfChannels }, (_, i) => {
      const data = buffer.getChannelData(i).slice(from);
      if (gain !== 1) for (let j = 0; j < data.length; j++) data[j]! *= gain;
      return data;
    });
    const source: PcmSource = {
      numberOfChannels: channels.length,
      sampleRate: buffer.sampleRate,
      length: channels[0]?.length ?? 0,
      getChannelData: (channel) => channels[channel]!,
    };
    return new Blob([encodeWav(source)], { type: "audio/wav" });
  } catch {
    return null;
  }
}

function toolTake(
  take: StoredTake,
  render: NonNullable<SavedSources["render"]>,
  store?: SavedSources["takeStore"],
): SavedRecording {
  const name = take.name.trim() || "Take";
  return {
    id: `tool:${take.id}`,
    name,
    from: takeSource(take),
    seconds: take.duration,
    createdAt: take.createdAt,
    ...(store && fromPlayer(take)
      ? {
          async remove() {
            await store.delete(take.id);
            return () => store.put(take);
          },
        }
      : {}),
    async file() {
      const gain = take.gain ?? 1;
      const plain = take.offset <= 0.005 && gain === 1;
      const rendered = plain
        ? null
        : await render(take.blob, take.offset, gain);
      const blob = rendered ?? take.blob;
      return new File(
        [blob],
        `${safeName(name)}.${extensionFor(blob.type || take.mime)}`,
        {
          type: blob.type || take.mime,
          lastModified: take.createdAt,
        },
      );
    },
  };
}

function practiceTake(take: Take): SavedRecording {
  const name = cutName(take.note.trim().split("\n")[0]!, 60) || "Take";
  return {
    id: `practice:${take.id}`,
    name,
    from: "Audio Practice",
    seconds: take.duration,
    createdAt: take.createdAt,
    async file() {
      const type = take.blob.type || "audio/webm";
      return new File([take.blob], `${safeName(name)}.${extensionFor(type)}`, {
        type,
        lastModified: take.createdAt,
      });
    },
  };
}

function myFile(entry: FileEntry, store: FileStore): SavedRecording {
  return {
    id: `file:${[...entry.path, entry.name].join("/")}`,
    name: entry.name,
    from: entry.path.length
      ? `My files › ${entry.path.join(" › ")}`
      : "My files",
    seconds: null,
    createdAt: entry.modified,
    async file() {
      const blob = await store.read(entry);
      return new File([blob], entry.name, {
        type: blob.type,
        lastModified: entry.modified,
      });
    },
  };
}

/** Every saved recording, newest first. A place that can't be read is left out, and `unread` says that one was. */
export async function listSavedRecordings(
  sources: SavedSources,
  /** Which files in My files belong here: sound, or what the player that asks can open (videos too). */
  opens: (name: string) => boolean = isAudioName,
): Promise<{
  recordings: SavedRecording[];
  files: SavedFilesStatus;
  unread: boolean;
}> {
  let unread = false;
  function none<T>(): T[] {
    unread = true;
    return [];
  }
  const render = sources.render ?? renderTake;
  const [tool, practice, files] = await Promise.all([
    sources.toolTakes().catch(none<StoredTake>),
    sources.practiceTakes().catch(none<Take>),
    Promise.resolve()
      .then(() => sources.files())
      .catch((): { status: "ready"; store: FileStore } | { status: "none" } => {
        unread = true;
        return { status: "none" };
      }),
  ]);
  let entries: SavedRecording[] = [];
  if (files.status === "ready") {
    const store = files.store;
    entries = (await store.all().catch(none<FileEntry>))
      .filter((entry) => opens(entry.name))
      .map((entry) => myFile(entry, store));
  }
  const recordings = [
    ...tool.map((take) => toolTake(take, render, sources.takeStore)),
    ...practice.map(practiceTake),
    ...entries,
  ].sort((a, b) => b.createdAt - a.createdAt || a.name.localeCompare(b.name));
  return { recordings, files: files.status, unread };
}

/** The rows a search keeps: every word in the name or where it came from, ignoring case. */
export function searchRecordings(
  list: readonly SavedRecording[],
  query: string,
): SavedRecording[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [...list];
  return list.filter((item) => {
    const text = `${item.name} ${item.from}`.toLowerCase();
    return words.every((word) => text.includes(word));
  });
}

/** The device's own places: IndexedDB takes and My files (loaded only when the list is opened). */
export async function deviceSources(): Promise<SavedSources> {
  const [{ deviceTakeStore }, { allTakes }, location] = await Promise.all([
    import("./tool-takes"),
    import("./takes"),
    import("../../files/storage/location"),
  ]);
  return {
    toolTakes: () => deviceTakeStore.all(),
    takeStore: deviceTakeStore,
    practiceTakes: () => allTakes(),
    files: async () => {
      await location.loadFiles();
      const state = location.filesState();
      // "cloud": the browser's own folder, for Google Drive without a picked one.
      if (
        state.status === "ready" ||
        state.status === "app" ||
        state.status === "cloud"
      )
        return { status: "ready" as const, store: state.store };
      return {
        status:
          state.status === "locked" ? ("locked" as const) : ("none" as const),
      };
    },
  };
}
