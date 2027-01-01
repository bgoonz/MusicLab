import { readFileSync } from "node:fs";
import { ExcerptSchema } from "@practice-lab/protocol";
import { describe, expect, it } from "vitest";
import { excerptFrom, parseMusicXml, readScoreFile } from "./musicxml";
import { parseXml } from "./xml";

const fixture = (name: string) =>
  readFileSync(new URL(`./fixtures/${name}`, import.meta.url));
const melody = parseMusicXml(fixture("melody.musicxml").toString("utf8"));
const trio = parseMusicXml(fixture("trio.musicxml").toString("utf8"));
const lick = parseMusicXml(fixture("tab.musicxml").toString("utf8"));

describe("MusicXML", () => {
  it("keeps a transposing part's notes as written and says how they sound (G-4)", () => {
    const note = (step: string, octave: number) =>
      `<note><pitch><step>${step}</step><octave>${octave}</octave></pitch><duration>4</duration></note>`;
    const part = (id: string, transpose: string, notes: string) =>
      `<part id="${id}"><measure number="1"><attributes><divisions>1</divisions>${transpose}</attributes>${notes}</measure></part>`;
    const score = parseMusicXml(`<score-partwise><part-list>
      <score-part id="P1"><part-name>Clarinet in Bb</part-name></score-part>
      <score-part id="P2"><part-name>Flute</part-name></score-part>
      <score-part id="P3"><part-name>Horn in F</part-name></score-part></part-list>
      ${part("P1", "<transpose><diatonic>-1</diatonic><chromatic>-2</chromatic></transpose>", note("D", 5))}
      ${part("P2", "", note("C", 5))}
      ${part("P3", "<transpose><diatonic>-4</diatonic><chromatic>-7</chromatic></transpose>", note("G", 5))}
    </score-partwise>`);
    const [clarinet, flute, horn] = score.parts;
    // The clarinet's written D5 sounds C5, in unison with the flute.
    expect(clarinet!.notes[0]!.pitches).toEqual([74]);
    expect(clarinet!.transpose).toBe(-2);
    expect(clarinet!.notes[0]!.pitches[0]! + clarinet!.transpose!).toBe(
      flute!.notes[0]!.pitches[0],
    );
    expect(horn!.transpose).toBe(-7);
    expect(horn!.notes[0]!.pitches[0]! + horn!.transpose!).toBe(72);
    expect(flute!.transpose).toBeUndefined();
    const excerpt = excerptFrom(clarinet!, score.title);
    expect(ExcerptSchema.parse(excerpt).transpose).toBe(-2);
    expect("transpose" in excerptFrom(flute!, score.title)).toBe(false);
  });

  it("puts a guitar's notes on the plain treble clef where they're written, an octave above the sound", () => {
    const score = parseMusicXml(`<score-partwise><part-list>
      <score-part id="P1"><part-name>Guitar</part-name></score-part></part-list>
      <part id="P1"><measure number="1"><attributes><divisions>1</divisions>
      <clef><sign>G</sign><line>2</line><clef-octave-change>-1</clef-octave-change></clef></attributes>
      <note><pitch><step>E</step><octave>2</octave></pitch><duration>4</duration></note></measure></part>
    </score-partwise>`);
    // The open low E sounds E2 and is written E3.
    expect(score.parts[0]!.notes[0]!.pitches).toEqual([52]);
    expect(score.parts[0]!.transpose).toBe(-12);
  });

  it("writes a guitar's tab staff where its notation is, and leaves other strings' where they sound", () => {
    const whole = (staff: number) =>
      `<note><pitch><step>E</step><octave>3</octave></pitch><duration>4</duration><voice>${staff}</voice><staff>${staff}</staff></note>`;
    const partsWith = (strings: [step: string, octave: number][], extra = "") =>
      parseMusicXml(`<score-partwise><part-list>
      <score-part id="P1"><part-name>Guitar</part-name></score-part></part-list><part id="P1">
      <measure number="1"><attributes><divisions>1</divisions><staves>2</staves>
      <clef number="1"><sign>G</sign><line>2</line>${extra ? "" : "<clef-octave-change>-1</clef-octave-change>"}</clef><clef number="2"><sign>TAB</sign><line>5</line></clef>
      <staff-details number="2">${strings.length ? `<staff-lines>${strings.length}</staff-lines>` : ""}${strings
        .map(
          ([step, octave], i) =>
            `<staff-tuning line="${i + 1}"><tuning-step>${step}</tuning-step><tuning-octave>${octave}</tuning-octave></staff-tuning>`,
        )
        .join("")}</staff-details>${extra}</attributes>
      ${whole(1)}<backup><duration>4</duration></backup>${whole(2)}</measure></part></score-partwise>`).parts.map(
        (p) => [p.notes[0]!.pitches[0], p.transpose],
      );
    const guitar: [string, number][] = [
      ["E", 2],
      ["A", 2],
      ["D", 3],
      ["G", 3],
      ["B", 3],
      ["E", 4],
    ];
    expect(partsWith(guitar)).toEqual([
      [64, -12],
      [64, -12],
    ]);
    // A file that writes both an octave up says so for both.
    expect(
      partsWith(
        guitar,
        "<transpose><chromatic>0</chromatic><octave-change>-1</octave-change></transpose>",
      ),
    ).toEqual([
      [52, -12],
      [52, -12],
    ]);
    // A tab that doesn't name its strings is a guitar's, or a bass's by its low notes; four higher ones are as they sound.
    expect(partsWith([])[1]).toEqual([64, -12]);
    const unnamed = (lines: number, octave: number) =>
      parseMusicXml(`<score-partwise><part-list>
      <score-part id="P1"><part-name>Tab</part-name></score-part></part-list><part id="P1">
      <measure number="1"><attributes><divisions>1</divisions><clef><sign>TAB</sign><line>5</line></clef>
      <staff-details><staff-lines>${lines}</staff-lines></staff-details></attributes>
      <note><pitch><step>E</step><octave>${octave}</octave></pitch><duration>4</duration></note></measure></part></score-partwise>`)
        .parts[0]!;
    expect(unnamed(6, 4)).toMatchObject({ transpose: -12 });
    expect(unnamed(4, 1)).toMatchObject({ transpose: -12 });
    expect(unnamed(4, 4).notes[0]!.pitches).toEqual([64]);
    const ukulele: [string, number][] = [
      ["G", 4],
      ["C", 4],
      ["E", 4],
      ["A", 4],
    ];
    expect(partsWith(ukulele)[1]).toEqual([52, undefined]);
  });

  it("names a guitar's tab staff, and says what the passage leaves out", () => {
    const note = (staff: number, extra = "") =>
      `<note>${extra}<pitch><step>E</step><octave>4</octave></pitch>${extra ? "" : "<duration>4</duration>"}<staff>${staff}</staff></note>`;
    const score = parseMusicXml(`<score-partwise><part-list>
      <score-part id="P1"><part-name>Guitar</part-name></score-part></part-list><part id="P1">
      <measure number="1"><attributes><divisions>1</divisions><staves>2</staves>
      <clef number="1"><sign>G</sign><line>2</line></clef><clef number="2"><sign>TAB</sign><line>5</line></clef></attributes>
      ${note(1, "<grace/>")}${note(1)}<backup><duration>4</duration></backup>${note(2)}</measure>
      <measure number="2"><barline location="left"><ending number="1" type="start"/></barline>${note(1)}
      <barline location="right"><ending number="1" type="stop"/><repeat direction="backward"/></barline></measure>
      <measure number="3"><barline location="left"><ending number="2" type="start"/></barline>${note(1)}</measure>
    </part></score-partwise>`);
    expect(score.parts.map((p) => p.name)).toEqual([
      "Guitar (notation)",
      "Guitar (tab)",
    ]);
    expect(score.parts[0]!.skipped).toEqual([
      "1 grace note",
      "repeats (each bar comes once)",
      "the choice of endings (all of them are there)",
    ]);
  });

  it("reads the title, measures, pickup and time-signature change", () => {
    expect(melody.title).toBe("Little Tune & Friends");
    const [flute] = melody.parts;
    expect(flute!.name).toBe("Flute");
    expect(
      flute!.measures.map((m) => [
        m.number,
        m.start,
        m.length,
        `${m.meter.beats}/${m.meter.unit}`,
        m.key,
        m.clef,
      ]),
    ).toEqual([
      ["0", 0, 1, "4/4", "G", "treble"], // a one-beat pickup
      ["1", 1, 4, "4/4", "G", "treble"],
      ["2", 5, 4, "4/4", "G", "treble"],
      ["3", 9, 3, "3/4", "G", "treble"],
      ["4", 12, 3, "3/4", "G", "treble"], // a whole-measure rest
    ]);
  });

  it("adds up a time signature written as two, such as 3/8 + 2/8", () => {
    const meter = (time: string) =>
      parseMusicXml(
        `<score-partwise><part-list><score-part id="P1"/></part-list><part id="P1"><measure number="1"><attributes><divisions>2</divisions><time>${time}</time></attributes><note><pitch><step>C</step><octave>4</octave></pitch><duration>1</duration></note></measure></part></score-partwise>`,
        "x.musicxml",
      ).parts[0]!.measures[0]!.meter;
    const pair = (beats: string, unit: number) =>
      `<beats>${beats}</beats><beat-type>${unit}</beat-type>`;
    expect(meter(pair("3", 8) + pair("2", 8))).toEqual({ beats: 5, unit: 8 });
    expect(meter(pair("3", 4) + pair("3", 8))).toEqual({ beats: 9, unit: 8 });
    expect(meter(pair("3+2", 8))).toEqual({ beats: 5, unit: 8 });
  });

  it("joins ties, keeps dotted lengths, skips rests and grace notes, and groups chords", () => {
    expect(
      melody.parts[0]!.notes.map((n) => [
        n.start,
        n.length,
        n.measure,
        n.pitches,
      ]),
    ).toEqual([
      [0, 1, 0, [74]], // D5 pickup
      [1, 1.5, 1, [67]], // dotted quarter G4
      [2.5, 0.5, 1, [69]], // eighth A4
      [3, 3, 1, [71]], // B4 half tied over the bar to a quarter
      [7, 2, 2, [72, 76]], // C5+E5 chord after a rest
      [9, 1, 3, [74]],
      [10, 0.5, 3, [76]], // (the grace note before it takes no time)
      [10.5, 0.5, 3, [78]], // F#5
      [11, 1, 3, [79]],
    ]);
  });

  it("reads tempo marks from sound and metronome directions", () => {
    expect(melody.parts[0]!.tempoMarks).toEqual([
      { start: 0, bpm: 96 },
      { start: 9, bpm: 120 },
    ]);
  });

  it("offers every part, and each staff of a piano part, to choose from", () => {
    expect(trio.title).toBe("Trio");
    expect(trio.parts.map((p) => [p.id, p.name, p.measures[0]!.clef])).toEqual([
      ["P1", "Violin", "treble"],
      ["P2", "Cello", "bass"],
      ["P3-s1", "Piano (right hand)", "treble"],
      ["P3-s2", "Piano (left hand)", "bass"],
    ]);
    expect(trio.parts[0]!.measures[0]).toMatchObject({
      meter: { beats: 6, unit: 8 },
      length: 3,
      key: "Gm",
    });
    // Two voices on one staff (with <backup>) become chords where they start together.
    expect(
      trio.parts[2]!.notes.map((n) => [n.start, n.length, n.pitches]),
    ).toEqual([
      [0, 3, [70, 74]],
      [1.5, 1.5, [69]],
    ]);
    expect(trio.parts[3]!.notes.map((n) => [n.start, n.pitches])).toEqual([
      [0, [43]],
    ]);
  });

  it("cuts a passage of chosen measures, rebased to start at 0, with the tempo in effect", () => {
    const excerpt = excerptFrom(melody.parts[0]!, "Bars 2–3", 2, 3);
    expect(ExcerptSchema.parse(excerpt)).toEqual(excerpt);
    expect(excerpt).toMatchObject({
      title: "Bars 2–3",
      part: "Flute",
      clef: "treble",
      tempo: 96,
      tempoMarks: [{ start: 4, bpm: 120 }],
    });
    expect(excerpt.measures.map((m) => [m.number, m.start, m.length])).toEqual([
      ["2", 0, 4],
      ["3", 4, 3],
    ]);
    // The tied B4 starts before the passage, so it isn't in it.
    expect(excerpt.notes.map((n) => [n.start, n.measure, n.pitches])).toEqual([
      [2, 0, [72, 76]],
      [4, 1, [74]],
      [5, 1, [76]],
      [5.5, 1, [78]],
      [6, 1, [79]],
    ]);
    expect(excerptFrom(melody.parts[0]!, "All")).toMatchObject({
      tempo: 96,
      tempoMarks: [{ start: 9, bpm: 120 }],
    });
  });

  it("keeps string, fret, finger, bends, hammer-ons, pull-offs and slides from <technical>", () => {
    const [guitar] = lick.parts;
    expect(guitar!.tuning).toEqual([40, 45, 50, 55, 59, 64]); // E2 A2 D3 G3 B3 E4, lowest first
    expect(guitar!.capo).toBeUndefined();
    expect(guitar!.notes.map((n) => [n.pitches, n.frets, n.fingers])).toEqual([
      // An octave above how they sound, as a guitar is written.
      [[69], [{ string: 3, fret: 2, hammer: true }], [1]],
      [[71], [{ string: 3, fret: 4, pull: true }], [3]],
      [[69], [{ string: 3, fret: 2 }], [1]],
      [[74], [{ string: 2, fret: 3, bend: 2 }], [3]],
      // A chord: one entry per pitch, lowest pitch first like `pitches`.
      [
        [52, 59, 64],
        [
          { string: 6, fret: 0 },
          { string: 5, fret: 2 },
          { string: 4, fret: 2 },
        ],
        [null, 2, 3],
      ],
      [[73], [{ string: 2, fret: 2, slide: true }], undefined],
      [[74], [{ string: 2, fret: 3 }], undefined],
      [[79], undefined, undefined], // no tab data or fingering: neither field
    ]);
    const excerpt = excerptFrom(guitar!, "Lick", 0, 1);
    expect(ExcerptSchema.parse(excerpt)).toEqual(excerpt);
    expect(excerpt).toMatchObject({
      tuning: [40, 45, 50, 55, 59, 64],
      transpose: -12,
    });
    expect(excerpt.notes[4]).toMatchObject({
      frets: { length: 3 },
      fingers: [null, 2, 3],
    });
    // Parts without tab data carry none of it, so older excerpts look the same.
    expect(excerptFrom(melody.parts[0]!, "All")).not.toHaveProperty("tuning");
    expect(
      excerptFrom(melody.parts[0]!, "All").notes.some(
        (n) => "frets" in n || "fingers" in n,
      ),
    ).toBe(false);
  });

  it("reads a capo, a chord missing a fret, and leaves out what it can't use", () => {
    const score =
      parseMusicXml(`<score-partwise><part-list><score-part id="P1"><part-name>Bass</part-name></score-part></part-list><part id="P1"><measure number="1">
      <attributes><divisions>1</divisions><staff-details><staff-lines>4</staff-lines>
        <staff-tuning line="1"><tuning-step>E</tuning-step><tuning-octave>1</tuning-octave></staff-tuning>
        <staff-tuning line="2"><tuning-step>A</tuning-step><tuning-octave>1</tuning-octave></staff-tuning>
        <staff-tuning line="3"><tuning-step>D</tuning-step><tuning-octave>2</tuning-octave></staff-tuning>
        <staff-tuning line="4"><tuning-step>G</tuning-step><tuning-octave>2</tuning-octave></staff-tuning>
        <capo>3</capo></staff-details></attributes>
      <note><pitch><step>G</step><octave>1</octave></pitch><duration>1</duration><notations><technical><string>4</string><fret>0</fret><fingering>1</fingering></technical></notations></note>
      <note><chord/><pitch><step>D</step><octave>2</octave></pitch><duration>1</duration></note>
      <note><pitch><step>C</step><octave>2</octave></pitch><duration>1</duration><notations><technical><string>40</string><fret>2</fret></technical></notations></note>
      <note><pitch><step>C</step><octave>2</octave></pitch><duration>1</duration><notations><technical><string>3</string><fret>x</fret><fingering>7</fingering></technical></notations></note>
      <note><pitch><step>C</step><octave>2</octave></pitch><duration>1</duration><notations><technical><string>3</string><fret>2</fret><bend><bend-alter>-1</bend-alter></bend></technical></notations></note>
    </measure></part></score-partwise>`);
    const [bass] = score.parts;
    expect(bass).toMatchObject({ tuning: [28, 33, 38, 43], capo: 3 });
    expect(bass!.notes.map((n) => n.frets)).toEqual([
      [{ string: 4, fret: 0 }, null],
      undefined,
      undefined,
      [{ string: 3, fret: 2 }],
    ]);
    expect(bass!.notes.map((n) => n.fingers)).toEqual([
      [1, null],
      undefined,
      undefined,
      undefined,
    ]); // "7" isn't a finger
    expect(ExcerptSchema.parse(excerptFrom(bass!, "Bass"))).toMatchObject({
      capo: 3,
    });
  });

  it("keeps piano fingering, which has no string or fret", () => {
    const score =
      parseMusicXml(`<score-partwise><part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list><part id="P1"><measure number="1">
      <attributes><divisions>1</divisions></attributes>
      <note><pitch><step>C</step><octave>4</octave></pitch><duration>1</duration><notations><technical><fingering>1</fingering></technical></notations></note>
      <note><chord/><pitch><step>G</step><octave>4</octave></pitch><duration>1</duration><notations><technical><fingering>5</fingering></technical></notations></note>
      <note><pitch><step>D</step><octave>4</octave></pitch><duration>1</duration><notations><technical><fingering substitution="yes">2</fingering></technical></notations></note>
    </measure></part></score-partwise>`);
    expect(
      score.parts[0]!.notes.map((n) => [n.pitches, n.fingers, n.frets]),
    ).toEqual([
      [[60, 67], [1, 5], undefined],
      [[62], [2], undefined],
    ]);
  });

  it("still reads excerpts saved before tab data", () => {
    const old = {
      title: "Old",
      part: "Flute",
      clef: "treble",
      tempo: null,
      tempoMarks: [],
      measures: [
        {
          number: "1",
          start: 0,
          length: 4,
          meter: { beats: 4, unit: 4 },
          key: null,
        },
      ],
      notes: [{ start: 0, length: 1, measure: 0, pitches: [60] }],
    };
    expect(ExcerptSchema.parse(old)).toEqual(old);
    expect(
      ExcerptSchema.safeParse({
        ...old,
        notes: [{ ...old.notes[0], frets: [{ string: 13, fret: 0 }] }],
      }).success,
    ).toBe(false);
  });

  it("reads compressed .mxl files", async () => {
    const bytes = fixture("melody.mxl");
    const score = await readScoreFile({
      name: "melody.mxl",
      arrayBuffer: async () =>
        bytes.buffer.slice(
          bytes.byteOffset,
          bytes.byteOffset + bytes.byteLength,
        ) as ArrayBuffer,
    });
    expect(score).toEqual(melody);
  });

  it("explains files it can't use", () => {
    expect(() => parseMusicXml("<html><body/></html>")).toThrow(
      /doesn't look like a MusicXML score/,
    );
    expect(() => parseMusicXml("<score-timewise/>")).toThrow(/timewise/);
    expect(() =>
      parseMusicXml("<score-partwise><part-list/></score-partwise>"),
    ).toThrow(/no parts with notes/);
    expect(() => parseXml("<a><b></a>")).toThrow(/doesn't match/);
    expect(() => parseXml("<a>")).toThrow(/never closed/);
  });

  it("refuses a closing tag with no > instead of reading forever, and keeps an out-of-range character reference as written (bug hunt 15 December)", () => {
    expect(() => parseXml("<a></a \n")).toThrow(/never ends/);
    expect(parseXml("<a>&#x110000;&#65;</a>").text).toBe("&#x110000;A");
  });

  it("reads MusicXML saved as UTF-16 (little- or big-endian, with a byte order mark)", async () => {
    const xml = fixture("melody.musicxml")
      .toString("utf8")
      .replace(/encoding="UTF-8"/i, 'encoding="UTF-16"');
    const le = Buffer.concat([
      Buffer.from([0xff, 0xfe]),
      Buffer.from(xml, "utf16le"),
    ]);
    const be = Buffer.from(le);
    be.swap16();
    for (const [name, bytes] of [
      ["melody.musicxml", le],
      ["melody.xml", be],
      ["no-extension", le],
    ] as const) {
      const score = await readScoreFile({
        name,
        arrayBuffer: async () =>
          bytes.buffer.slice(
            bytes.byteOffset,
            bytes.byteOffset + bytes.byteLength,
          ) as ArrayBuffer,
      });
      expect(score.title).toBe("Little Tune & Friends");
    }
  });

  it("reads an older file in the encoding it names", async () => {
    const xml = fixture("melody.musicxml")
      .toString("utf8")
      .replace(/encoding="UTF-8"/i, 'encoding="ISO-8859-1"')
      .replace("Little Tune", "Petite Mélodie");
    const bytes = Uint8Array.from(Buffer.from(xml, "latin1"));
    const score = await readScoreFile({
      name: "melody.musicxml",
      arrayBuffer: async () => bytes.buffer,
    });
    expect(score.title).toContain("Petite Mélodie");
  });

  describe("what a tool can't be sent", () => {
    const score = (measures: string) =>
      parseMusicXml(`<score-partwise><part-list>
        <score-part id="P1"><part-name>Voice</part-name></score-part></part-list>
        <part id="P1">${measures}</part></score-partwise>`).parts[0]!;
    const bar = (number: number, quarters: number, inside = "") =>
      `<measure number="${number}"><attributes><divisions>1</divisions></attributes>${inside}
        <note><pitch><step>C</step><octave>4</octave></pitch><duration>${quarters}</duration></note></measure>`;
    const tempo = (bpm: number) => `<sound tempo="${bpm}"/>`;

    it("leaves out a tempo no one plays at, also in a passage kept before", () => {
      const part = score(
        bar(1, 4, tempo(5000)) + bar(2, 4, tempo(90)) + bar(3, 4, tempo(2)),
      );
      expect(part.tempoMarks).toEqual([{ start: 4, bpm: 90 }]);
      const kept = {
        ...part,
        tempoMarks: [
          { start: 0, bpm: 5000 },
          { start: 4, bpm: 90 },
          { start: 8, bpm: 2 },
        ],
      };
      expect(ExcerptSchema.parse(excerptFrom(kept, "Kept"))).toMatchObject({
        tempo: 90,
        tempoMarks: [{ start: 4, bpm: 90 }],
      });
    });

    it("keeps the first 200 tempo marks", () => {
      const part = score(
        Array.from({ length: 250 }, (_, i) =>
          bar(i + 1, 4, tempo(60 + i)),
        ).join(""),
      );
      expect(
        ExcerptSchema.parse(excerptFrom(part, "Rubato")).tempoMarks,
      ).toHaveLength(200);
    });

    it("says which bar is too long", () => {
      const part = score(bar(1, 4) + bar(2, 80) + bar(3, 4));
      expect(() => excerptFrom(part, "Chant")).toThrow(
        "Bar 2 is too long to use as a passage.",
      );
      ExcerptSchema.parse(excerptFrom(part, "Chant", 2, 2));
    });
  });
});
