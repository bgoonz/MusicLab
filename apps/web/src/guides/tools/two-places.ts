/**
 * Where a guide's one tool shows (ToolGuidePage.tsx): at the top of the page, or in the place kept for it below the
 * guide. It is one running tool that changes places, never two, and it changes only while nobody can see it.
 */
export type Place = "top" | "below";

/** A place's edges in the window, as getBoundingClientRect gives them. */
export interface Edges {
  top: number;
  bottom: number;
}

/** How far past the top edge the first place must be before the tool leaves it. */
const LEAVES = 500;
/**
 * How near the window it may come before the tool is back in it: less, so nothing goes back and forth at the edge,
 * and more than a fast scroll covers in one step, so nobody sees it arrive.
 */
const RETURNS = 400;

const inView = (edges: Edges, height: number) =>
  edges.bottom > 0 && edges.top < height;

/**
 * The place the tool belongs in now. It stays put while any part of it is in view, or while it is `busy` (full
 * screen, recording, a panel or a question open).
 */
export function nextPlace(
  place: Place,
  {
    top,
    below,
    height,
    busy,
  }: { top: Edges; below: Edges; height: number; busy: boolean },
): Place {
  if (busy || inView(place === "top" ? top : below, height)) return place;
  if (inView(below, height)) return "below";
  if (inView(top, height)) return "top";
  if (place === "top") return top.bottom < -LEAVES ? "below" : "top";
  return top.bottom > -RETURNS ? "top" : "below";
}
