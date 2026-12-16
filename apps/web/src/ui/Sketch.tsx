import type { CSSProperties } from "react";
import { Card } from "./Card";

/**
 * Cards still being loaded: still shapes (a heading and three lines) in cards the size of the real ones,
 * so the page doesn't jump when the list arrives (docs/plans/layout-shift-e1.md). Hidden from screen
 * readers: pair it with a LoadingStatus that says what is loading. Put it in the same grid as the real
 * cards (`className`), and give `minHeight` close to a real card's height.
 */
export function SketchCards({
  count,
  minHeight,
  className,
  cardClassName,
  testId,
}: {
  count: number;
  /** A real card's usual height in px. */
  minHeight: number;
  /** The real list's own class, so the sketch lays out in the same grid. */
  className?: string;
  cardClassName?: string;
  testId?: string;
}) {
  const style: CSSProperties = { minHeight };
  return (
    <ul className={className} aria-hidden="true" data-testid={testId}>
      {Array.from({ length: count }, (_, i) => (
        <Card as="li" key={i} className={cardClassName} style={style}>
          <span className="ui-sketch-line short" />
          <span className="ui-sketch-line heading" />
          <span className="ui-sketch-line wide" />
          <span className="ui-sketch-line mid" />
        </Card>
      ))}
    </ul>
  );
}
