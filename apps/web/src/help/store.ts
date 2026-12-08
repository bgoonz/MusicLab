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
}

const KEY = "practice-lab:help";
const listeners = new Set<() => void>();
let state: HelpState = load();

function load(): HelpState {
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEY) ?? "null") as {
      messages?: HelpMessage[];
    } | null;
    return {
      open: false,
      messages: Array.isArray(saved?.messages) ? saved.messages.slice(-60) : [],
      pending: null,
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
