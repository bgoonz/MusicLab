import { GUIDE_SLUGS } from "./slugs";
import { GUIDES } from "./messages";

/** Lookups over the guides. Their words live in messages.ts. */
export { GUIDES, type Guide } from "./messages";

export const guideBySlug = (slug: string) =>
  GUIDES.find((g) => g.slug === slug);

// Every guide has a pre-rendered page; keep the list in slugs.ts in step with GUIDES.
export const missingFromSlugs = () =>
  GUIDES.map((g) => g.slug).filter(
    (slug) => !(GUIDE_SLUGS as readonly string[]).includes(slug),
  );
