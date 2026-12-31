import { Suspense } from "react";
import { useAi } from "../app/ai/ai";
import { lazyChunk } from "../app/chunk-recovery";
import { ChunkBoundary } from "../app/PageErrorBoundary";

const Collector = lazyChunk(
  () => import("./ClosedPageBuildsCollector"),
  (m) => m.ClosedPageBuildsCollector,
);

/**
 * On every page: saves the builds that finished with their page closed. It loads only when the Worker
 * says builds outlive their page here, or that one waits (FreeStatus.background).
 */
export function ClosedPageBuilds() {
  const { free } = useAi();
  if (!free?.background) return null;
  return (
    <ChunkBoundary>
      <Suspense fallback={null}>
        <Collector {...free.background} />
      </Suspense>
    </ChunkBoundary>
  );
}
