import { useEffect, useRef } from "react";
import type { Firestore } from "firebase/firestore";
import {
  fetchRoom,
  handshakeState,
  restartSync,
  type LiveRoom,
} from "../../services/lessons/live";

/** How often a call that isn't connected yet checks the room on the server. */
const STALE_CHECK_MS = 4000;
/** A server read that takes longer than this means Firestore's connection has gone quiet. */
const STALE_READ_MS = 6000;

/**
 * Keep the room up to date when the live listener goes quiet. Phones pause a page in the background
 * (to send the link, say), and the page can come back with a Firestore connection that looks open
 * but delivers nothing: the host never sees the guest arrive, and the guest waits for an offer that
 * never comes. So the connection restarts when the page comes back or the network returns, and
 * until the call connects the room is read from the server every few seconds. Reads travel on the
 * same connection, so one that doesn't answer means it's dead; one that shows this page's copy is
 * behind twice running means the listener is. Either way the connection restarts.
 */
export function useStaleSync({
  db,
  roomId,
  room,
  setRoom,
  watching,
  connected,
}: {
  db: Firestore;
  roomId: string;
  room: LiveRoom | null;
  setRoom: (room: LiveRoom) => void;
  watching: boolean;
  connected: boolean;
}) {
  const roomRef = useRef(room);
  roomRef.current = room;

  useEffect(() => {
    if (!watching) return;
    let hiddenAt = 0;
    const restart = () => void restartSync(db).catch(() => {});
    const onVisibility = () => {
      if (document.visibilityState === "hidden") hiddenAt = Date.now();
      else if (hiddenAt && Date.now() - hiddenAt > 1000) {
        hiddenAt = 0;
        restart();
      }
    };
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) restart();
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("online", restart);
    window.addEventListener("pageshow", onPageShow);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("online", restart);
      window.removeEventListener("pageshow", onPageShow);
    };
  }, [db, watching]);

  useEffect(() => {
    if (!watching || connected) return;
    let live = true;
    let behind = 0;
    let busy = false;
    const restart = () => restartSync(db).catch(() => {});
    const check = async () => {
      const timedOut = Symbol("timed out");
      let wait: ReturnType<typeof setTimeout> | undefined;
      const server = await Promise.race([
        fetchRoom(db, roomId).catch(() => null),
        new Promise<typeof timedOut>((resolve) => {
          wait = setTimeout(() => resolve(timedOut), STALE_READ_MS);
        }),
      ]);
      clearTimeout(wait);
      if (!live) return;
      if (server === timedOut) {
        behind = 0;
        await restart();
        return;
      }
      const local = roomRef.current;
      if (
        !server ||
        !local ||
        handshakeState(server) === handshakeState(local)
      ) {
        behind = 0;
        return;
      }
      // Once can be ordinary delay (or this page's own write on its way); twice running is a stale listener.
      if (++behind < 2) return;
      behind = 0;
      setRoom(server);
      await restart();
    };
    const timer = setInterval(() => {
      if (busy || document.visibilityState === "hidden") return;
      busy = true;
      void check().finally(() => {
        busy = false;
      });
    }, STALE_CHECK_MS);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [db, roomId, setRoom, watching, connected]);
}
