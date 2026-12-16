import {
  doc,
  FieldPath,
  getDoc,
  setDoc,
  type Firestore,
} from "firebase/firestore";
import type { Rating, Ratings } from "./sound-review";

/**
 * Sound review ratings in Firestore: one admin-only document, bench/sound-review, in the collection
 * the Prompt comparison uses (so no rules change), marked `suite: "sound"`.
 */
const review = (db: Firestore) => doc(db, "bench", "sound-review");

export async function loadRatings(db: Firestore): Promise<Ratings> {
  const snapshot = await getDoc(review(db));
  return (snapshot.get("ratings") as Ratings | undefined) ?? {};
}

export async function saveRating(db: Firestore, id: string, rating: Rating) {
  // mergeFields replaces this clip's rating whole (so a cleared note goes) and leaves the others.
  await setDoc(
    review(db),
    { suite: "sound", ratings: { [id]: rating } },
    { mergeFields: ["suite", new FieldPath("ratings", id)] },
  );
}
