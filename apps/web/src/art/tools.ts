import {
  BLOB,
  BLOB_2,
  bars,
  beamed,
  card,
  note,
  play,
  rays,
  staff,
} from "./parts";

/** One drawing per ready-made tool. Each is its own export, so a page loads only the ones it shows. */

export const metronome = card(
  `${BLOB}<path class="k" d="M50 88c-6 0-9-4-7-10l14-52c2-7 7-11 13-11h20c6 0 11 4 13 11l14 52c2 6-1 10-7 10z"/><path class="t" style="stroke-width:3" d="M62 32l4 4M71 25l2 5M80 22v6M89 25l-2 5M98 32l-4 4"/><text class="w" x="80" y="54" font-size="17">100</text><path class="x" d="M58 72h44"/><circle class="w" cx="97" cy="72" r="3"/><circle class="y" cx="80" cy="72" r="10"/>${play(79, 72, 5)}`,
);
export const tuner = card(
  `${BLOB_2}<path class="t" d="M48 34c-8 8-8 22 0 30M36 26c-13 14-13 32 0 46M112 34c8 8 8 22 0 30M124 26c13 14 13 32 0 46"/><path class="l" style="stroke-width:13" d="M68 18v26c0 16 24 16 24 0V18M80 58v30"/><path class="t" style="stroke-width:6;stroke:var(--art-paper)" d="M68 18v26c0 16 24 16 24 0V18M80 58v30"/>`,
);
export const chords = card(
  `${BLOB}<text class="i" x="80" y="20" font-size="17">C</text><path class="l" style="stroke-width:6" d="M54 30h52"/><path class="l" style="stroke-width:2" d="M54 30v56M67 30v56M80 30v56M93 30v56M106 30v56M54 48h52M54 67h52M54 86h52"/><circle class="y" cx="93" cy="40" r="6"/><circle class="y" cx="80" cy="58" r="6"/><circle class="y" cx="60" cy="77" r="6"/>`,
);
export const passage = card(
  `${BLOB_2}<rect class="k" x="24" y="26" width="112" height="50" rx="11"/><circle class="y" cx="45" cy="51" r="11"/>${play(44, 51, 5.5)}${bars(66, 51, [8, 16, 26, 14, 30, 20, 10, 24, 16, 8])}`,
  "peach",
);
export const looper = card(
  `${BLOB}<rect class="k" x="22" y="18" width="116" height="30" rx="9"/><rect class="k" x="22" y="53" width="116" height="30" rx="9"/>${play(38, 33, 5, "w")}${play(38, 68, 5, "w")}${bars(54, 33, [6, 12, 18, 10, 16, 8, 14, 18, 8, 12, 6, 10, 5])}${bars(54, 68, [10, 5, 14, 18, 8, 12, 6, 16, 10, 18, 12, 6, 8])}`,
  "violet",
);
export const timing = card(
  `${BLOB_2}<path class="t" d="M22 40h20M16 52h18M24 64h16"/><rect class="i" x="79" y="8" width="18" height="9" rx="3"/><path class="l" style="stroke-width:6" d="M112 24l5 5"/><circle class="p" style="stroke-width:6" cx="88" cy="54" r="33"/><path class="l" d="M88 28v5M88 75v5M62 54h5M109 54h5"/>${play(86, 54, 11, "y")}`,
);
export const pads = card(
  `${BLOB_2}<rect class="k" x="30" y="16" width="100" height="68" rx="11"/><circle class="y" cx="44" cy="29" r="6"/><path class="x" style="opacity:.35" d="M56 29h62"/>${[
    0, 1,
  ]
    .map((row) =>
      [0, 1, 2, 3, 4, 5]
        .map(
          (col) =>
            `<rect class="y" x="${39 + col * 14}" y="${43 + row * 16}" width="11" height="12" rx="3"${"011010100101"[row * 6 + col] === "1" ? "" : ' style="opacity:.3"'}/>`,
        )
        .join(""),
    )
    .join("")}`,
  "violet",
);
const clef = (x: number, y: number, cls = "x", size = 1) =>
  `<path class="${cls}" transform="translate(${x} ${y}) scale(${size})" d="M2 8c-5 0-7-6-3-9 5-4 12 1 9 7-3 6-13 5-14-3-1-9 11-13 12-22 0-5-4-6-6-1-3 8 2 22 4 34 1 6-6 7-8 3"/>`;
