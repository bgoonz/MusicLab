import { describe, expect, it } from "vitest";
import {
  mixStems,
  separate,
  stemSamples,
  stemsFromZip,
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

  it("says why it can't: signed out, the daily limit, the service down", async () => {
    const file = new Blob([bytes(1)]);
    await expect(separate(file, { idToken: async () => null })).rejects.toThrow(
      "Sign in",
    );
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
