import type { Drawing } from "./Art";
import { beamed, note, play, rays, staff } from "./parts";

/** The larger drawings at the top of a page, and the small ones on Pricing and Guides. */

export const scene = (svg: string, width = 320, height = 200): Drawing => ({
  svg,
  width,
  height,
});

/** An upright metronome, its foot at x, y. */
export const metronome = (
  x: number,
  y: number,
  size = 1,
  body = "p",
  base = "g",
  rod = "l",
) =>
  `<g transform="translate(${x} ${y}) scale(${size})"><path class="${body}" d="M-40 0c-6 0-9-4-7-10l24-92c2-7 7-10 13-10h20c6 0 11 3 13 10l24 92c2 6-1 10-7 10z"/><path class="${base}" d="M-40 0c-6 0-9-4-7-10l6-23h82l6 23c2 6-1 10-7 10z"/><path class="s" style="stroke-width:3" d="M0-98v60M-7-88h14M-7-76h14M-7-64h14M-7-52h14"/><path class="${rod}" style="stroke-width:4" d="M0-36l26-62"/><path class="g" d="M11-74l12-6 5 11-12 6z" transform="rotate(-12 18-70)"/></g>`;

/** An open laptop, its screen's middle at x, y; `inside` is drawn on the screen. */
export const laptop = (
  x: number,
  y: number,
  size: number,
  inside: string,
  screen = "p",
) =>
  `<g transform="translate(${x} ${y}) scale(${size})"><rect class="${screen}" style="stroke:var(--art-ink);stroke-width:4" x="-64" y="-44" width="128" height="84" rx="8"/><path class="p" style="stroke-width:4" d="M-64 40h128l16 18c2 3 0 6-4 6H-76c-4 0-6-3-4-6z"/><path class="s" d="M-50 48H50"/>${inside}</g>`;

const logo = (line = "t") =>
  `<path class="${line}" d="M-15 20L-6-22H6l9 42zM-2 11L11-13"/>${rays(-32, -2, -60, 0.8)}${rays(32, -2, 60, 0.8)}`;

const tile = (x: number, y: number, turn: number, inside: string) =>
  `<g transform="translate(${x} ${y}) rotate(${turn})"><rect class="p" x="-23" y="-21" width="46" height="42" rx="9"/>${inside}</g>`;

