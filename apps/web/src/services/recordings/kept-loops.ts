import { keptDatabase } from "../kept-database";

/**
 * The Looper's loop as it stands, kept on this device (IndexedDB) after every layer, so that leaving the page, a
 * reload or a closed tab doesn't lose it: it is there again, stopped, when the tool opens. One loop for each tool and
 * person, so that the next person on a shared computer isn't given it. Clearing the loop takes it from here too.
 */
export interface KeptLayer {
  id: string;
  /** Counts up when the layer's sound changes (cleaned after it was recorded): the same number, the same sound. */
  rev: number;
  data: Float32Array;
  /** The sample rate `data` is counted in. */
  rate: number;
  muted: boolean;
  volume: number;
  inputPeak?: number;
}
export interface KeptLoop {
  frames: number;
  bars: number | null;
  bpm: number | null;
  beatsPerBar: number | null;
  speed: 0.5 | 1;
  reverse: boolean;
  volume: number;
  layers: KeptLayer[];
}

/** Where a looper keeps its loop. Both reject when the device can't. */
export interface LoopKeeper {
  load(): Promise<KeptLoop | null>;
  /** Null: there is no loop any more. */
  save(loop: KeptLoop | null): Promise<void>;
}

/** A loop without its sound; each layer's sound is stored apart, so a changed volume doesn't write it all again. */
interface StoredLoop extends Omit<KeptLoop, "layers"> {
  layers: Omit<KeptLayer, "data">[];
}

const database = keptDatabase("practice-lab-loops", 1, {
  upgrade(db) {
    db.createObjectStore("loops");
    db.createObjectStore("sounds");
  },
});

/** Both stores' keys for one person's loop in one tool; the sounds' have the layer and its `rev` behind it. */
const loopKey = (uid: string, tool: string) => [uid, tool];
const soundKey = (key: string[], layer: Pick<KeptLayer, "id" | "rev">) => [
  ...key,
  layer.id,
  layer.rev,
];
/** Everything whose key begins with `start`: an array sorts after every text and number. */
const under = (start: string[]) => IDBKeyRange.bound(start, [...start, []]);

/** One after the other, also from two pages of the app in a row: the tool opened again reads what the last one wrote. */
let last: Promise<unknown> = Promise.resolve();
function inTurn<T>(work: () => Promise<T>): Promise<T> {
  const mine = last.then(work, work);
  last = mine.catch(() => {});
  return mine;
}

async function read(key: string[]): Promise<KeptLoop | null> {
  const tx = (await database()).transaction(["loops", "sounds"]);
  const loop = (await tx.objectStore("loops").get(key)) as
    | StoredLoop
    | undefined;
  if (!loop) return null;
  const layers: KeptLayer[] = [];
  for (const layer of loop.layers) {
    const data = (await tx.objectStore("sounds").get(soundKey(key, layer))) as
      | Float32Array
      | undefined;
    if (data) layers.push({ ...layer, data });
  }
  return layers.length ? { ...loop, layers } : null;
}

async function write(key: string[], loop: KeptLoop | null): Promise<void> {
  const tx = (await database()).transaction(["loops", "sounds"], "readwrite");
  const sounds = tx.objectStore("sounds");
  const there = new Map(
    (await sounds.getAllKeys(under(key))).map((k) => [JSON.stringify(k), k]),
  );
  for (const layer of loop?.layers ?? []) {
    const at = soundKey(key, layer);
    // Already there, as it is now: only its volume can have changed.
    if (!there.delete(JSON.stringify(at))) void sounds.put(layer.data, at);
  }
  for (const gone of there.values()) void sounds.delete(gone);
  if (loop) {
    const stored: StoredLoop = {
      ...loop,
      layers: loop.layers.map(({ data: _sound, ...layer }) => layer),
    };
    void tx.objectStore("loops").put(stored, key);
  } else void tx.objectStore("loops").delete(key);
  await tx.done;
}

/**
 * `uid`'s loop in `tool` on this device. `before`: whose loop is taken over when they have none, as a visitor's is
 * by the account they sign in to.
 */
export function deviceLoopKeeper(
  uid: string,
  tool: string,
  before?: string,
): LoopKeeper {
  const key = loopKey(uid, tool);
  return {
    load: () =>
      inTurn(async () => {
        const mine = await read(key);
        if (mine || before === undefined || before === uid) return mine;
        const theirs = loopKey(before, tool);
        const loop = await read(theirs);
        if (loop) {
          await write(key, loop);
          await write(theirs, null);
        }
        return loop;
      }),
    save: (loop) => inTurn(() => write(key, loop)),
  };
}

/** A deleted account's loops go from this device. Never fails. */
export async function forgetLoops(uid: string): Promise<void> {
  await inTurn(async () => {
    const tx = (await database()).transaction(["loops", "sounds"], "readwrite");
    void tx.objectStore("loops").delete(under([uid]));
    void tx.objectStore("sounds").delete(under([uid]));
    await tx.done;
  }).catch(() => {});
}
