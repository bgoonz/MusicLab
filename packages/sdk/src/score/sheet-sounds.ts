import { SAMPLED_INSTRUMENTS, type SampledDrum } from "../sound/sound-catalog";

/**
 * What each part of a MusicXML score is played on, so a score plays as its band (20 December 2026, Bryan:
 * Song Studio's score played every part on the piano, the drums too). The part list names each part's
 * instrument (its General MIDI program, its MusicXML sound); a drum part (MIDI channel 10, a drum sound or
 * a percussion clef) plays the sampled kit, each note by where it sits on the staff.
 */

/** A part's instrument, as the score says. */
export interface SheetPartSound {
  name: string;
  /** General MIDI program, 0–127. */
  program?: number;
  /** MusicXML's instrument sound ("pluck.bass.electric"). */
  sound?: string;
  drums: boolean;
}

const tag = (body: string, name: string) =>
  new RegExp(`<${name}\\b[^>]*>\\s*([^<]*?)\\s*</${name}>`).exec(body)?.[1];

/** Each part's instrument, in the order of the score's parts. */
export function partSounds(xml: string): SheetPartSound[] {
  const list = /<part-list\b[^>]*>([\s\S]*?)<\/part-list>/.exec(xml)?.[1] ?? "";
  const out: SheetPartSound[] = [];
  for (const m of list.matchAll(
    /<score-part\b[^>]*\bid="([^"]+)"[^>]*>([\s\S]*?)<\/score-part>/g,
  )) {
    const [, id, body] = m as unknown as [string, string, string];
    const program = Number(tag(body, "midi-program"));
    const channel = tag(body, "midi-channel");
    const sound = tag(body, "instrument-sound");
    // The part's own first clef.
    const at = xml.indexOf(`<part id="${id}"`);
    const clef =
      at < 0
        ? ""
        : (/<clef\b[^>]*>([\s\S]*?)<\/clef>/.exec(
            xml.slice(at, at + 20_000),
          )?.[1] ?? "");
    out.push({
      name: tag(body, "part-name") ?? "",
      ...(program >= 1 && program <= 128 ? { program: program - 1 } : {}),
      ...(sound ? { sound } : {}),
      drums:
        channel === "10" ||
        /^drum\./.test(sound ?? "") ||
        /<sign>\s*percussion\s*<\/sign>/.test(clef),
    });
  }
  return out;
}

/** The instruments the app has, by program. */
const BY_PROGRAM = new Map<number, string>(
  SAMPLED_INSTRUMENTS.map((i) => [i.program, i.id]),
);

/** Programs the app has no sound for: the nearest it has, family by family (General MIDI's groups of eight). */
function nearProgram(program: number): string {
  const family = Math.floor(program / 8);
  if (program === 4 || program === 5) return "electric-piano";
  if (program === 24) return "nylon-guitar";
  if (program === 25) return "steel-guitar";
  if (program === 32) return "acoustic-bass";
  if (program === 44 || program === 45) return "strings";
  return (
    [
      "piano", // pianos
      "vibraphone", // chromatic percussion
      "organ",
      "electric-guitar",
      "electric-bass",
      "strings",
      "strings", // ensembles
      "trumpet", // brass
      "alto-sax", // reeds
      "flute", // pipes
      "flute", // synth leads
      "strings", // synth pads
    ][family] ?? "piano"
  );
}

/** MusicXML sounds, by their start, for a part with no program. */
const BY_SOUND: [RegExp, string][] = [
  [/^keyboard\.piano\.electric/, "electric-piano"],
  [/^keyboard\.organ/, "organ"],
  [/^keyboard/, "piano"],
  [/^pluck\.bass\.electric/, "electric-bass"],
  [/^(pluck\.bass|strings\.contrabass)/, "acoustic-bass"],
  [/^pluck\.guitar\.electric/, "electric-guitar"],
  [/^pluck\.guitar\.nylon/, "nylon-guitar"],
  [/^pluck\.guitar/, "steel-guitar"],
  [/^pluck\.banjo/, "banjo"],
  [/^strings\.violin/, "violin"],
  [/^strings\.viola/, "viola"],
  [/^strings\.cello/, "cello"],
  [/^strings/, "strings"],
  [/^voice/, "choir"],
  [/^brass\.trumpet/, "trumpet"],
  [/^brass\.trombone/, "trombone"],
  [/^brass\.tuba/, "tuba"],
  [/^brass\.french-horn/, "french-horn"],
  [/^wind\.flutes\.piccolo/, "piccolo"],
  [/^wind\.flutes/, "flute"],
  [/^wind\.reed\.clarinet/, "clarinet"],
  [/^wind\.reed\.oboe/, "oboe"],
  [/^wind\.reed\.bassoon/, "bassoon"],
  [/^wind\.reed\.saxophone\.soprano/, "soprano-sax"],
  [/^wind\.reed\.saxophone\.tenor/, "tenor-sax"],
  [/^wind\.reed\.saxophone\.baritone/, "baritone-sax"],
  [/^wind\.reed\.saxophone/, "alto-sax"],
  [/^pitched-percussion\.marimba/, "marimba"],
  [/^pitched-percussion/, "vibraphone"],
  [/^synth\.pad/, "strings"],
];

/**
 * The app's instrument for a pitched part: its program when the app has that sound, the nearest one it has
 * otherwise, then its MusicXML sound, then its name (a part called Bass is a bass). Piano when nothing says.
 */
export function instrumentFor(part: SheetPartSound): string {
  if (part.program !== undefined)
    return BY_PROGRAM.get(part.program) ?? nearProgram(part.program);
  if (part.sound) {
    const found = BY_SOUND.find(([re]) => re.test(part.sound!));
    if (found) return found[1];
  }
  if (/\bbass\b/i.test(part.name)) return "electric-bass";
  if (/guitar/i.test(part.name)) return "electric-guitar";
  return "piano";
}

/**
 * The drum a note on a drum staff plays, by where it sits (the usual drum key, written pitch): the kick in
 * the bottom space, the snare in the third space, the hi-hat above the staff, toms between, cymbals above.
 */
const DRUM_KEY: [number, SampledDrum][] = [
  [62, "pedal-hat"], // D4
  [64, "kick"], // E4
  [65, "kick"], // F4
  [67, "tom-low"], // G4
  [69, "tom-low"], // A4
  [71, "tom-mid"], // B4
  [72, "snare"], // C5
  [74, "tom-mid"], // D5
  [76, "tom-high"], // E5
  [77, "ride"], // F5
  [79, "hat"], // G5
  [81, "crash"], // A5
];
export function drumAt(midi: number): SampledDrum {
  let best = DRUM_KEY[0]!;
  for (const key of DRUM_KEY)
    if (Math.abs(key[0] - midi) < Math.abs(best[0] - midi)) best = key;
  return best[1];
}
