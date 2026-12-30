import {
  DRAWING_HEIGHT,
  DRAWING_WIDTH,
  showableImage,
} from "../services/tools/tools";
import { Art, type Drawing } from "./Art";
import { readEngraving } from "./engraving";

/**
 * The picture on a tool's card: its own engraving, the flat drawing it got before 29 December 2026 (a JPEG), or
 * `fallback` (its template's or category's) when it has neither.
 */
export function ToolPicture({
  drawing,
  fallback,
  testId,
}: {
  drawing: string | undefined;
  fallback: Drawing;
  testId: string;
}) {
  const engraving = readEngraving(drawing);
  if (engraving) return <Art drawing={engraving} testId={testId} />;
  return showableImage(drawing) ? (
    <img
      src={drawing}
      alt=""
      width={DRAWING_WIDTH}
      height={DRAWING_HEIGHT}
      loading="lazy"
      decoding="async"
      data-testid={testId}
    />
  ) : (
    <Art drawing={fallback} />
  );
}