export const buildScene = scene(
  `<path class="b" d="M10 170C30 130 60 120 92 84s70-74 128-70 96 60 92 108-30 62-84 66-226 14-218-18z"/>${laptop(178, 122, 1.05, logo(), "k")}${tile(84, 62, -12, play(-1, 0, 8, "i"))}${tile(160, 34, -4, beamed(-10, 9, "i", "l", 0.8))}${tile(240, 46, 10, '<path class="l" d="M-10-9V9M0-9V9M10-9V9"/><circle class="y" cx="-10" cy="3" r="4"/><circle class="y" cy="-4" r="4"/><circle class="y" cx="10" cy="4" r="4"/>')}`,
);
export const templatesScene = scene(
  `<path class="b" d="M0 168c30-44 78-58 124-40s64-52 120-60 76 30 76 60v62H0z"/><path class="y" style="opacity:.45" d="M120 190c26-48 70-40 104-60s66-30 96-18v78z"/>${metronome(196, 168, 1.05, "k", "k", "t")}${rays(120, 62, -40, 1.3)}`,
);
export const communityScene = scene(
  `<path class="b" d="M14 116C4 72 46 62 78 66s36-46 92-48 62 30 88 46 62 20 52 64-72 46-146 46S24 160 14 116z"/><g transform="rotate(-12 62 100)"><rect class="p" x="26" y="70" width="72" height="62" rx="6"/><path class="l" style="stroke-width:2" d="M44 72v58M62 72v58M80 72v58"/><path class="i" d="M39 70h10v36H39zM57 70h10v36H57zM75 70h10v36H75z"/></g>${laptop(166, 98, 1.05, logo())}<g transform="rotate(16 270 100)"><path class="p" d="M262 98h18v78h-18z"/><path class="g" d="M258 98c-6-22-4-48 4-62 6-8 18-6 20 4 4 20 4 40-2 58z"/><path class="l" d="M252 52h8M251 68h8M253 84h7M284 52h8M284 68h8M283 84h8M262 118h18M262 138h18M262 158h18"/></g>${rays(166, 24, 0, 1.2)}`,
);
export const lessonsScene = scene(
  `<ellipse class="b" cx="160" cy="142" rx="146" ry="44"/><g transform="rotate(-7 166 96)"><rect class="p" style="stroke-width:4" x="112" y="26" width="112" height="140" rx="11"/><path class="l" d="M134 54h44"/><path class="t" d="M134 64h62"/><path class="s" style="stroke-width:4" d="M158 90h46M158 114h40M158 138h44"/><rect class="p" x="132" y="82" width="15" height="15" rx="3"/><rect class="p" x="132" y="106" width="15" height="15" rx="3"/><rect class="p" x="132" y="130" width="15" height="15" rx="3"/><path class="t" d="M135 89l4 5 10-13"/><path class="l" style="stroke-width:4" d="M104 46h14M104 68h14M104 90h14M104 112h14M104 134h14"/></g><g transform="rotate(16 92 158)"><path class="k" d="M50 150h76v16H50z"/><path class="g" d="M36 150h16v16H36c-5 0-5-16 0-16z"/><path class="p" d="M126 150l20 8-20 8z"/></g><path class="g" d="M252 168c-8-2-4-12 4-24 8-10 16-12 26-4s16 20 10 26-30 5-40 2z"/>${rays(262, 42, 34, 1.3)}`,
);
export const videosScene = scene(
  `<ellipse class="b" cx="160" cy="160" rx="140" ry="30"/><g transform="rotate(-5 160 100)">${laptop(160, 92, 1.4, `<rect style="fill:#e2573b" x="-21" y="-26" width="42" height="30" rx="8"/>${play(-1, -11, 7, "w")}<path class="s" style="stroke-width:4" d="M-44 24h88"/><circle class="i" cx="-20" cy="24" r="4.500"/>`)}</g>${rays(274, 40, 40, 1.3)}`,
);
export const pricingScene = scene(
  `<path class="b" d="M10 120C0 76 44 72 74 58s50-50 108-40 48 46 84 58 60 40 34 62-72 22-130 22S20 164 10 120z"/>${metronome(82, 156, 1.1)}<rect class="p" style="stroke-width:4" x="146" y="66" width="74" height="78" rx="11"/><rect class="k" x="156" y="76" width="54" height="42" rx="6"/><path class="t" style="stroke-width:3" d="M161 98h10l5-12 8 22 6-14 4 4h11"/><path class="l" d="M177 132h12"/><rect class="p" style="stroke-width:4" x="236" y="80" width="64" height="66" rx="13"/><path class="l" d="M252 104a18 18 0 1 1-2 14M251 94v11h11"/>${play(267, 113, 7, "y")}${rays(296, 56, 34)}`,
);
export const guidesScene = scene(
  `<path class="b" d="M16 162C6 112 60 108 84 70s60-64 106-46 42 56 80 70 44 78 18 78H30c-8 0-13-4-14-10z"/><path class="l" d="M10 174h300"/><rect class="g" x="38" y="150" width="84" height="22" rx="5"/><rect class="p" x="46" y="126" width="72" height="22" rx="5"/><path class="l" d="M56 150v22M62 126v22"/><g transform="rotate(8 234 110)"><rect class="p" x="194" y="52" width="80" height="114" rx="5"/>${beamed(220, 106, "i", "l", 1.2)}<path class="s" d="M208 124h50M208 136h50M208 148h34"/></g>${metronome(152, 172, 1.2)}${rays(84, 50, -40, 1.3)}`,
);

const small = (svg: string) => scene(svg, 120, 72);
const SMALL_BLOB = '<ellipse class="b" cx="60" cy="50" rx="52" ry="20"/>';
export const deviceArt = small(
  `${SMALL_BLOB}${laptop(58, 36, 0.52, '<path class="t" style="stroke-width:6" d="M-15 22L-6-24H6l9 46zM-2 11L11-13"/>', "k")}${rays(104, 14, 34, 0.7)}`,
);
export const cloudArt = small(
  `${SMALL_BLOB}<path class="p" d="M36 62c-20 0-20-26-3-27 1-22 33-26 39-7 16-4 25 12 17 22 6 6 0 12-7 12z"/><path class="g" d="M50 56l5-24h8l5 24z"/><path class="l" d="M59 50V38"/>${rays(96, 14, 34, 0.7)}`,
);
const coin = (x: number, y: number) =>
  `<path class="g" d="M${x - 16} ${y}v7c0 8 32 8 32 0v-7"/><ellipse class="g" cx="${x}" cy="${y}" rx="16" ry="6"/>`;
