import "./art.css";

/**
 * Practice Lab's drawings (docs/design-system.md#drawings): ink outlines, marigold fills and a soft shape
 * behind. Line art in our own colours, so it stays sharp at any size and follows the dark theme. The markup
 * comes only from the constants in this folder.
 */
export interface Drawing {
  /** The SVG's inside, drawn with art.css's classes. */
  svg: string;
  width: number;
  height: number;
  /** The colour family: marigold (default), violet or peach. */
  tint?: "violet" | "peach";
}

/** A decoration: the words next to it say what it is, so screen readers skip it. */
export function Art({
  drawing,
  className,
}: {
  drawing: Drawing;
  className?: string;
}) {
  return (
    <svg
      className={["art", drawing.tint && `art-${drawing.tint}`, className]
        .filter(Boolean)
        .join(" ")}
      viewBox={`0 0 ${drawing.width} ${drawing.height}`}
      aria-hidden="true"
      focusable="false"
      dangerouslySetInnerHTML={{ __html: drawing.svg }}
    />
  );
}
