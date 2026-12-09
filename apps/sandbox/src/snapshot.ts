// A picture of the tool's page, drawn inside the sandbox when the host asks (the card image of a
// tool built with AI). The page is copied with every element's computed style written inline, put
// in an SVG <foreignObject>, and drawn onto a canvas. Nothing leaves the sandbox but the JPEG.
//
// Only the top of the page is drawn (as tall as the picture's shape allows at the page's width), and
// only the elements that show there are copied, which keeps big tools quick. Canvases, pictures and
// video frames become <img> copies; ::before and ::after become spans. Web fonts from files are
// not available inside an SVG image, so text there falls back to the system font.

const XHTML = "http://www.w3.org/1999/xhtml";
/** Stop copying past this many elements; what is left is rarely on screen. */
const MAX_ELEMENTS = 4_000;
const SKIP = new Set([
  "SCRIPT",
  "NOSCRIPT",
  "TEMPLATE",
  "IFRAME",
  "OBJECT",
  "EMBED",
  "LINK",
  "META",
  "STYLE",
  "TITLE",
  "HEAD",
]);

/** The element's computed style as an inline style attribute. */
function styleText(style: CSSStyleDeclaration) {
  let text = "";
  for (let i = 0; i < style.length; i++) {
    const name = style[i]!;
    // Animations and transitions would replay (or freeze half-way) inside the picture.
    if (name.startsWith("animation") || name.startsWith("transition")) continue;
    text += `${name}:${style.getPropertyValue(name)};`;
  }
  return text;
}

/** A canvas, picture or video frame as a data: URL, or null when the browser won't give it (a tainted canvas). */
function pixels(
  source: HTMLCanvasElement | HTMLImageElement | HTMLVideoElement,
): string | null {
  try {
    if (source instanceof HTMLCanvasElement)
      return source.width && source.height
        ? source.toDataURL("image/png")
        : null;
    if (source instanceof HTMLImageElement && source.src.startsWith("data:"))
      return source.src;
    const width =
      source instanceof HTMLVideoElement
        ? source.videoWidth
        : source.naturalWidth;
    const height =
      source instanceof HTMLVideoElement
        ? source.videoHeight
        : source.naturalHeight;
    if (!width || !height) return null;
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    canvas.getContext("2d")?.drawImage(source, 0, 0);
    return canvas.toDataURL("image/png");
  } catch {
    return null;
  }
}

function pseudo(
  element: Element,
  which: "::before" | "::after",
): HTMLElement | null {
  const style = getComputedStyle(element, which);
  const content = style.content;
  if (!content || content === "none" || content === "normal") return null;
  const span = document.createElementNS(XHTML, "span") as HTMLElement;
  span.setAttribute("style", styleText(style));
  // Only plain quoted text; counters, attr() and images are left empty.
  const text = /^"(.*)"$/s.exec(content)?.[1];
  if (text) span.textContent = text.replace(/\\"/g, '"');
  return span;
}

interface Walk {
  /** The part of the page being drawn, in page coordinates. */
  bottom: number;
  right: number;
  count: number;
}

function copy(node: Node, walk: Walk): Node | null {
  if (node.nodeType === Node.TEXT_NODE)
    return document.createTextNode(node.textContent ?? "");
  if (!(node instanceof Element) || SKIP.has(node.nodeName.toUpperCase()))
    return null;
  if (++walk.count > MAX_ELEMENTS) return null;

  const box = node.getBoundingClientRect();
  const style = getComputedStyle(node);
  if (style.display === "none") return null;
  // Off the drawn area entirely (and not a wrapper whose children may still show).
  const outside =
    box.top + scrollY > walk.bottom || box.left + scrollX > walk.right;
  if (outside && style.position !== "fixed") return null;

  if (
    node instanceof HTMLCanvasElement ||
    node instanceof HTMLVideoElement ||
    (node instanceof HTMLImageElement && !node.src.startsWith("data:image/svg"))
  ) {
    const image = document.createElementNS(XHTML, "img") as HTMLImageElement;
    const src = pixels(node);
    if (src) image.setAttribute("src", src);
    image.setAttribute(
      "style",
      `${styleText(style)}width:${box.width}px;height:${box.height}px;`,
    );
    return image;
  }
  const clone = node.cloneNode(false) as Element;
  // Ids could clash with nothing here, but names and handlers have no place in a picture.
  for (const attribute of [...clone.attributes])
    if (attribute.name.startsWith("on")) clone.removeAttribute(attribute.name);
  clone.setAttribute("style", styleText(style));

  // Form controls show their current state, not the markup's.
  if (node instanceof HTMLInputElement) {
    if (node.type === "checkbox" || node.type === "radio") {
      if (node.checked) clone.setAttribute("checked", "");
      else clone.removeAttribute("checked");
    } else clone.setAttribute("value", node.value);
  } else if (node instanceof HTMLTextAreaElement) {
    clone.textContent = node.value;
    return clone;
  } else if (node instanceof HTMLSelectElement) {
    const option = node.selectedOptions[0];
    const shown = document.createElementNS(XHTML, "option");
    shown.textContent = option?.textContent ?? "";
    clone.append(shown);
    return clone;
  }

  const before = pseudo(node, "::before");
  if (before) clone.append(before);
  for (const child of node.childNodes) {
    const copied = copy(child, walk);
    if (copied) clone.append(copied);
  }
  const after = pseudo(node, "::after");
  if (after) clone.append(after);
  return clone;
}

function load(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("The page could not be drawn."));
    image.src = src;
  });
}

/** Draw the top of the page into a width × height JPEG, as a data: URL. */
export async function snapshotPage(
  width: number,
  height: number,
): Promise<string> {
  const root = document.documentElement;
  const pageWidth = Math.max(1, root.clientWidth);
  const pageHeight = Math.max(1, Math.round((pageWidth * height) / width));
  const walk: Walk = { bottom: pageHeight, right: pageWidth, count: 0 };

  const body = copy(document.body, walk) as HTMLElement | null;
  if (!body) throw new Error("The page is empty.");
  const rootStyle = getComputedStyle(root);
  const bodyStyle = getComputedStyle(document.body);
  // JPEG has no transparency, and a page shorter than the picture leaves room below it: both get the
  // page's own background (the body's, which the browser paints across the whole frame).
  const background =
    [bodyStyle.backgroundColor, rootStyle.backgroundColor].find(
      (color) =>
        color && color !== "rgba(0, 0, 0, 0)" && color !== "transparent",
    ) ?? (root.dataset.theme === "dark" ? "#111318" : "#ffffff");
  // The body becomes a div, placed where the page would be at the top, scrolled to the start.
  const frame = document.createElementNS(XHTML, "div") as HTMLElement;
  frame.setAttribute(
    "style",
    `${styleText(rootStyle)}width:${pageWidth}px;height:${pageHeight}px;overflow:hidden;margin:0;background-color:${background};`,
  );
  const page = document.createElementNS(XHTML, "div");
  page.setAttribute("style", body.getAttribute("style") ?? "");
  page.append(...body.childNodes);
  frame.append(page);

  const markup = new XMLSerializer().serializeToString(frame);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${pageWidth}" height="${pageHeight}"><foreignObject x="0" y="0" width="100%" height="100%">${markup}</foreignObject></svg>`;
  const image = await load(
    `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`,
  );

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("No canvas.");
  context.fillStyle = background;
  context.fillRect(0, 0, width, height);
  context.drawImage(image, 0, 0, width, height);
  // Throws if the browser counts the picture as tainted (some browsers do for foreignObject).
  return canvas.toDataURL("image/jpeg", 0.8);
}
