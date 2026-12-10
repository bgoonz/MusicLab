/** Who pays for AI: key, the once-per-account free allowance, or paid credits. */
export type Payer = "key" | "free" | "credits";

export interface PayerAvailability {
  key: boolean;
  free: boolean;
  credits: boolean;
}

/** What Practice Lab uses when nobody has chosen: your key, then the free allowance, then credits. */
export function defaultPayer(build: PayerAvailability): Payer {
  if (build.key) return "key";
  if (build.free) return "free";
  if (build.credits) return "credits";
  return "key";
}

/**
 * The payer the Options panel shows and requests use (Bryan, 10 December: "It should always default to
 * what we are using by default and the user should be able to override it with their selection").
 *
 * - No saved choice: the default.
 * - A saved choice is kept: it is the musician's override.
 * - Except the free allowance once it is used up: it never comes back, so a saved "free" then shows
 *   the default instead of a choice that can't run. Only once the account's allowance is known
 *   (`known`), so a slow load doesn't flip a working choice.
 * - Saved credits that ran out stay chosen: the message says to buy more, and the app doesn't move
 *   a paying musician onto another purse by itself.
 */
export function effectivePayer(
  saved: Payer | null,
  can: { build: PayerAvailability; assist: PayerAvailability },
  known: boolean,
): Payer {
  const fallback = defaultPayer(can.build);
  if (saved === null) return fallback;
  if (saved === "free" && known && !can.build.free && !can.assist.free)
    return fallback;
  return saved;
}
