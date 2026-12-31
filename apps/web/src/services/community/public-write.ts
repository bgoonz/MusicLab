import type { Firestore } from "firebase/firestore";
import { apiFetch } from "@practice-lab/protocol";
import { needConnection, readInTime, sendNow } from "../firestore/queued-write";

/** The rules refuse a time further ahead than five minutes, and a first name's also behind. */
const CLOCK_OFF_MS = 4 * 60_000;

/** Whether this device's clock is wrong, by the time our own site answers with; false when it doesn't say. */
async function clockIsWrong(): Promise<boolean> {
  if (typeof location === "undefined") return false;
  const answer = apiFetch("once", `${location.origin}/favicon.svg`, {
    method: "HEAD",
    cache: "no-store",
  }).then((response) => Date.parse(response.headers.get("date") ?? ""));
  const there = await readInTime(answer).answer;
  // Date.parse of nothing is NaN, which is never more than anything.
  return there !== null && Math.abs(Date.now() - there) > CLOCK_OFF_MS;
}

/** Whose write it is: a refusal can also be about their account. */
interface Writer {
  db: Firestore;
  uid: string;
}

async function isBanned({ db, uid }: Writer): Promise<boolean> {
  const { myModeration } = await import("./moderation");
  return (await readInTime(myModeration(db, uid)).answer)?.status === "banned";
}

/**
 * A write other people see. Refused while signed in, it isn't that the page is private: the times in it are this
 * device's, so a wrong clock is the usual reason, after an account that may not publish (explainError words the codes).
 */
export async function explainedWrite<T>(
  writer: Writer,
  write: () => Promise<T>,
): Promise<T> {
  needConnection();
  try {
    return await write();
  } catch (error) {
    if ((error as { code?: unknown } | null)?.code !== "permission-denied")
      throw error;
    throw Object.assign(new Error("The write was refused."), {
      code: (await isBanned(writer))
        ? "banned"
        : (await clockIsWrong())
          ? "clock-wrong"
          : "not-accepted",
    });
  }
}

/** `sendNow`, with a refusal explained. */
export const sendPublic = (writer: Writer, write: () => Promise<unknown>) =>
  explainedWrite(writer, () => sendNow(write));