export const coinsArt = small(
  `${SMALL_BLOB}${coin(76, 50)}${coin(76, 40)}${coin(76, 30)}${coin(76, 20)}${coin(42, 52)}${coin(42, 42)}<ellipse class="p" cx="42" cy="42" rx="16" ry="6"/>${rays(102, 14, 34, 0.7)}`,
);
export const calendarArt = small(
  `${SMALL_BLOB}<rect class="p" x="34" y="14" width="50" height="46" rx="7"/><path class="g" d="M41 14h36c5 0 7 2 7 7v7H34v-7c0-5 2-7 7-7z"/><path class="l" d="M46 9v9M72 9v9"/><path class="s" style="stroke-width:4" d="M44 38h1M54 38h1M64 38h1M74 38h1M44 48h1M54 48h1M64 48h1"/>${rays(102, 18, 34, 0.7)}`,
);
export const checkedArt = small(
  `${calendarArt.svg}<circle class="g" cx="84" cy="56" r="11"/><path class="l" d="M79 56l4 4 7-8"/>`,
);
export const bookArt = small(
  `${SMALL_BLOB}<path class="g" d="M22 20c14-6 28-5 38 3 10-8 24-9 38-3v42c-14-5-28-4-38 3-10-7-24-8-38-3z"/><path class="p" d="M28 14c12-4 24-2 32 5 8-7 20-9 32-5v40c-12-4-24-2-32 5-8-7-20-9-32-5z"/><path class="l" d="M60 19v40"/><path class="s" d="M36 26c6-1 11 0 16 3M36 35c6-1 11 0 16 3M36 44c6-1 11 0 16 3M84 26c-6-1-11 0-16 3M84 35c-6-1-11 0-16 3M84 44c-6-1-11 0-16 3"/>${rays(102, 12, 34, 0.7)}`,
);
export const timerArt = small(
  `${SMALL_BLOB}<rect class="i" x="54" y="3" width="12" height="6" rx="2"/><circle class="p" style="stroke-width:4" cx="60" cy="38" r="25"/><path class="y" d="M60 38V18a20 20 0 0 1 20 20z"/><path class="l" d="M60 38V20M60 38h8"/>${rays(98, 14, 34, 0.7)}`,
);
export const playArt = small(
  `${SMALL_BLOB}<circle class="g" cx="60" cy="36" r="25"/>${play(58, 36, 11)}${rays(98, 14, 34, 0.7)}`,
);
export const fileArt = small(
  `${SMALL_BLOB}<path class="g" d="M26 18c0-4 2-6 6-6h16l7 7h33c4 0 6 2 6 6v32c0 4-2 6-6 6H32c-4 0-6-2-6-6z"/><path class="p" d="M26 32h68v25c0 4-2 6-6 6H32c-4 0-6-2-6-6z"/>${note(56, 54, "i", "l", 0.8)}${rays(104, 14, 34, 0.7)}`,
);
export const shareArt = small(
  `${SMALL_BLOB}<circle class="p" cx="42" cy="24" r="11"/><circle class="g" cx="76" cy="24" r="11"/><path class="p" d="M22 62c0-30 40-30 40 0z"/><path class="g" d="M58 62c0-30 40-30 40 0z"/>${rays(102, 14, 34, 0.7)}`,
);
/** An empty staff with room for the first thing. */
export const emptyArt = small(
  `${SMALL_BLOB}${staff(22, 22, 76, "s", 8)}${note(48, 46, "y", "t")}${note(74, 38)}`,
);

/** The soft hill behind a page's drawing. */
export const HILL =
  '<path class="b" d="M14 168C-2 112 48 92 84 76s62-54 118-44 52 46 82 66 42 84 10 84H32c-9 0-15-5-18-14z"/>';

/** A lead pulled out of its socket: a page that isn't there, or didn't load. */
export const lostScene = scene(
  `${HILL}<path class="l" style="stroke-width:6" d="M14 152c40 24 60-30 92-30"/><rect class="g" x="104" y="104" width="46" height="36" rx="8"/><path class="p" d="M150 114h30l8 8-8 8h-30z"/><path class="l" d="M164 114v16"/><rect class="p" x="226" y="78" width="62" height="88" rx="12"/><circle class="k" cx="250" cy="122" r="13"/><circle class="y" cx="250" cy="122" r="5"/><path class="s" style="stroke-width:4" d="M274 96v52"/><path class="t" d="M200 96l-6-14M212 90l2-14M200 148l-6 14M212 154l2 14"/>`,
);
