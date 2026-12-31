import { describe, expect, it } from "vitest";
import {
  askLocalModels,
  createLocalParts,
  localModels,
  LOCAL_PARTS_DEFAULT,
  LOCAL_PARTS_DOWN,
  localPartsOrigin,
  partsQuery,
  passageWav,
  passageWavOf,
  readHeard,
} from "./local-parts";

describe("localPartsOrigin: MuScriptor stays off unless a developer turns it on", () => {
  it("is off in a production build, whatever the browser holds", () => {
    expect(localPartsOrigin(() => "1", false)).toBeNull();
    expect(localPartsOrigin(() => "http://127.0.0.1:8790", false)).toBeNull();
  });
  it("is off in development until the key is set", () => {
    expect(localPartsOrigin(() => null, true)).toBeNull();
    expect(localPartsOrigin(() => "", true)).toBeNull();
  });
  it('"1" is the default address; another must be on this computer', () => {
    expect(localPartsOrigin(() => "1", true)).toBe(LOCAL_PARTS_DEFAULT);
    expect(localPartsOrigin(() => "http://localhost:9000/x", true)).toBe(
      "http://localhost:9000",
    );
    expect(localPartsOrigin(() => "https://example.com", true)).toBeNull();
    expect(localPartsOrigin(() => "http://192.168.1.4:8790", true)).toBeNull();
    expect(localPartsOrigin(() => "not a url", true)).toBeNull();
    expect(localPartsOrigin(() => "file:///etc", true)).toBeNull();
  });
});

describe("passageWav", () => {
  it("cuts the passage and writes 16-bit mono", async () => {
    const samples = new Float32Array(100).map((_, i) => (i < 50 ? 0.5 : -2));
    const wav = passageWav(samples, 10, 4, 6);
    expect(wav.type).toBe("audio/wav");
    const bytes = new DataView(await wav.arrayBuffer());
    expect(bytes.getUint16(22, true)).toBe(1); // mono
    expect(bytes.getUint32(24, true)).toBe(10); // rate
    expect(bytes.getUint32(40, true)).toBe(20 * 2); // 20 samples
    expect(bytes.getInt16(44, true)).toBe(Math.round(0.5 * 32767));
    expect(bytes.getInt16(44 + 19 * 2, true)).toBe(-32767); // clipped
  });
});

describe("a separated song's takes", () => {
  it("are one WAV with a channel per part, a short part silent past its end", async () => {
    const bass = new Float32Array(100).fill(0.25);
    const rest = new Float32Array(55).fill(-0.5);
    const wav = passageWavOf([bass, rest], 10, 4, 6);
    const bytes = new DataView(await wav.arrayBuffer());
    expect(bytes.getUint16(22, true)).toBe(2); // two channels
    expect(bytes.getUint16(32, true)).toBe(4); // a frame is two 16-bit samples
    expect(bytes.getUint32(40, true)).toBe(20 * 2 * 2);
    const at = (frame: number, channel: number) =>
      bytes.getInt16(44 + (frame * 2 + channel) * 2, true);
    expect([at(0, 0), at(0, 1)]).toEqual([
      Math.round(0.25 * 32767),
      Math.round(-0.5 * 32767),
    ]);
    expect(at(14, 1)).toBe(Math.round(-0.5 * 32767)); // sample 54, the part's last
    expect(at(15, 1)).toBe(0);
    expect(at(19, 0)).toBe(Math.round(0.25 * 32767));
  });

  it("name each part's instruments in the query, `-` for a part heard for the beat only", () => {
    const part = new Float32Array(1);
    expect(partsQuery(["electric_bass", "electric_piano"])).toBe(
      "?instruments=electric_bass%2Celectric_piano",
    );
    expect(
      partsQuery(["electric_bass", "electric_piano", "organ"], {
        takes: [
          { samples: part, instruments: ["electric_bass"] },
          { samples: part, instruments: ["electric_piano", "organ"] },
          { samples: part, instruments: [] },
        ],
      }),
    ).toBe(
      "?instruments=electric_bass%2Celectric_piano%2Corgan&takes=electric_bass%7Celectric_piano%2Corgan%7C-",
    );
    expect(partsQuery([])).toBe("");
  });
});

