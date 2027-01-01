import { BuildChoicesSchema, type BuildChoices } from "@practice-lab/protocol";

/**
 * What someone chose in the gear for building tools, beyond the build model and effort: only what isn't the
 * default, so {} is how everyone starts. Kept on this device, one per account: the account's settings document
 * already holds the 20 fields firestore.rules allows, so it can't join the other AI settings there until that
 * limit is raised.
 */
const key = (owner: string) => `practice-lab:build-choices:${owner}`;

export function readBuildChoices(owner: string): BuildChoices {
  try {
    const saved = BuildChoicesSchema.safeParse(
      JSON.parse(localStorage.getItem(key(owner)) ?? "{}"),
    );
    return saved.success ? tidy(saved.data) : {};
  } catch {
    return {};
  }
}

export function saveBuildChoices(owner: string, choices: BuildChoices) {
  const kept = tidy(choices);
  try {
    if (Object.keys(kept).length)
      localStorage.setItem(key(owner), JSON.stringify(kept));
    else localStorage.removeItem(key(owner));
  } catch {
    // Private mode: the choices last until the page closes.
  }
  return kept;
}

/** Without the fields that are on their default. */
const tidy = (choices: BuildChoices) =>
  Object.fromEntries(
    Object.entries(choices).filter(([, value]) => value !== undefined),
  ) as BuildChoices;
