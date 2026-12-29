import type { Drawing } from "./Art";

/**
 * The template cards' drawings: pen-and-ink engravings (Bryan, 28 December 2026), one SVG file per template
 * in engraved/. They are files, not markup in the bundle, because together they are 340 KB: a page fetches
 * only the ones it shows. `<use>` keeps them part of the page, so their var(--art-…) fills follow the theme.
 */
const FILES = import.meta.glob<string>("./engraved/*.svg", {
  query: "?url&no-inline",
  import: "default",
  eager: true,
});

/** Every engraving, by template file. */
export const ENGRAVED: Readonly<Record<string, Drawing>> = Object.fromEntries(
  Object.entries(FILES).map(([path, url]) => [
    path.slice("./engraved/".length, -".svg".length),
    { svg: `<use href="${url}#a"/>`, width: 160, height: 100, file: true },
  ]),
);

/** One template's engraving; a name without a file is a mistake in the code. */
export function engraved(file: string): Drawing {
  const drawing = ENGRAVED[file];
  if (!drawing) throw new Error(`No engraving for ${file}`);
  return drawing;
}
