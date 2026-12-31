import { useEffect, useRef, useState } from "react";
import { t, tn } from "../../i18n";
import { moveCalendarWeeks } from "../../services/practice/calendar/calendar";
import { moveDeviceMemory } from "../../services/tools/memory";
import {
  moveDeviceLessons,
  moveDeviceProgress,
  moveDeviceTools,
  otherProgressCount,
} from "../../services/account/move";
import { moveRoutineProgress } from "../../services/practice/routines/routine-progress";
import { guestUser } from "../../services/sign-in/auth";
import { moveRecords } from "../../services/records";
import type { DrillSource } from "../../services/practice/routines/routines";
import type { SetupRecord } from "../../services/tools/setups";
import { Button, Notice } from "../../ui";
import { explainError } from "../load-state";
import { useServices, type Services } from "../services";

/** How many things made here before signing in are still only on this device. */
async function countOnDevice(device: Services["device"]): Promise<number> {
  const lists = await Promise.all([
    device.tools.list(),
    device.lessons.list(),
    device.routines.list(),
    device.sessions.list(),
    device.calendar.list(),
    device.excerpts.list(),
    device.videos.list(),
    device.playlists.list(),
    device.scores.list(),
    device.memory.list(),
    device.setups.list(),
  ]);
  // Progress saved by templates and community tools counts too (a guest's own tools' progress moves with them).
  const progress = await otherProgressCount(
    device.progress,
    lists[0].map((tool) => tool.id),
  );
  return lists.reduce((count, list) => count + list.length, progress);
}

/** The new ids of tools moved in an attempt that didn't finish, per account, for as long as the page is open. */
const renames = new Map<string, Map<string, string>>();

/** The same from before a reload. */
function storedRenames(key: string): Map<string, string> {
  try {
    return new Map(
      Object.entries(
        JSON.parse(localStorage.getItem(key) ?? "{}") as Record<string, string>,
      ),
    );
  } catch {
    return new Map();
  }
}

/** Move all of it into the account. Resolves with the tools that got a new id there: old id to new. */
async function moveEverything(
  services: Services,
  onTool: (done: number, total: number) => void,
): Promise<Map<string, string>> {
  const { user, device, tools } = services;
  // Remember renamed tools across attempts, so a retry after a failure still links lessons and
  // routines to the right copies.
  const key = `practice-lab:move-renames:${user.id}`;
  const renamed = renames.get(user.id) ?? storedRenames(key);
  renames.set(user.id, renamed);
  const remember = () => {
    try {
      localStorage.setItem(key, JSON.stringify(Object.fromEntries(renamed)));
    } catch {
      // No room: they are remembered until the page is closed, and the move goes on.
    }
  };
  await moveDeviceTools(
    device,
    { tools, progress: services.progress },
    (done, total) => {
      remember();
      onTool(done, total);
    },
    renamed,
    remember,
  );
  remember();
  for (const playlist of await device.playlists.list()) {
    if (!(await services.playlists.get(playlist.id)))
      await services.playlists.save(playlist);
    await device.playlists.remove(playlist.id);
  }
  // What templates and community tools saved (the guest's own tools' progress moved with them).
  await moveDeviceProgress(device.progress, services.progress);
  await moveDeviceLessons(device.lessons, services.lessons, renamed);
  // Lesson scores stay on this device; the account takes them over (lessons keep their ids).
  await moveRecords(device.scores, services.scores);
  const follow = (source: DrillSource): DrillSource =>
    source.kind === "tool" && renamed.has(source.id)
      ? { kind: "tool", id: renamed.get(source.id)! }
      : source;
  // Free play names its tool by its progress key ("tool:<id>").
  const followKey = (toolKey: string) => {
    const id = toolKey.replace(/^tool:/, "");
    return renamed.has(id) ? `tool:${renamed.get(id)!}` : toolKey;
  };
  // First: the device's list says which there are.
  for (const { id } of await device.routines.list())
    moveRoutineProgress(guestUser().id, user.id, id);
  await moveRecords(device.routines, services.routines, (r) => ({
    ...r,
    drills: r.drills.map((d) => ({ ...d, source: follow(d.source) })),
  }));
  await moveRecords(device.sessions, services.sessions, (s) => ({
    ...s,
    drills: s.drills.map((d) => ({ ...d, source: follow(d.source) })),
    ...(s.freePlay && {
      freePlay: { ...s.freePlay, tool: followKey(s.freePlay.tool) },
    }),
  }));
  await moveCalendarWeeks(device.calendar, services.calendar);
  await moveRecords(device.excerpts, services.excerpts);
  // Setups (their state moved with the rest of the progress, under setup:<id>).
  await moveRecords(
    device.setups,
    services.setups,
    (setup): SetupRecord =>
      setup.tool.kind === "saved" && renamed.has(setup.tool.id)
        ? {
            ...setup,
            tool: { kind: "saved", id: renamed.get(setup.tool.id)! },
          }
        : setup,
  );
  // What tools kept with lab.memory: items into the account, files handed to it on this device.
  await moveDeviceMemory(
    { records: device.memory, files: device.memoryFiles },
    { records: services.memory, files: services.memoryFiles },
    renamed,
  );
  for (const video of await device.videos.list()) {
    if (!(await services.videos.get(video.id)))
      await services.videos.save(video);
    await device.videos.remove(video.id);
  }
  renames.delete(user.id);
  try {
    localStorage.removeItem(key);
  } catch {
    // Storage blocked: nothing was kept there.
  }
  return renamed;
}

