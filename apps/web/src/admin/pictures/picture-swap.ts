import type { Firestore } from "firebase/firestore";
import { z } from "zod";
import type { ToolRepository } from "../../services/tools";
import { DRAWING_MAX_CHARS, showableDrawing } from "../../services/tools";

/**
 * Swapping the drawings of Community tools for ones made elsewhere, and back. The pictures come in a file, each with
 * the drawing it replaces: that is the check that nobody changed it since, and what putting it back restores.
 */

const Drawing = z.string().max(DRAWING_MAX_CHARS).refine(showableDrawing);
const PictureFile = z.object({
  format: z.literal("practice-lab-pictures-1"),
  pictures: z
    .array(
      z.object({
        /** The Community entry's id. */
        id: z.string().regex(/^[a-z0-9-]{1,200}$/),
        title: z.string().max(80),
        original: Drawing,
        replacement: Drawing,
      }),
    )
    .min(1)
    .max(200),
});
export type PictureSwap = z.infer<typeof PictureFile>["pictures"][number];

/** The pictures in the file, or null when it isn't a pictures file or any picture in it can't be shown. */
export function readPictureFile(text: string): PictureSwap[] | null {
  try {
    const { pictures } = PictureFile.parse(JSON.parse(text));
    const ids = new Set(pictures.map(({ id }) => id));
    return ids.size === pictures.length ? pictures : null;
  } catch {
    return null;
  }
}

/** What came of one drawing: put in, there already, left alone (it is another one now), or its tool is gone. */
export type Swapped = "done" | "already" | "changed" | "gone";

export interface SwapResult {
  title: string;
  /** Its Community card. */
  card: Swapped | "failed";
  /**
   * The owner's private copy, which publishing again sends to Community: "theirs" belongs to another
   * account, so only that account can change it. Left out when the card itself wasn't swapped.
   */
  copy?: Swapped | "theirs" | "failed";
}

export interface SwapDeps {
  userId: string;
  tools: Pick<ToolRepository, "get" | "setDrawing">;
  /** Change the entry's drawing only if it is still `from`. */
  swapCard: (
    id: string,
    from: string,
    to: string,
  ) => Promise<{ card: Swapped; ownerId?: string; toolId?: string }>;
}

export type SwapDirection = "replace" | "putBack";

/** What to do about a drawing that should go from one to another, seeing what is there now. */
export const swapStep = (
  now: unknown,
  from: string,
  to: string,
): "swap" | "already" | "changed" =>
  now === to ? "already" : now === from ? "swap" : "changed";

async function swapCopy(
  { tools }: SwapDeps,
  toolId: string,
  from: string,
  to: string,
): Promise<Swapped> {
  const record = await tools.get(toolId, { includeDeleted: true });
  if (!record) return "gone";
  // Without a drawing of its own the copy publishes with the card's.
  if (record.drawing === undefined) return "already";
  const step = swapStep(record.drawing, from, to);
  if (step !== "swap") return step;
  await tools.setDrawing(toolId, to);
  return "done";
}

/** Put the replacements in, or the originals back, one tool after another. One that fails doesn't stop the rest. */
export async function swapPictures(
  deps: SwapDeps,
  pictures: readonly PictureSwap[],
  direction: SwapDirection,
  onProgress: (done: number) => void = () => {},
): Promise<SwapResult[]> {
  const results: SwapResult[] = [];
  for (const { id, title, original, replacement } of pictures) {
    const [from, to] =
      direction === "replace"
        ? [original, replacement]
        : [replacement, original];
    const result: SwapResult = { title, card: "failed" };
    results.push(result);
    try {
      const { card, ownerId, toolId } = await deps.swapCard(id, from, to);
      result.card = card;
      if ((card === "done" || card === "already") && toolId)
        result.copy =
          ownerId === deps.userId
            ? await swapCopy(deps, toolId, from, to).catch(
                () => "failed" as const,
              )
            : "theirs";
    } catch (error) {
      console.warn(`Picture of ${title} not swapped:`, error);
    }
    onProgress(results.length);
  }
  return results;
}

/** SwapDeps.swapCard on Firestore: read and written in one transaction, so a change in between isn't lost. */
export const firestoreSwapCard =
  (db: Firestore): SwapDeps["swapCard"] =>
  async (id, from, to) => {
    const { doc, runTransaction } = await import("firebase/firestore");
    return runTransaction(db, async (tx) => {
      const ref = doc(db, "community", id);
      const data = (await tx.get(ref)).data();
      if (!data) return { card: "gone" };
      const step = swapStep(data.drawing, from, to);
      if (step === "swap") tx.update(ref, { drawing: to });
      return {
        card: step === "swap" ? "done" : step,
        ownerId: String(data.ownerId),
        toolId: String(data.toolId),
      };
    });
  };

const LINES: [string, (r: SwapResult) => boolean][] = [
  ["Changed", (r) => r.card === "done"],
  ["Already so", (r) => r.card === "already"],
  ["Left alone, picture changed since", (r) => r.card === "changed"],
  ["No longer published", (r) => r.card === "gone"],
  ["Failed, press again", (r) => r.card === "failed" || r.copy === "failed"],
  [
    "Card is right, but the private copy is another account's: publishing again may bring the old picture back",
    (r) => r.copy === "theirs",
  ],
  [
    "Card is right, but your private copy has a different picture, left alone",
    (r) => r.copy === "changed",
  ],
];

/** What happened, a line for each outcome, naming the tools. */
export const swapReport = (results: readonly SwapResult[]): string[] =>
  LINES.flatMap(([label, holds]) => {
    const titles = results.filter(holds).map((r) => r.title);
    return titles.length
      ? [`${label} (${titles.length}): ${titles.join(", ")}`]
      : [];
  });