describe("createLocalParts", () => {
  const samples = new Float32Array(22_050 * 4);
  const answer = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status });

  it("names the instruments, and returns each one's notes in the file's timeline", async () => {
    const asked: string[] = [];
    const hear = createLocalParts("http://127.0.0.1:8790", async (url) => {
      asked.push(String(url));
      return answer({
        notes: [
          { midi: 40, time: 0.5, duration: 1, instrument: "electric_bass" },
          { midi: 72, time: 0.25, duration: 0.5, instrument: "flutes" },
          { midi: 300, time: 0, duration: 1, instrument: "flutes" }, // not a note
          { midi: 60, time: -1, duration: 1, instrument: "flutes" }, // not a time
        ],
        drums: [
          { drum: "kick", time: 0, strength: 1 },
          { drum: "cowbell", time: 1, strength: 1 },
        ],
        beats: [0, 0.5, 1],
        downbeats: [0],
        meter: 4,
      });
    });
    const heard = await hear(samples, 22_050, {
      from: 10,
      to: 14,
      instruments: ["flutes", "electric_bass", "drums", "kazoo"],
    });
    expect(asked).toEqual([
      "http://127.0.0.1:8790/transcribe?instruments=flutes%2Celectric_bass%2Cdrums",
    ]);
    expect(heard.parts.map((p) => p.instrument)).toEqual([
      "flutes",
      "electric_bass",
    ]);
    expect(heard.parts[0]!.notes).toEqual([
      { midi: 72, time: 10.25, duration: 0.5, velocity: 0.8 },
    ]);
    expect(heard.parts[1]!.notes[0]!.time).toBe(10.5);
    expect(heard.drums).toEqual([{ drum: "kick", time: 10, strength: 1 }]);
    expect(heard.beats).toEqual([10, 10.5, 11]);
    expect(heard.downbeats).toEqual([10]);
    expect(heard.meter).toBe(4);
    expect(heard.seconds).toBe(4);
  });

  it("says plainly when the model isn't running, or what went wrong", async () => {
    const down = createLocalParts("http://127.0.0.1:8790", async () => {
      throw new TypeError("Failed to fetch");
    });
    await expect(
      down(samples, 22_050, { from: 0, to: 1, instruments: [] }),
    ).rejects.toThrow(LOCAL_PARTS_DOWN);
    const refused = createLocalParts("http://127.0.0.1:8790", async () =>
      answer({ error: "at most 390 seconds" }, 400),
    );
    await expect(
      refused(samples, 22_050, { from: 0, to: 1, instruments: [] }),
    ).rejects.toThrow("MuScriptor: at most 390 seconds");
  });
});

describe("instruments a model doesn't tell apart", () => {
  const note = (instrument: string, time = 0) => ({
    midi: 60,
    time,
    duration: 1,
    instrument,
  });
  const range = { from: 0, to: 8 };
  const said = (answer: object, named: Parameters<typeof readHeard>[1]) =>
    readHeard(answer, named, range).parts.map((part) =>
      [part.instrument, ...(part.with ?? [])].join("+"),
    );
  it("are said to share the staff their notes are on", () => {
    const notes = [
      note("string_ensemble"),
      note("acoustic_piano"),
      note("voice"),
    ];
    const models = {
      lead: "Tsumugi",
      keys: "Tsumugi",
      voice: "MuScriptor, whole song",
    };
    const named = [
      "voice",
      "acoustic_piano",
      "organ",
      "string_ensemble",
      "trumpet",
    ] as const;
    expect(said({ notes, models }, named)).toEqual([
      "voice",
      "acoustic_piano+organ",
      "string_ensemble+trumpet",
    ]);
    // MuScriptor names each note's instrument: what has none was not heard. So does an answer with no `models`.
    expect(
      said(
        { notes, models: { lead: "MuScriptor", keys: "MuScriptor" } },
        named,
      ),
    ).toEqual(["voice", "acoustic_piano", "string_ensemble"]);
    expect(said({ notes }, named)).toHaveLength(3);
  });
  it("aren't when the model did name both", () => {
    expect(
      said(
        {
          notes: [note("acoustic_guitar"), note("clean_electric_guitar")],
          models: { guitar: "Dettato" },
        },
        ["acoustic_guitar", "clean_electric_guitar"],
      ),
    ).toEqual(["acoustic_guitar", "clean_electric_guitar"]);
  });
});

describe("a model for each part (the server's --trial)", () => {
  const says = (body: unknown) =>
    (async () => new Response(JSON.stringify(body))) as typeof fetch;
  it("is offered once the server says so, asked again only when it was down", async () => {
    await askLocalModels(LOCAL_PARTS_DEFAULT, async () => {
      throw new TypeError("Failed to fetch");
    });
    expect(localModels()).toEqual([]);
    const choices = [
      {
        part: "keys",
        options: [{ id: "dettato", name: "Dettato", about: "Good" }],
      },
    ];
    await askLocalModels(LOCAL_PARTS_DEFAULT, says({ choices }));
    expect(localModels()).toEqual(choices);
    await askLocalModels(LOCAL_PARTS_DEFAULT, says({}));
    expect(localModels()).toEqual(choices);
  });
  it("sends the parts not on Auto, and passes on the ones that failed", async () => {
    const asked: string[] = [];
    const fellBack = [{ part: "keys", wanted: "Transkun" }];
    const hear = createLocalParts(LOCAL_PARTS_DEFAULT, async (url) => {
      asked.push(String(url));
      return new Response(JSON.stringify({ notes: [], drums: [], fellBack }));
    });
    const six = Array.from({ length: 6 }, () => new Float32Array(100));
    const range = { from: 0, to: 1, instruments: ["organ", "electric_bass"] };
    const heard = await hear(six[0]!, 100, {
      ...range,
      six,
      models: { keys: "transkun", bass: "tsumugi" },
    });
    const sent = new URL(asked[0]!).searchParams;
    expect(sent.get("models")).toBe("keys:transkun,bass:tsumugi");
    expect(sent.get("parts")).toBe("bass|vocals|guitar|piano|rest|drums");
    expect(heard.fellBack).toEqual(fellBack);
    await hear(six[0]!, 100, { ...range, six, models: {} });
    expect(new URL(asked[1]!).searchParams.get("models")).toBeNull();
  });
});
