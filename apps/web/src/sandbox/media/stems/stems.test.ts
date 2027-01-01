import { describe, expect, it, vi } from "vitest";
import {
  fadeVolume,
  hasFineStems,
  mixStems,
  playableStem,
  separate,
  separateAndKeep,
  separationOf,
  stemAlone,
  stemFile,
  stemGains,
  stemParts,
  stemPictures,
  stemsAtFull,
  cutFolderName,
  stemsFolderName,
  StemsRefusal,
  loadStems,
  saveStems,
  stemSamples,
  stemsFromZip,
  stemsQuote,
  type SeparateEnv,
  unzipStored,
  wavBlob,
  type StemSet,
} from "./stems";
import { stemsDevice } from "../../../services/device-id";
import { storedZip } from "./stored-zip.test-helper";

const bytes = (...values: number[]) => new Uint8Array(values);
const zip = () =>
  storedZip({
    "drums.m4a": bytes(1, 2),
    "bass.m4a": bytes(3),
    "other.m4a": bytes(4, 5, 6),
    "vocals.m4a": bytes(7),
  });

it("keeps the parts of two songs apart whose long names begin alike", async () => {
  const name = `file:${"Concerto, second movement (Remastered) ".repeat(4)}.mp3`;
  const one = await stemsFolderName(`${name}:1000:240`);
  const other = await stemsFolderName(`${name}:1001:240`);
  expect(one).not.toBe(other);
  expect(one.length).toBeLessThanOrEqual(120);
  expect(await stemsFolderName(`${name}:1000:240`)).toBe(one);
  // A short name is found where it always was.
  expect(await stemsFolderName("file:My song.mp3:1000:240")).toBe(
    "file_My_song.mp3_1000_240",
  );
});

it("still finds the parts kept under a long name that was cut short, when they are surely this song's", () => {
  const key = (letters: number, rest = ":1234567:240") =>
    `file:${"a".repeat(letters)}.mp3${rest}`;
  expect(cutFolderName(key(20))).toBeNull();
  // The whole name and most of the size are in it.
  expect(cutFolderName(key(106))).toEqual({
    name: `file_${"a".repeat(106)}.mp3_1234`,
    sure: true,
  });
  expect(cutFolderName(key(107))?.sure).toBe(false);
  expect(cutFolderName(key(200))?.sure).toBe(false);
});

