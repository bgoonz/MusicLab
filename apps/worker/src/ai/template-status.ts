import type { GeneratorSources } from "@practice-lab/generator";
import {
  fetchTemplateStatus,
  templateIsExample,
  type TemplateStatus,
} from "../../../../templates/catalog-status";

/**
 * The AI builder's templates without the ones admins hid or deleted on the live site
 * (templates/catalog-status.ts). The status is read from Firestore's public REST address and kept for
 * a minute per Worker instance, so a change reaches the builder within about a minute with no deploy.
 * If it can't be read, the last copy is used (or, before the first read, every template).
 *
 * Only plain values are kept, never the read itself: on Cloudflare a promise belongs to the request that made it.
 * When that visitor leaves first it never settles, and every later request that waits for it fails (error 1101,
 * 29 December 2026). So each request that finds the copy old reads it itself; a few at once do no harm.
 */
const FRESH_MS = 60_000;

export interface TemplateStatusCache {
  status: TemplateStatus | null;
  at: number;
}

const shared: TemplateStatusCache = { status: null, at: 0 };

export async function listedSources(
  sources: GeneratorSources,
  options: {
    projectId: string;
    fetch?: typeof fetch;
    now?: number;
    cache?: TemplateStatusCache;
  },
): Promise<GeneratorSources> {
  const cache = options.cache ?? shared;
  const now = options.now ?? Date.now();
  if (now - cache.at >= FRESH_MS) {
    // Answers null when it fails; whatever else goes wrong mustn't fail the request either.
    const next = await fetchTemplateStatus(
      options.projectId,
      options.fetch,
      2_000,
    ).catch(() => null);
    // Try again in a minute when it failed, not on every request in between. An older read doesn't undo a newer one.
    if (now >= cache.at) {
      cache.at = now;
      if (next) cache.status = next;
    }
  }
  const status = cache.status;
  if (!status || (status.hidden.length === 0 && status.deleted.length === 0))
    return sources;
  return {
    ...sources,
    templates: sources.templates.filter(({ file }) =>
      templateIsExample(status, file.replace(/\.html$/, "")),
    ),
  };
}
