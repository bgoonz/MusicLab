import {
  Component,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useLanguage } from "../../i18n";
import { useServices } from "../services";

/**
 * Keeps a live lesson running while you use the rest of the site.
 *
 * The lesson's page doesn't own the call: it hands it here (`open`), and the app renders it outside
 * the page routes, so leaving the page doesn't hang up. On the lesson's page the call draws itself
 * into the page (`setSlot`); anywhere else it shows as a small window you can move around. This file
 * holds no live-lesson code of its own: the lesson's chunk passes in how to draw it, so the rest of
 * the app doesn't load it until someone opens a lesson.
 */

export interface DockView {
  /** Whether the lesson's own page is showing. */
  onPage: boolean;
  /** Where the page wants the lesson drawn (null while it's mounting, or away from the page). */
  slot: HTMLElement | null;
  /** Let the lesson go: it stops, and nothing more is drawn. */
  close: () => void;
}

export interface DockEntry {
  /** One per room and account; opening another key replaces (and ends) the one before. */
  key: string;
  userId: string;
  render: (view: DockView) => ReactNode;
}

interface DockState extends DockEntry {
  onPage: boolean;
  slot: HTMLElement | null;
}

interface LiveDock {
  open: (entry: DockEntry) => void;
  setSlot: (key: string, slot: HTMLElement | null) => void;
  leave: (key: string) => void;
  close: (key: string) => void;
  /** The lesson broke: it's closed, and its page says so (useLessonStopped) until it's opened again. */
  stopped: (key: string) => void;
}

const LiveDockContext = createContext<LiveDock | null>(null);
const LiveDockStateContext = createContext<DockState | null>(null);
const LessonStoppedContext = createContext<string | null>(null);

export function useLiveDock() {
  return useContext(LiveDockContext);
}

/** Whether this lesson broke and closed since it was last opened. */
export function useLessonStopped(key: string) {
  return useContext(LessonStoppedContext) === key;
}

let callInProgress = false;
/** A lesson is connected or waiting: the app mustn't reload itself on a page change (it would hang up). */
export function liveCallInProgress() {
  return callInProgress;
}
export function setLiveCallInProgress(on: boolean) {
  callInProgress = on;
}

export function LiveDockProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<DockState | null>(null);
  const [broken, setBroken] = useState<string | null>(null);

  const open = useCallback((entry: DockEntry) => {
    setBroken(null);
    setState((current) =>
      current?.key === entry.key
        ? { ...current, render: entry.render, onPage: true }
        : { ...entry, onPage: true, slot: null },
    );
  }, []);
  const setSlot = useCallback((key: string, slot: HTMLElement | null) => {
    setState((current) =>
      current?.key === key && current.slot !== slot
        ? { ...current, slot }
        : current,
    );
  }, []);
  const leave = useCallback((key: string) => {
    setState((current) =>
      current?.key === key ? { ...current, onPage: false } : current,
    );
  }, []);
  const close = useCallback((key: string) => {
    setState((current) => (current?.key === key ? null : current));
  }, []);
  const stopped = useCallback(
    (key: string) => {
      close(key);
      setBroken(key);
    },
    [close],
  );
  const api = useMemo(
    () => ({ open, setSlot, leave, close, stopped }),
    [open, setSlot, leave, close, stopped],
  );

  return (
    <LiveDockContext.Provider value={api}>
      <LiveDockStateContext.Provider value={state}>
        <LessonStoppedContext.Provider value={broken}>
          {children}
        </LessonStoppedContext.Provider>
      </LiveDockStateContext.Provider>
    </LiveDockContext.Provider>
  );
}

/** Where the docked lesson is drawn: once, outside the routes, so a page change doesn't unmount it. */
export function LiveDockHost() {
  const state = useContext(LiveDockStateContext);
  const dock = useLiveDock();
  // Its words follow a new language where they can; the call goes on.
  useLanguage();
  const { user } = useServices();
  const signedOut = Boolean(state && user.id !== state.userId);
  // Signing out (or into another account) ends the lesson that belonged to the old one.
  useEffect(() => {
    if (signedOut && state) dock?.close(state.key);
  }, [signedOut, state, dock]);
  if (!state || !dock || signedOut) return null;
  const close = () => dock.close(state.key);
  return (
    <DockBoundary key={state.key} onError={() => dock.stopped(state.key)}>
      {state.render({ onPage: state.onPage, slot: state.slot, close })}
    </DockBoundary>
  );
}

/**
 * The lesson is drawn outside the page's own error boundary (that one resets on every page change,
 * which would hang up). If the lesson breaks, it closes rather than taking the whole app with it, and
 * the lesson's page offers to open it again.
 */
class DockBoundary extends Component<
  { children: ReactNode; onError: () => void },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    console.error("The live lesson stopped:", error);
    setLiveCallInProgress(false);
    this.props.onError();
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}