describe("stems", () => {
  it("reads the files of a stored zip", () => {
    const files = unzipStored(zip());
    expect([...files.keys()]).toEqual([
      "drums.m4a",
      "bass.m4a",
      "other.m4a",
      "vocals.m4a",
    ]);
    expect([...files.get("other.m4a")!]).toEqual([4, 5, 6]);
    expect(() => unzipStored(new ArrayBuffer(40))).toThrow();
  });

  it("keeps a finished separation under its own song, whatever is open by then", async () => {
    const set = stemsFromZip(zip());
    const keep = vi.fn(async () => true);
    expect(await separateAndKeep(async () => set, "file:a", keep)).toBe(set);
    expect(keep).toHaveBeenCalledWith("file:a", set);
  });

  // A song is never sent twice (Bryan, 29 December 2026).
  describe("separates a song once", () => {
    const set = stemsFromZip(zip());
    const none = async () => null;

    it("gives everyone who asks while it runs the same stems", async () => {
      let finish = (_: StemSet) => {};
      const run = vi.fn(() => new Promise<StemSet>((done) => (finish = done)));
      const keep = vi.fn(async () => true);
      const first = separateAndKeep(run, "file:twice", keep, none);
      const second = separateAndKeep(run, "file:twice", keep, none);
      expect(separationOf("file:twice")).toBe(first);
      await vi.waitFor(() => expect(run).toHaveBeenCalled());
      finish(set);
      expect(await first).toBe(set);
      expect(await second).toBe(set);
      expect(run).toHaveBeenCalledTimes(1);
      // Stored, so the device answers from here on.
      expect(separationOf("file:twice")).toBeNull();
    });

    it("takes the stems another tab kept", async () => {
      const run = vi.fn(async () => set);
      const kept = stemsFromZip(zip());
      expect(
        await separateAndKeep(run, "file:tab", undefined, async () => kept),
      ).toBe(kept);
      expect(run).not.toHaveBeenCalled();
    });

    it("holds them for the page when the device can't store them", async () => {
      const run = vi.fn(async () => set);
      const lost = async () => false;
      await separateAndKeep(run, "file:held", lost, none);
      expect(await separationOf("file:held")).toBe(set);
      await separateAndKeep(run, "file:held", lost, none);
      expect(run).toHaveBeenCalledTimes(1);
    });

    it("can be tried again after it failed", async () => {
      const run = vi
        .fn<() => Promise<StemSet>>()
        .mockRejectedValueOnce(new Error("Too long"))
        .mockResolvedValueOnce(set);
      const keep = async () => true;
      await expect(
        separateAndKeep(run, "file:again", keep, none),
      ).rejects.toThrow("Too long");
      expect(await separateAndKeep(run, "file:again", keep, none)).toBe(set);
    });
  });

  it("needs all four stems", () => {
    expect(stemsFromZip(zip()).other.size).toBe(3);
    expect(() => stemsFromZip(storedZip({ "drums.m4a": bytes(1) }))).toThrow();
  });

  // The six-source service (20 December 2026): the four as before, and the three pieces of `other`.
  const seven = () =>
    storedZip({
      "vocals.m4a": bytes(7),
      "drums.m4a": bytes(1, 2),
      "bass.m4a": bytes(3),
      "other.m4a": bytes(4, 5, 6),
      "guitar.m4a": bytes(8),
      "piano.m4a": bytes(9, 9),
      "rest.m4a": bytes(10, 10, 10, 10),
    });

  it("takes guitar, piano and the rest when the service sent them, and still opens four", () => {
    const set = stemsFromZip(seven());
    expect(hasFineStems(set)).toBe(true);
    expect(stemParts(set)).toEqual([
      "vocals",
      "drums",
      "bass",
      "other",
      "guitar",
      "piano",
      "rest",
    ]);
    expect(set.piano!.size).toBe(2);
    expect(set.rest!.size).toBe(4);
    expect(set.guitar!.type).toBe("audio/mp4");
    // A set from before (or a rolled-back service): the four, and nothing finer.
    const four = stemsFromZip(zip());
    expect(hasFineStems(four)).toBe(false);
    expect(stemParts(four)).toEqual(["vocals", "drums", "bass", "other"]);
    expect(four.guitar).toBeUndefined();
    // Some of the pieces but not all: none are used, so a part is never missing from the mix.
    const files = unzipStored(seven());
    files.delete("piano.m4a");
    const partial = stemsFromZip(
      storedZip(Object.fromEntries([...files].map(([n, d]) => [n, d.slice()]))),
    );
    expect(hasFineStems(partial)).toBe(false);
    expect(partial.guitar).toBeUndefined();
    // Missing one of the four still fails, whatever else is there.
    const without = unzipStored(seven());
    without.delete("bass.m4a");
    expect(() =>
      stemsFromZip(
        storedZip(
          Object.fromEntries([...without].map(([n, d]) => [n, d.slice()])),
        ),
      ),
    ).toThrow("no bass");
  });

  it("takes a ticket, posts the song to the service and returns the stems", async () => {
    const calls: { url: string; init?: RequestInit }[] = [];
    const set = await separate(new Blob([bytes(9, 9)]), {
      idToken: async () => "id",
      ticket: async (path, request) => {
        expect(path).toBe("/free/stems/ticket");
        expect(request.appCheck).toBe(true);
        return Response.json({
          url: "https://stems.test/separate",
          token: "t",
        });
      },
      fetch: async (url, init) => {
        calls.push({ url: String(url), init });
        return new Response(zip());
      },
    });
    expect(set.vocals.size).toBe(1);
    expect(calls[0]!.url).toBe("https://stems.test/separate");
    expect(
      (calls[0]!.init!.headers as Record<string, string>).Authorization,
    ).toBe("Bearer t");
  });

  it("asks signed out with this browser's id, and signed in with nothing to agree to", async () => {
    const bodies: unknown[] = [];
    const tokens: (string | null)[] = [];
    const kept = new Map<string, string>();
    const storage = {
      getItem: (k: string) => kept.get(k) ?? null,
      setItem: (k: string, v: string) => void kept.set(k, v),
    };
    const ticket: SeparateEnv["ticket"] = async (_path, request) => {
      bodies.push(request.body);
      tokens.push(request.idToken);
      return Response.json(
        { error: "Sign in for 10 more.", code: "stems_sign_in" },
        { status: 429 },
      );
    };
    const file = new Blob([bytes(1)]);
    const refused = await separate(file, {
      idToken: async () => null,
      ticket,
      storage,
    }).catch((e: unknown) => e);
    expect(refused).toBeInstanceOf(StemsRefusal);
    expect((refused as StemsRefusal).code).toBe("stems_sign_in");
    expect((refused as Error).message).toBe("Sign in for 10 more.");
    await separate(file, { idToken: async () => null, ticket, storage }).catch(
      () => {},
    );
    await separate(file, { idToken: async () => "id", ticket, storage }).catch(
      () => {},
    );
    const device = [...kept.values()][0]!;
    expect(device).toMatch(/^[\w-]{16,64}$/);
    expect(stemsDevice(storage)).toBe(device);
    expect(bodies).toEqual([{ device }, { device }, {}]);
    expect(tokens).toEqual([null, null, "id"]);
  });

  it("reads how many songs are left today, and nothing it doesn't understand", async () => {
    const quoteOf = (json: unknown, ok = true) =>
      stemsQuote({
        idToken: async () => "id",
        ticket: async (path, request) => {
          expect(path).toBe("/free/stems/status");
          expect(request.body).toEqual({});
          return Response.json(json, { status: ok ? 200 : 404 });
        },
      });
    expect(
      await quoteOf({ pay: "free", left: 3, of: 10, signedIn: true }),
    ).toEqual({ pay: "free", left: 3, of: 10, signedIn: true });
    // A price from a Worker before 21 December is not understood: the press is tried, the Worker decides.
    expect(
      await quoteOf({ pay: "credits", priceMicro: 50_000, availableMicro: 7 }),
    ).toBeNull();
    expect(
      await quoteOf({ pay: "none", code: "stems_daily", error: "Tomorrow." }),
    ).toEqual({ pay: "none", code: "stems_daily", error: "Tomorrow." });
    expect(await quoteOf({ pay: "free" })).toBeNull();
    expect(await quoteOf({}, false)).toBeNull();
  });

  it("says why it can't: the daily limit, the service down", async () => {
    const file = new Blob([bytes(1)]);
    await expect(
      separate(file, {
        idToken: async () => "id",
        ticket: async () =>
          Response.json(
            { error: "You can separate 5 songs a day." },
            { status: 429 },
          ),
      }),
    ).rejects.toThrow("5 songs a day");
    await expect(
      separate(file, {
        idToken: async () => "id",
        ticket: async () =>
          Response.json({ url: "https://s.test", token: "t" }),
        fetch: async () => new Response("", { status: 500 }),
      }),
    ).rejects.toThrow("couldn't be separated");
    // No GPU came free in time (29 December 2026): sent once, and said plainly.
    const send = vi.fn<typeof fetch>(async () =>
      Response.json(
        { detail: "Separating took too long. Try again in a minute." },
        { status: 503 },
      ),
    );
    await expect(
      separate(file, {
        idToken: async () => "id",
        ticket: async () =>
          Response.json({ url: "https://s.test", token: "t" }),
        fetch: send,
      }),
    ).rejects.toThrow("didn't use one of today's songs");
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("says when Practice Lab can't be reached, and asks to sign in only when that is why", async () => {
    const ask = (ticket: () => Promise<Response>) =>
      separate(new Blob(["x"]), {
        idToken: async () => null,
        storage: null,
        ticket,
      });
    await expect(
      ask(async () => {
        throw new TypeError("Failed to fetch");
      }),
    ).rejects.toThrow("couldn't be reached");
    await expect(
      ask(async () => new Response("", { status: 502 })),
    ).rejects.toThrow("isn't available right now");
    await expect(
      ask(async () => new Response("", { status: 401 })),
    ).rejects.toThrow("Sign in to separate");
  });

  it("leaves no half-written song behind when the device is full", async () => {
    const songs = new Map<string, string[]>();
    const all = {
      getDirectoryHandle: async (name: string) => {
        const parts = songs.get(name) ?? [];
        songs.set(name, parts);
        return {
          getFileHandle: async (part: string) => ({
            createWritable: async () => ({
              write: async () => {
                if (parts.length === 2) throw new Error("QuotaExceededError");
                parts.push(part);
              },
              close: async () => {},
              abort: async () => {},
            }),
          }),
        };
      },
      removeEntry: async (name: string) => void songs.delete(name),
    };
    vi.stubGlobal("navigator", {
      storage: {
        getDirectory: async () => ({ getDirectoryHandle: async () => all }),
      },
    });
    songs.set("other_song", ["vocals"]);
    expect(await saveStems("song.mp3_1_2", set)).toBe(false);
    expect([...songs.keys()]).toEqual(["other_song"]);
    vi.unstubAllGlobals();
  });

  it("takes a song whose saving was cut short at any part as not kept, never as one without its guitar", async () => {
    const files = new Map<string, Blob>();
    let left = 0;
    const dir = {
      getFileHandle: async (part: string, options?: { create: boolean }) => {
        if (!options?.create && !files.has(part)) throw new Error("NotFound");
        return {
          getFile: async () => files.get(part),
          createWritable: async () => ({
            // The page closes: nothing after this runs.
            write: (blob: Blob) =>
              left-- > 0
                ? void files.set(part, blob)
                : new Promise<void>(() => {}),
            close: async () => {},
          }),
        };
      },
    };
    const all = { getDirectoryHandle: async () => dir };
    vi.stubGlobal("navigator", {
      storage: {
        getDirectory: async () => ({ getDirectoryHandle: async () => all }),
      },
    });
    const seven = {
      ...set,
      guitar: new Blob(["g"]),
      piano: new Blob(["p"]),
      rest: new Blob(["r"]),
    } as StemSet;
    for (left = 1; left < 7; left++) {
      const parts = left;
      files.clear();
      void saveStems("song.mp3_1_2", seven);
      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(files.size).toBe(parts);
      expect(await loadStems("song.mp3_1_2")).toBeNull();
      left = parts;
    }
    files.clear();
    left = 7;
    expect(await saveStems("song.mp3_1_2", seven)).toBe(true);
    expect(Object.keys((await loadStems("song.mp3_1_2"))!)).toHaveLength(7);
    vi.unstubAllGlobals();
  });

  const set = {
    vocals: new Blob(["v"]),
    drums: new Blob(["d"]),
    bass: new Blob(["b"]),
    other: new Blob(["o"]),
  } as StemSet;
  const value = { v: 0.1, d: 0.2, b: 0.3, o: 0.4 } as Record<string, number>;
  const FULL = {
    vocals: 1,
    drums: 1,
    bass: 1,
    other: 1,
    guitar: 1,
    piano: 1,
    rest: 1,
  };

  it("mixes the stems at their levels into a WAV", async () => {
    const wav = await mixStems(
      set,
      { vocals: 1, drums: 0, bass: 0.5, other: 1 },
      async (blob) => {
        const x = value[await blob.text()]!;
        return { rate: 8000, channels: [new Float32Array([x, x])] };
      },
    );
    const view = new DataView(await wav.arrayBuffer());
    expect(view.getUint32(24, true)).toBe(8000);
    expect(view.getUint16(22, true)).toBe(2);
    // 0.1 + 0.15 + 0.4
    expect(view.getInt16(44, true) / 32767).toBeCloseTo(0.65, 3);
    expect(wavBlob(new Int16Array(4), 2, 8000).size).toBe(52);
  });

  it("knows a part playing alone, and gives its own file a type the player can open", async () => {
    expect(stemAlone({ vocals: 0, drums: 0, bass: 1, other: 0 })).toBe("bass");
    // Quieter than full, two parts, or none: a mix.
    expect(stemAlone({ vocals: 0, drums: 0, bass: 0.5, other: 0 })).toBeNull();
    expect(stemAlone({ vocals: 1, drums: 0, bass: 1, other: 0 })).toBeNull();
    expect(stemAlone({ vocals: 0, drums: 0, bass: 0, other: 0 })).toBeNull();
    expect(stemAlone({ vocals: 1, drums: 1, bass: 1, other: 1 })).toBeNull();
    // Kept on the device, a stem has no type: a WAV starts "RIFF", anything else is the service's AAC.
    const wav = wavBlob(new Int16Array(4), 2, 8000);
    const kept = new Blob([await wav.arrayBuffer()]);
    expect((await playableStem(kept)).type).toBe("audio/wav");
    expect((await playableStem(kept)).size).toBe(wav.size);
    expect((await playableStem(new Blob(["\0\0\0 ftypM4A "]))).type).toBe(
      "audio/mp4",
    );
    const typed = new Blob(["x"], { type: "audio/mp4" });
    expect(await playableStem(typed)).toBe(typed);
  });

  const fineSet = {
    ...set,
    guitar: new Blob(["g"]),
    piano: new Blob(["p"]),
    rest: new Blob(["r"]),
  } as StemSet;
  // The pieces of `other` add up to it: 0.4 = 0.25 + 0.1 + 0.05.
  const fineValue = { ...value, g: 0.25, p: 0.1, r: 0.05 } as Record<
    string,
    number
  >;
  const fineDecode = async (blob: Blob) => {
    const x = fineValue[await blob.text()]!;
    return { rate: 8000, channels: [new Float32Array([x, x])] };
  };
  const firstSample = async (wav: Blob) =>
    new DataView(await wav.arrayBuffer()).getInt16(44, true) / 32767;

  it("plays the pieces of other only when one of them is set apart", () => {
    // All at full: the recording itself, with or without the pieces.
    expect(stemsAtFull({ ...FULL }, true)).toBe(true);
    expect(stemsAtFull({ ...FULL }, false)).toBe(true);
    expect(stemGains({ ...FULL }, true).map(([n]) => n)).toEqual([
      "vocals",
      "drums",
      "bass",
      "other",
    ]);
    // The guitar left out: the three pieces instead of other, the guitar silent.
    expect(stemGains({ ...FULL, guitar: 0 }, true)).toEqual([
      ["vocals", 1],
      ["drums", 1],
      ["bass", 1],
      ["guitar", 0],
      ["piano", 1],
      ["rest", 1],
    ]);
    expect(stemsAtFull({ ...FULL, guitar: 0 }, true)).toBe(false);
    // A set without the pieces ignores them: other plays whole.
    expect(stemGains({ ...FULL, guitar: 0 }, false).at(-1)).toEqual([
      "other",
      1,
    ]);
    expect(stemsAtFull({ ...FULL, guitar: 0 }, false)).toBe(true);
  });

  it("knows a piece of other playing alone: its own file", () => {
    const guitarAlone = {
      vocals: 0,
      drums: 0,
      bass: 0,
      other: 1,
      guitar: 1,
      piano: 0,
      rest: 0,
    };
    expect(stemAlone(guitarAlone, true)).toBe("guitar");
    // Without the pieces, the same levels are other alone.
    expect(stemAlone(guitarAlone, false)).toBe("other");
    // Other alone with every piece at full is other's own file, as before.
    expect(stemAlone({ vocals: 0, drums: 0, bass: 0, other: 1 }, true)).toBe(
      "other",
    );
    expect(stemAlone({ ...guitarAlone, piano: 1 }, true)).toBeNull();
  });

  it("leaves one piece of other out: the whole song less that piece", async () => {
    const whole = await firstSample(await mixStems(fineSet, FULL, fineDecode));
    // 0.1 + 0.2 + 0.3 + 0.4
    expect(whole).toBeCloseTo(1, 3);
    for (const [stem, part] of [
      ["guitar", 0.25],
      ["piano", 0.1],
      ["rest", 0.05],
    ] as const) {
      const without = await firstSample(
        await mixStems(fineSet, { ...FULL, [stem]: 0 }, fineDecode),
      );
      expect(without).toBeCloseTo(whole - part, 3);
    }
    // A set without the pieces plays other whole, whatever the pieces' levels say.
    expect(
      await firstSample(
        await mixStems(set, { ...FULL, guitar: 0 }, fineDecode),
      ),
    ).toBeCloseTo(1, 3);
  });

  it("draws each part's waveform and says how loud it is against the whole", async () => {
    const decoded = (x: number) => [new Float32Array(800).fill(x)];
    const made = await stemPictures(
      fineSet,
      () => 1,
      async (blob) => decoded(fineValue[await blob.text()]!),
      4,
    );
    expect(Object.keys(made.peaks)).toEqual([
      "vocals",
      "drums",
      "bass",
      "other",
      "guitar",
      "piano",
      "rest",
    ]);
    expect(made.peaks.guitar).toEqual([0.25, 0.25, 0.25, 0.25]);
    // A constant 0.25 against a whole of power 1: a quarter as loud.
    expect(made.levels.guitar).toBeCloseTo(0.25, 3);
    expect(made.levels.rest).toBeCloseTo(0.05, 3);
    // A silent part says so (under 0.03), and a part that can't be decoded is left out.
    const silent = await stemPictures(
      set,
      () => null,
      async (blob) => {
        const text = await blob.text();
        if (text === "d") throw new Error("not audio");
        return decoded(text === "v" ? 0 : fineValue[text]!);
      },
      4,
    );
    expect(silent.levels.vocals).toBe(0);
    expect(silent.peaks.drums).toBeUndefined();
    expect(Object.keys(silent.peaks)).toEqual(["vocals", "bass", "other"]);
    // No whole given: the four parts' powers added stand in for it.
    expect(silent.levels.other).toBeCloseTo(
      0.4 / Math.sqrt(0.3 ** 2 + 0.4 ** 2),
      3,
    );
  });

  it("names a saved part for the song and the part", async () => {
    const aac = new Blob(["\0\0\0 ftypM4A "]);
    expect((await stemFile("My Song.mp3", "guitar", aac)).name).toBe(
      "My Song - Guitar.m4a",
    );
    expect((await stemFile("Take 1", "rest", aac)).name).toBe(
      "Take 1 - Other instruments.m4a",
    );
    expect((await stemFile("a/b:c?.wav", "piano", aac)).name).toBe(
      "a b c - Piano.m4a",
    );
    const wav = new Blob([
      await wavBlob(new Int16Array(4), 2, 8000).arrayBuffer(),
    ]);
    const saved = await stemFile("Song", "vocals", wav);
    expect(saved.name).toBe("Song - Vocals.wav");
    expect(saved.blob.type).toBe("audio/wav");
  });

  it("gives one stem's samples, or everything but the drums, decoding each once", async () => {
    let decodes = 0;
    const samples = stemSamples(set, async (blob) => {
      decodes++;
      return new Float32Array([value[await blob.text()]!]);
    });
    expect((await samples("bass"))[0]).toBeCloseTo(0.3);
    expect((await samples("no-drums"))[0]).toBeCloseTo(0.8);
    await samples("vocals");
    expect(decodes).toBe(3);
  });
});

describe("fadeVolume", () => {
  const element = () => ({ volume: 1 }) as HTMLMediaElement;
  it("moves the volume to where it was asked, at once when given no time", async () => {
    const el = element();
    expect(await fadeVolume(el, 0, 20)).toBe(true);
    expect(el.volume).toBe(0);
    expect(await fadeVolume(el, 0.8, 0)).toBe(true);
    expect(el.volume).toBe(0.8);
  });
  it("gives way to a newer fade on the same element", async () => {
    const el = element();
    const out = fadeVolume(el, 0, 40);
    const back = fadeVolume(el, 1, 10);
    expect(await out).toBe(false);
    expect(await back).toBe(true);
    expect(el.volume).toBe(1);
  });
});
