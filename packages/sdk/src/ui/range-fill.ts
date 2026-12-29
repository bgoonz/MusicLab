/**
 * How far along each slider is, as --lab-fill (0 to 1) on the <input type="range">, so the phone track
 * (styles.ts) can be coloured up to the handle. Firefox has ::-moz-range-progress; Safari and Chrome have
 * nothing a drawn track can use. Covers every slider in the tool: the SDK's own and a tool's plain ones.
 */
const FILL = "--lab-fill";

/** Where a value stands between min and max, 0 to 1 (the browser's defaults are 0 and 100). */
export function rangeFill(value: string, min: string, max: string) {
  const from = min === "" ? 0 : Number(min);
  const to = max === "" ? 100 : Number(max);
  const at = (Number(value) - from) / (to - from);
  return Number.isFinite(at) ? Math.min(1, Math.max(0, at)) : 0;
}

const paint = (input: HTMLInputElement) =>
  input.style.setProperty(
    FILL,
    String(rangeFill(input.value, input.min, input.max)),
  );

const watched = new WeakSet<HTMLInputElement>();

/** Paint a slider now, when it is dragged, and when the tool's code sets its value (which fires no event). */
function watch(input: HTMLInputElement) {
  if (!watched.has(input)) {
    watched.add(input);
    const own = Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value",
    );
    if (own?.get && own.set)
      Object.defineProperty(input, "value", {
        configurable: true,
        enumerable: true,
        get: () => own.get!.call(input) as string,
        set: (value: string) => {
          own.set!.call(input, value);
          paint(input);
        },
      });
    input.addEventListener("input", () => paint(input));
  }
  paint(input);
}

const SLIDERS = 'input[type="range"]';

/** Watch every slider in the page, those added later too. Called once per page. */
export function fillRanges(root: Document) {
  if (typeof MutationObserver === "undefined") return;
  root.querySelectorAll<HTMLInputElement>(SLIDERS).forEach(watch);
  new MutationObserver((changes) => {
    for (const change of changes) {
      const nodes = change.type === "childList" ? change.addedNodes : [change.target];
      for (const node of nodes) {
        if (!(node instanceof Element)) continue;
        if (node.matches(SLIDERS)) watch(node as HTMLInputElement);
        else if (node.firstElementChild && change.type === "childList")
          node.querySelectorAll<HTMLInputElement>(SLIDERS).forEach(watch);
      }
    }
  }).observe(root, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["min", "max", "value", "type"],
  });
}
