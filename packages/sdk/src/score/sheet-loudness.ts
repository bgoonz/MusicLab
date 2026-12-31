/**
 * How loud each note of a MusicXML score is played: a note's own `dynamics`, MusicXML's percentage of a forte (a
 * MIDI velocity of 90). Song Studio writes it from the recording (song/musicxml.ts), so its score plays with the
 * recording's balance. OpenSheetMusicDisplay doesn't read it, so it is read here, by the note's place.
 *
 * Only a score this app wrote is played by it: notation programs write `dynamics` too, on some notes or on all, and
 * their scores play as they always have, every note alike.
 */

/** The program a score says it was written by (MusicXML's `software`), when it is this app. */
export const WRITER = "Practice Lab";
/** Written here and not saved again by another program, which names itself. */
const ours = (xml: string) => {
  const by = [...xml.matchAll(/<software>\s*([^<]*?)\s*<\/software>/g)];
  return by.length === 1 && by[0]![1] === WRITER;
};

/** MusicXML's 100 % in the 0 to 1 the app plays with. */
const FORTE = 90 / 127;

export const dynamicsOf = (loudness: number) =>
  Math.round((loudness / FORTE) * 1000) / 10;

/** A note by its part, its bar (both from 0), its place in the bar in whole notes, and its written pitch. */
export const noteKey = (
  part: number,
  measure: number,
  place: number,
  midi: number,
) => `${part}:${measure}:${Math.round(place * 960)}:${midi}`;

const STEPS: Record<string, number> = {
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
  A: 9,
  B: 11,
};
const value = (body: string, name: string) =>
  new RegExp(`<${name}>\\s*([^<\\s]+)\\s*</${name}>`).exec(body)?.[1];

/** Each note's loudness (0 to 1) by its `noteKey`; empty for another program's score, or when its notes say none. */
export function noteLoudness(xml: string): Map<string, number> {
  const loud = new Map<string, number>();
  if (!ours(xml) || !/<note\b[^>]*\sdynamics=/.test(xml)) return loud;
  let part = -1;
  for (const [, inPart] of xml.matchAll(
    /<part\s[^>]*>([\s\S]*?)<\/part>/g,
  ) as Iterable<[string, string]>) {
    part++;
    let divisions = 1;
    let measure = -1;
    for (const [, bar] of inPart.matchAll(
      /<measure\b[^>]*>([\s\S]*?)<\/measure>/g,
    ) as Iterable<[string, string]>) {
      measure++;
      let at = 0;
      let start = 0;
      for (const m of bar.matchAll(
        /<divisions>\s*(\d+)\s*<\/divisions>|<(note|backup|forward)\b([^>]*)>([\s\S]*?)<\/\2>/g,
      )) {
        if (m[1]) {
          divisions = Number(m[1]) || 1;
          continue;
        }
        const body = m[4]!;
        const length = Number(value(body, "duration") ?? 0) || 0;
        if (m[2] === "backup") at = Math.max(0, at - length);
        else if (m[2] === "forward") at += length;
        else {
          const chord = /<chord\s*\/>/.test(body);
          if (!chord) start = at;
          const dynamics = Number(
            /\sdynamics="([\d.]+)"/.exec(m[3]!)?.[1] ?? NaN,
          );
          const step =
            STEPS[value(body, "step") ?? value(body, "display-step") ?? ""];
          const octave = Number(
            value(body, "octave") ?? value(body, "display-octave") ?? NaN,
          );
          if (
            Number.isFinite(dynamics) &&
            step !== undefined &&
            Number.isFinite(octave)
          ) {
            const midi =
              12 * (octave + 1) + step + Number(value(body, "alter") ?? 0);
            const key = noteKey(part, measure, start / divisions / 4, midi);
            const level = Math.min(1, (dynamics / 100) * FORTE);
            loud.set(key, Math.max(loud.get(key) ?? 0, level));
          }
          if (!chord) at += length;
        }
      }
    }
  }
  return loud;
}