/** One move at a time for an account, also when its button is pressed on one page and again on the next. */
const running = new Map<string, ReturnType<typeof moveEverything>>();

/**
 * The button that moves what is on this device into the account, with how far it has got. `onMoved` hears
 * the tools that got a new id.
 */
export function MoveButton({
  onMoved,
}: {
  onMoved: (renamed: Map<string, string>) => void;
}) {
  const services = useServices();
  const [moving, setMoving] = useState<string | null>(null);
  // Not told from the message, which is in the musician's language.
  const [failed, setFailed] = useState(false);
  const shown = useRef(true);
  useEffect(() => {
    shown.current = true;
    return () => {
      shown.current = false;
    };
  }, []);

  async function move() {
    setFailed(false);
    setMoving(t("Moving…"));
    try {
      const uid = services.user.id;
      const move =
        running.get(uid) ??
        moveEverything(services, (done, total) => {
          if (shown.current)
            setMoving(t("Moving tool {done} of {total}…", { done, total }));
        }).finally(() => running.delete(uid));
      running.set(uid, move);
      const renamed = await move;
      if (!shown.current) return;
      setMoving(null);
      onMoved(renamed);
    } catch (error) {
      if (!shown.current) return;
      setFailed(true);
      setMoving(
        t("Couldn't move everything: {error}", {
          error: explainError(error),
        }),
      );
    }
  }

  return (
    <>
      <Button
        variant="primary"
        disabled={moving !== null && !failed}
        onClick={() => void move()}
      >
        {t("Move to my account")}
      </Button>
      {moving && (
        <span className="muted small" role="status">
          {moving}
        </span>
      )}
    </>
  );
}

/** Signed in with things still only on this device: says so, and offers to move them. Otherwise nothing. */
export function MoveBanner({ onMoved }: { onMoved: () => void }) {
  const { user, device } = useServices();
  const [count, setCount] = useState(0);
  useEffect(() => {
    let live = true;
    setCount(0);
    if (!user.isGuest)
      countOnDevice(device).then(
        (n) => live && setCount(n),
        () => {},
      );
    return () => {
      live = false;
    };
  }, [user.id, user.isGuest, device]);
  if (count === 0) return null;
  return (
    <Notice
      data-testid="move-banner"
      action={
        <MoveButton
          onMoved={() => {
            setCount(0);
            onMoved();
          }}
        />
      }
    >
      {tn(
        count,
        "{count} item is saved only on this device from before you signed in.",
        "{count} items are saved only on this device from before you signed in.",
      )}
    </Notice>
  );
}
