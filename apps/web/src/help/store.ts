import { useSyncExternalStore } from "react";

/**
 * Page help's conversation, shared by the "?" (which starts it) and the panel (which shows it). Kept
 * for this tab only (sessionStorage): nothing is saved to the account.
 */

export interface HelpMessage {
  role: "user" | "assistant" | "divider" | "card";
  text: string;
  /** The page it was asked on (user messages and dividers). */
  path?: string;
  /** Credits it used (assistant messages). */
  credits?: number;
  /** For cards: what the card offers. */
  card?: "sign-in" | "credits" | "unavailable" | "limit" | "error";
}

export interface HelpState {
  open: boolean;
  messages: HelpMessage[];
  /** A question waiting to be sent (set by the "?" box, sent by the panel). */
  pending: string | null;
  /** Whose conversation it is (a user id), so it never reaches the next person signed in. */
  owner?: string;
}

const KEY = "practice-lab:help";
const listeners = new Set<() => void>();
let state: HelpState = load();

function load(): HelpState {
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEY) ?? "null") as {
      messages?: HelpMessage[];
      owner?: string;
    } | null;
    return {
      open: false,
      messages: Array.isArray(saved?.messages) ? saved.messages.slice(-60) : [],
      pending: null,
      ...(typeof saved?.owner === "string" ? { owner: saved.owner } : {}),
    };
  } catch {
    return { open: false, messages: [], pending: null };
  }
}

function set(change: Partial<HelpState>) {
  state = { ...state, ...change };
  try {
    sessionStorage.setItem(
      KEY,
      JSON.stringify({
        messages: state.messages.filter((m) => m.role !== "card").slice(-60),
        owner: state.owner,
      }),
    );
  } catch {
    // Storage full or blocked: the chat still works, it just won't survive a reload.
  }
  for (const listener of listeners) listener();
}

export function useHelp(): HelpState {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => state,
  );
}

export const helpState = () => state;

/** Opens the panel; with a question, it's sent as soon as the panel is ready. */
export function openHelp(question?: string) {
  set({ open: true, pending: question?.trim() || null });
}

export function closeHelp() {
  set({ open: false, pending: null });
}

export function takePending(): string | null {
  const question = state.pending;
  if (question) set({ pending: null });
  return question;
}

export function addMessage(message: HelpMessage) {
  set({ messages: [...state.messages, message] });
}

export function clearHelp() {
  set({ messages: [] });
}

/**
 * Called with the signed-in user's id (or the guest's): when someone else is now signed in on this
 * tab, the earlier conversation is dropped, so it is neither shown to them nor sent with their questions.
 * True when it was.
 */
export function helpForUser(id: string): boolean {
  if (state.owner === id) return false;
  // The same person carries on: nobody owned it yet, or a guest has just signed in.
  const samePerson =
    state.owner === undefined ||
    (state.owner.startsWith("guest-") && !id.startsWith("guest-"));
  set(samePerson ? { owner: id } : { owner: id, messages: [] });
  return !samePerson;
}
