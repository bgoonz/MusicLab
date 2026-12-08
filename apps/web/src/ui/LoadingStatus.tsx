import type { ReactNode } from "react";

/** Progress feedback for a section, or inside an existing live region. */
export function LoadingStatus({
  children,
  announce = true,
}: {
  children: ReactNode;
  announce?: boolean;
}) {
  return (
    <span className="busy" role={announce ? "status" : undefined}>
      <span className="spinner" aria-hidden="true" />
      <span>{children}</span>
    </span>
  );
}
