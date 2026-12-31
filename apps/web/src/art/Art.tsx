import { useSyncExternalStore } from "react";
import "./art.css";

/**
 * Practice Lab's drawings (docs/design-system.md#drawings): ink outlines, marigold fills and a soft shape
 * behind. Line art in our own colours, so it stays sharp at any size and follows the dark theme. The markup
 * comes only from the constants in this folder, and from engraving.ts, which lets nothing but shapes through.
 */
export interface Drawing {
  /** The SVG's inside, drawn with art.css's classes. */
  svg: string;
  /** Its shapes are in a file of their own (engraved.ts), fetched only where drawings show. */
  file?: boolean;
  width: number;
  height: number;
  /** The colour family: marigold (default), violet or peach. */
  tint?: "violet" | "peach";
}

/** Where art.css hides every drawing: keep the two the same. */
const NO_DRAWINGS =
  "(max-width: 720px), (max-width: 1020px) and (max-height: 500px)";
const media = () =>
  typeof matchMedia === "function" ? matchMedia(NO_DRAWINGS) : null;
function onMedia(changed: () => void) {
  const query = media();
  query?.addEventListener("change", changed);
  return () => query?.removeEventListener("change", changed);
}

/** Whether this screen hides every drawing: it needn't fetch any either. Changes when a phone is turned. */
export const useNoDrawings = () =>
  useSyncExternalStore(
    onMedia,
    () => media()?.matches ?? false,
    () => false,
  );

/** A decoration: the words next to it say what it is, so screen readers skip it. */
export function Art({
  drawing,
  className,
  testId,
}: {
  drawing: Drawing;
  className?: string;
  testId?: string;
}) {
  // A hidden <use> still downloads its file, so a phone gets none.
  const hidden = useNoDrawings();
  return (
    <svg
      className={["art", drawing.tint && `art-${drawing.tint}`, className]
        .filter(Boolean)
        .join(" ")}
      viewBox={`0 0 ${drawing.width} ${drawing.height}`}
      aria-hidden="true"
      focusable="false"
      data-testid={testId}
      dangerouslySetInnerHTML={{
        __html: drawing.file && hidden ? "" : drawing.svg,
      }}
    />
  );
}