export const score = card(
  `${BLOB}<rect class="k" x="20" y="20" width="120" height="60" rx="11"/>${staff(30, 38, 100, "x")}${clef(42, 49)}${note(64, 56, "y", "t")}${beamed(84, 53, "w", "x")}${note(122, 50, "y", "t")}`,
);
export const songStudio = card(
  `${BLOB_2}<rect class="p" x="26" y="14" width="108" height="72" rx="10"/><path class="l" d="M26 32h108"/><circle class="y" cx="37" cy="23" r="3.5"/><circle class="e" cx="48" cy="23" r="3.5"/><rect class="y" x="36" y="40" width="52" height="10" rx="5"/><rect class="i" x="62" y="54" width="62" height="10" rx="5"/><rect class="e" x="44" y="68" width="38" height="10" rx="5"/><path class="l" style="stroke-width:2" d="M78 34v48"/>`,
  "peach",
);
export const chordChanges = card(
  `${BLOB}<rect class="p" x="26" y="24" width="42" height="52" rx="8"/><rect class="g" x="92" y="24" width="42" height="52" rx="8"/><text class="i" x="47" y="58" font-size="23">G</text><text class="d" x="113" y="58" font-size="23">D</text><path class="l" d="M74 42h12l-4-4M86 58H74l4 4"/>`,
);
const keys = (x: number, y: number, lit: readonly number[], width = 98) => {
  const w = width / 7;
  return `<rect class="p" x="${x}" y="${y}" width="${width}" height="54" rx="7"/>${lit
    .map(
      (n) =>
        `<rect class="y" x="${x + n * w + 2.5}" y="${y + 30}" width="${w - 5}" height="20" rx="3"/>`,
    )
    .join("")}<path class="l" style="stroke-width:2" d="${[1, 2, 3, 4, 5, 6]
    .map((n) => `M${x + n * w} ${y + 2}v50`)
    .join("")}"/>${[1, 2, 4, 5, 6]
    .map(
      (n) =>
        `<rect class="i" x="${x + n * w - 4.5}" y="${y}" width="9" height="30" rx="2"/>`,
    )
    .join("")}`;
};
export const fretboard = card(
  `${BLOB_2}<rect class="p" x="20" y="24" width="120" height="52" rx="5"/><path class="l" style="stroke-width:6" d="M32 26v48"/><path class="s" d="M56 25v50M80 25v50M104 25v50M126 25v50"/><path class="l" style="stroke-width:1.5" d="M22 34h116M22 45h116M22 56h116M22 67h116"/><circle class="y" cx="68" cy="34" r="7"/><circle class="i" cx="92" cy="45" r="7"/><circle class="y" cx="92" cy="56" r="7"/><circle class="y" cx="115" cy="67" r="7"/>`,
);
export const earTrainer = card(
  `${BLOB}<path class="g" d="M44 56c-6-24 6-40 24-40s30 14 24 32c-4 12-14 12-16 22-2 12-18 16-24 6"/><path class="l" d="M56 48c-2-12 4-20 12-20s14 7 11 15c-3 6-9 6-10 13"/>${beamed(108, 66)}${rays(122, 30)}`,
);
export const keySignature = card(
  `${BLOB_2}<rect class="p" x="22" y="20" width="116" height="60" rx="9"/>${staff(30, 38, 100, "l")}${clef(44, 49, "l")}<path class="t" style="stroke-width:2.5" d="M66 30v18M72 28v18M62 37l14-4M62 44l14-4M86 40v18M92 38v18M82 47l14-4M82 54l14-4M106 28v18M112 26v18M102 35l14-4M102 42l14-4"/>`,
);
export const keyboard = card(
  `${BLOB}${keys(31, 26, [0, 2, 4])}${rays(80, 18, 0, 0.8)}`,
);
export const noteReader = card(
  `${BLOB}<rect class="p" x="22" y="20" width="116" height="60" rx="9"/>${staff(30, 38, 100, "l")}${clef(44, 49, "l")}${note(80, 53, "y", "t", 1.2)}<text class="i" x="118" y="57" font-size="24">?</text>`,
  "violet",
);
export const polyrhythm = card(
  `${BLOB_2}<circle class="p" cx="80" cy="50" r="38"/><circle class="l" style="stroke-width:2" cx="80" cy="50" r="20"/><circle class="y" cx="80" cy="30" r="6"/><circle class="y" cx="97" cy="60" r="6"/><circle class="y" cx="63" cy="60" r="6"/><circle class="i" cx="80" cy="12" r="6"/><circle class="i" cx="118" cy="50" r="6"/><circle class="i" cx="80" cy="88" r="6"/><circle class="i" cx="42" cy="50" r="6"/><circle class="i" cx="80" cy="50" r="3"/>`,
  "violet",
);
export const randomizer = card(
  `${BLOB}<rect class="p" x="36" y="30" width="46" height="46" rx="10" transform="rotate(-10 59 53)"/><circle class="i" cx="48" cy="45" r="4"/><circle class="i" cx="59" cy="53" r="4"/><circle class="i" cx="70" cy="61" r="4"/><rect class="g" x="84" y="26" width="42" height="42" rx="10" transform="rotate(12 105 47)"/>${beamed(95, 57, "d", "l", 0.85)}`,
);
export const rhythm = card(
  `${BLOB_2}<rect class="k" x="20" y="26" width="120" height="48" rx="11"/><path class="x" style="opacity:.4" d="M30 62h100"/>${note(42, 60, "y", "t")}${beamed(64, 61, "w", "x")}<ellipse class="y" cx="106" cy="60" rx="5.5" ry="4.2"/><path class="t" d="M111 59V38"/><ellipse class="w" cx="124" cy="60" rx="5.5" ry="4.2"/><path class="x" d="M129 59V38"/>`,
  "peach",
);
const mic = (x: number, y: number, size = 1) =>
  `<g transform="translate(${x} ${y}) scale(${size})"><rect class="g" x="-11" y="-30" width="22" height="38" rx="11"/><path class="l" d="M-20-4c0 26 40 26 40 0M0 16v12M-11 28h22M-5-18h10M-5-9h10"/></g>`;
