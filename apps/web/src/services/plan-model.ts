import { ModelIdSchema } from "@practice-lab/protocol";

/**
 * The model someone chose to plan their new tools, or null for Auto. Kept on this device, one per
 * account: the account's settings document already holds the 20 fields firestore.rules allows, so it
 * can't join the other AI settings there until that limit is raised.
 */
const key = (owner: string) => `practice-lab:plan-model:${owner}`;

export function readPlanModel(owner: string): string | null {
  try {
    const saved = ModelIdSchema.safeParse(localStorage.getItem(key(owner)));
    return saved.success ? saved.data : null;
  } catch {
    return null;
  }
}

export function savePlanModel(owner: string, model: string | null) {
  try {
    if (model) localStorage.setItem(key(owner), model);
    else localStorage.removeItem(key(owner));
  } catch {
    // Private mode: the choice lasts until the page closes.
  }
}
