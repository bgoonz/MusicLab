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
 */
const FRESH_MS = 60_000;

export interface TemplateStatusCache {
  status: TemplateStatus | null;
  at: number;
  pending?: Promise<TemplateStatus | null> | undefined;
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
    cache.pending ??= fetchTemplateStatus(
      options.projectId,
      options.fetch,
      2_000,
    ).finally(() => {
      cache.pending = undefined;
    });
    const next = await cache.pending;
    // Try again next time when it failed, but not on every request in between.
    cache.at = now;
    if (next) cache.status = next;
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