export const playAsWritten = card(
  `${BLOB}<rect class="p" x="26" y="16" width="70" height="70" rx="7"/>${staff(34, 28, 54, "l", 5)}${staff(34, 58, 54, "l", 5)}${note(48, 43, "y", "t", 0.8)}${note(70, 70, "i", "l", 0.8)}${mic(118, 54)}`,
);
export const singBack = card(
  `${BLOB_2}${mic(54, 56, 1.15)}<path class="t" d="M86 40c6 6 6 16 0 22M97 32c10 10 10 28 0 38"/>${note(118, 70)}${note(134, 44, "y", "t", 0.9)}`,
);
export const staffPaper = card(
  `${BLOB}<rect class="p" x="58" y="14" width="56" height="70" rx="5" transform="rotate(8 86 49)"/><rect class="p" x="46" y="16" width="56" height="72" rx="5"/>${staff(54, 26, 40, "l", 4)}${staff(54, 48, 40, "l", 4)}${staff(54, 70, 40, "l", 3)}`,
  "peach",
);
export const staffWriter = card(
  `${BLOB_2}<rect class="p" x="26" y="22" width="92" height="58" rx="7"/>${staff(34, 38, 76, "l")}${note(52, 56, "y", "t")}${note(76, 50)}<path class="g" d="M98 72l6-16 28-34 10 8-28 34z"/><path class="l" d="M104 56l10 8"/>`,
);
export const tab = card(
  `${BLOB}<rect class="p" x="20" y="20" width="120" height="60" rx="9"/><path class="s" d="M28 32h104M28 41h104M28 50h104M28 59h104M28 68h104"/><g font-size="13"><circle class="y" cx="46" cy="41" r="8"/><text class="d" x="46" y="45.500">5</text><circle class="p" cx="72" cy="50" r="8" style="stroke-width:2"/><text class="i" x="72" y="54.500">7</text><circle class="y" cx="98" cy="59" r="8"/><text class="d" x="98" y="63.500">3</text><circle class="p" cx="120" cy="41" r="8" style="stroke-width:2"/><text class="i" x="120" y="45.500">8</text></g>`,
);
export const calculator = card(
  `${BLOB_2}<rect class="p" x="50" y="8" width="60" height="84" rx="10"/><rect class="k" x="58" y="16" width="44" height="22" rx="5"/>${beamed(70, 33, "y", "t", 0.65)}${[0, 1, 2].map((r) => [0, 1, 2].map((col) => `<rect class="${r === 2 && col === 2 ? "y" : "e"}" x="${58 + col * 16}" y="${45 + r * 14}" width="12" height="10" rx="3"/>`).join("")).join("")}`,
);
export const tradeFours = card(
  `${BLOB}<path class="p" d="M34 18h44c6 0 9 3 9 9v20c0 6-3 9-9 9H52L40 67V56h-6c-6 0-9-3-9-9V27c0-6 3-9 9-9z"/><path class="g" d="M82 38h44c6 0 9 3 9 9v20c0 6-3 9-9 9h-6v12L108 76H82c-6 0-9-3-9-9V47c0-6 3-9 9-9z"/>${beamed(44, 45, "i", "l", 0.8)}${beamed(94, 66, "d", "l", 0.85)}`,
);
export const warmUps = card(
  `${BLOB_2}<path class="s" style="stroke-width:4" d="M26 80h24V66h24V52h24V38h24"/>${note(36, 70)}${note(60, 56, "y", "t")}${note(84, 42)}${note(108, 28, "y", "t", 0.9)}<path class="t" d="M132 72V42M124 50l8-9 8 9"/>`,
  "peach",
);
