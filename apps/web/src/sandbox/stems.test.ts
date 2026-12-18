import { describe, expect, it } from "vitest";
import {
  formatPrice,
  mixStems,
  playableStem,
  separate,
  stemAlone,
  StemsRefusal,
  stemsDevice,
  stemSamples,
  stemsFromZip,
  stemsQuote,
  type SeparateEnv,
  unzipStored,
  wavBlob,
  type StemSet,
} from "./stems";

/** A zip with stored entries, as Python's zipfile writes with ZIP_STORED. */
export function storedZip(files: Record<string, Uint8Array>): ArrayBuffer {
  const text = new TextEncoder();
  const locals: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;
  for (const [name, data] of Object.entries(files)) {
    const n = text.encode(name);
    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true);
    local.setUint16(4, 20, true);
    local.setUint32(18, data.length, true);
    local.setUint32(22, data.length, true);
    local.setUint16(26, n.length, true);
    const entry = new DataView(new ArrayBuffer(46));
    entry.setUint32(0, 0x02014b50, true);
    entry.setUint32(20, data.length, true);
    entry.setUint32(24, data.length, true);
    entry.setUint16(28, n.length, true);
    entry.setUint32(42, offset, true);
    locals.push(new Uint8Array(local.buffer), n, data);
    central.push(new Uint8Array(entry.buffer), n);
    offset += 30 + n.length + data.length;
  }
  const size = central.reduce((s, c) => s + c.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, Object.keys(files).length, true);
  end.setUint16(10, Object.keys(files).length, true);
  end.setUint32(12, size, true);
  end.setUint32(16, offset, true);
  const all = [...locals, ...central, new Uint8Array(end.buffer)];
  const out = new Uint8Array(all.reduce((s, c) => s + c.length, 0));
  let at = 0;
  for (const chunk of all) {
    out.set(chunk, at);
    at += chunk.length;
  }
  return out.buffer;
}

const bytes = (...values: number[]) => new Uint8Array(values);
const zip = () =>
  storedZip({
    "drums.m4a": bytes(1, 2),
    "bass.m4a": bytes(3),
    "other.m4a": bytes(4, 5, 6),
    "vocals.m4a": bytes(7),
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

  it("needs all four stems", () => {
    expect(stemsFromZip(zip()).other.size).toBe(3);
    expect(() => stemsFromZip(storedZip({ "drums.m4a": bytes(1) }))).toThrow();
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

  it("asks signed out with this browser's id, and signed in with what the musician agreed to pay", async () => {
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
    await separate(
      file,
      { idToken: async () => "id", ticket, storage },
      { priceMicro: 50_000 },
    ).catch(() => {});
    const device = [...kept.values()][0]!;
    expect(device).toMatch(/^[\w-]{16,64}$/);
    expect(stemsDevice(storage)).toBe(device);
    expect(bodies).toEqual([
      { expect: "free", device },
      { expect: "free", device },
      { expect: "credits", price: 50_000 },
    ]);
    expect(tokens).toEqual([null, null, "id"]);
  });

  it("reads what the next song costs, and nothing it doesn't understand", async () => {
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
    expect(
      await quoteOf({
        pay: "credits",
        priceMicro: 50_000,
        availableMicro: 7,
        poolEmpty: true,
      }),
    ).toEqual({
      pay: "credits",
      priceMicro: 50_000,
      availableMicro: 7,
      poolEmpty: true,
    });
    expect(
      await quoteOf({ pay: "none", code: "stems_daily", error: "Tomorrow." }),
    ).toEqual({ pay: "none", code: "stems_daily", error: "Tomorrow." });
    expect(await quoteOf({ pay: "free" })).toBeNull();
    expect(await quoteOf({}, false)).toBeNull();
    expect(formatPrice(50_000)).toBe("5 cents");
    expect(formatPrice(10_000)).toBe("1 cent");
    expect(formatPrice(1_200_000)).toBe("$1.20");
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
  });

  const set = {
    vocals: new Blob(["v"]),
    drums: new Blob(["d"]),
    bass: new Blob(["b"]),
    other: new Blob(["o"]),
  } as StemSet;
  const value = { v: 0.1, d: 0.2, b: 0.3, o: 0.4 } as Record<string, number>;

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
    expect((await playableStem(new Blob(["\0\0\0 ftypM4A "]))).type).toBe("audio/mp4");
    const typed = new Blob(["x"], { type: "audio/mp4" });
    expect(await playableStem(typed)).toBe(typed);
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
