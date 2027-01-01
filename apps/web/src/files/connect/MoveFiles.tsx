import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { useSearchParams } from "react-router";
import { classes } from "../../app/interaction/classes";
import { useConfirm } from "../../app/interaction/dialogs/ConfirmDialog";
import { Modal } from "../../app/interaction/dialogs/Modal";
import { focusIfLost } from "../../app/interaction/motion";
import { showNotice } from "../../app/interaction/undo-and-retry/undo";
import { intlLocale, t, tn } from "../../i18n";
import { Button, Notice } from "../../ui";
import { sizeText } from "../size-text";
import type { CloudSides } from "../storage/location";
import type { CloudMove, FailedCopy } from "../sync/moving/cloud-move";
import { moverFor, type Mover } from "../sync/moving/mover";
import { cloudName, type ServiceId } from "./cloud-name";
import { ConnectDrive } from "./ConnectDrive";
import styles from "./MoveFiles.module.css";

/**
 * Moving My files from Google Drive to Dropbox, or back (docs/plans/product/move-between-clouds.md#the-screens). Loaded only for
 * someone it is offered to.
 */

const c = classes(styles);

const GB = 1_000_000_000;
/** What an account without a subscription holds in all, and from when that is worth a word. */
const FREE_BYTES: Record<ServiceId, number> = {
  dropbox: 2 * GB,
  "google-drive": 15 * GB,
};

/** "1.4 GB" for what a whole cloud holds; smaller amounts as everywhere. */
const roomText = (bytes: number) =>
  bytes < GB
    ? sizeText(bytes)
    : t("{count} GB", {
        count: (bytes / GB).toLocaleString(intlLocale(), {
          minimumFractionDigits: 1,
          maximumFractionDigits: 1,
        }),
      });

function useMover(sides: CloudSides): Mover {
  const mover = moverFor(sides);
  const version = useRef(0);
  useSyncExternalStore(
    (listener) =>
      mover.onChange(() => {
        version.current += 1;
        listener();
      }),
    () => version.current,
  );
  return mover;
}

const names = ({ inUse, other }: CloudSides) => ({
  from: cloudName(inUse.service),
  to: cloudName(other.service),
});

/** In the bar, beside Disconnect. */
export function MoveButton({ sides }: { sides: CloudSides }) {
  const mover = useMover(sides);
  if (mover.going) return null;
  return (
    <Button
      size="sm"
      variant="ghost"
      data-testid="move-files"
      onClick={() => mover.ask()}
    >
      {t("Move to {cloud}", { cloud: names(sides).to })}
    </Button>
  );
}

/** Under the bar: the dialog, how far it is, and what to decide. */
export function MoveNotes({
  sides,
  open,
}: {
  sides: CloudSides;
  /** The service whose files are open here: still the one before, while the new one can't be reached. */
  open: ServiceId;
}) {
  const mover = useMover(sides);
  const [params, setParams] = useSearchParams();
  const region = useRef<HTMLDivElement>(null);
  const { from, to } = names(sides);
  const { going, behind } = mover;
  const asksOriginals = behind !== null && hasOriginals(behind);

  // Back from the other service's Allow screen.
  const asked = params.get("move") === sides.other.service;
  useEffect(() => {
    if (!asked) return;
    setParams(
      (now) => {
        const next = new URLSearchParams(now);
        next.delete("move");
        return next;
      },
      { replace: true },
    );
    if (sides.other.id !== null) mover.ask();
  }, [asked, mover, setParams, sides]);

  /** A press may take its own button away, now or later: the keyboard stays here then. */
  const pressed = useRef(false);
  const press = (work: () => Promise<unknown>) => {
    pressed.current = true;
    void work();
  };
  const shows = [
    going?.phase,
    going?.status.state,
    mover.running,
    mover.busy,
    mover.asking,
    mover.late > 0,
    behind?.phase,
    behind?.status.state,
  ].join();
  useEffect(() => {
    if (pressed.current)
      focusIfLost(() => region.current, { preventScroll: true });
  }, [shows]);
  return (
    <div
      ref={region}
      tabIndex={-1}
      role="group"
      aria-label={t("Moving My files")}
      className={c("move-notes")}
      data-testid="move-notes"
    >
      {mover.asking && (
        <AskToMove
          mover={mover}
          sides={sides}
          onStart={() => press(() => mover.start())}
        />
      )}
      {mover.failed && (
        <Notice tone="bad" role="alert">
          {t("That didn't work. Try again.")}
        </Notice>
      )}
      {open !== sides.inUse.service && (
        <Notice tone="info" role="status">
          {t(
            "My files uses {cloud} now. This device follows as soon as {cloud} can be reached.",
            { cloud: from },
          )}
        </Notice>
      )}
      {going ? (
        going.phase === "copied" && !mover.running ? (
          <Copied
            mover={mover}
            move={going}
            from={from}
            to={to}
            press={press}
          />
        ) : (
          <Copying
            mover={mover}
            move={going}
            sides={sides}
            from={from}
            to={to}
            press={press}
          />
        )
      ) : (
        behind && (
          // The other way round: they moved away from what is the other one now.
          <>
            <Originals
              mover={mover}
              move={behind}
              sides={sides}
              from={to}
              to={from}
              press={press}
            />
            <Late
              mover={mover}
              move={behind}
              from={to}
              to={from}
              press={press}
            />
          </>
        )
      )}
      {!going &&
        !mover.running &&
        !asksOriginals &&
        sides.other.id !== null && (
          <Notice
            tone="info"
            data-testid="other-connected"
            action={
              <Button
                size="sm"
                variant="ghost"
                data-testid="disconnect-other"
                disabled={mover.busy}
                onClick={() =>
                  press(async () => {
                    if (await mover.disconnectOther())
                      showNotice(
                        t("{cloud} is disconnected. Your files stay there.", {
                          cloud: to,
                        }),
                      );
                  })
                }
              >
                {t("Disconnect {cloud}", { cloud: to })}
              </Button>
            }
          >
            {t("{cloud} is connected too. My files uses {other}.", {
              cloud: to,
              other: from,
            })}
          </Notice>
        )}
    </div>
  );
}

type Press = (work: () => Promise<unknown>) => void;
interface NoteProps {
  mover: Mover;
  move: CloudMove;
  from: string;
  to: string;
  press: Press;
}

function AskToMove({
  mover,
  sides,
  onStart,
}: {
  mover: Mover;
  sides: CloudSides;
  onStart: () => void;
}) {
  const { from, to } = names(sides);
  const { amount } = mover;
  const cancel = useRef<HTMLButtonElement>(null);
  useEffect(() => cancel.current?.focus(), []);
  const [phone] = useState(
    () => window.matchMedia("(hover: none) and (pointer: coarse)").matches,
  );
  const known = typeof amount === "object" ? amount : null;
  return (
    <Modal
      className={c("move-dialog")}
      aria-labelledby="move-title"
      data-testid="move-dialog"
      onClose={() => mover.close()}
    >
      <h2 id="move-title">{t("Move My files to {cloud}", { cloud: to })}</h2>
      <div className={c("move-body")}>
        <p role="status" data-testid="move-amount">
          {known
            ? known.files
              ? tn(
                  known.files,
                  "{count} file, {size}, is copied from {from} to your {to}, and the copy is checked. Nothing is removed from {from}.",
                  "{count} files, {size}, are copied from {from} to your {to}, and each copy is checked. Nothing is removed from {from}.",
                  { size: roomText(known.bytes), from, to },
                )
              : t("There are no files in {cloud} to copy.", { cloud: from })
            : amount === "counting"
              ? t("Counting your files…")
              : t("{cloud} couldn't be reached, so the files aren't counted.", {
                  cloud: from,
                })}
        </p>
        <p>
          {t(
            "The files go through this device, so keep this page open. 1 GB takes about 15 minutes on ordinary home internet. You can stop and continue later.",
          )}
        </p>
        {phone && (
          <p>
            {t(
              "This is easier on a computer: a phone stops copying when you leave the page.",
            )}
          </p>
        )}
        {known && known.bytes > FREE_BYTES[sides.other.service] && (
          <p data-testid="move-room">
            {sides.other.service === "dropbox"
              ? t(
                  "A free Dropbox account holds 2 GB in all. Check that yours has {size} free.",
                  { size: roomText(known.bytes) },
                )
              : t(
                  "A free Google account holds 15 GB in all, with Gmail and Photos. Check that yours has {size} free.",
                  { size: roomText(known.bytes) },
                )}
          </p>
        )}
        {sides.inUse.service === "google-drive" && (
          <p>
            {t(
              "Files you put in Google Drive's Practice Lab folder yourself aren't included: Practice Lab can't see them.",
            )}
          </p>
        )}
      </div>
      <div className={c("move-actions")}>
        <Button
          ref={cancel}
          data-testid="move-cancel"
          onClick={() => mover.close()}
        >
          {t("Cancel")}
        </Button>
        {sides.other.id === null ? (
          <ConnectDrive
            connect={{
              service: sides.connect.service,
              start: () =>
                sides.connect.start(`/files?move=${sides.other.service}`),
            }}
            size="md"
          />
        ) : amount === "unknown" ? (
          <Button
            variant="primary"
            data-testid="move-count"
            onClick={() => void mover.count()}
          >
            {t("Try again")}
          </Button>
        ) : (
          <Button
            variant="primary"
            data-testid="move-start"
            disabled={!known}
            onClick={onStart}
          >
            {t("Start copying")}
          </Button>
        )}
      </div>
    </Modal>
  );
}

function Actions({ children }: { children: ReactNode }) {
  return <span className={c("move-buttons")}>{children}</span>;
}

/** How far it is. The words are said once; the numbers are there to be read. */
function Progress({ move, title }: { move: CloudMove; title: string }) {
  const { files, bytes, done, doneBytes, state } = move.status;
  const far = t("{done} of {files} files, {doneSize} of {size}", {
    done,
    files,
    doneSize: roomText(doneBytes),
    size: roomText(bytes),
  });
  return (
    <>
      <span role="status">{title}</span>
      {state !== "looking" && (
        <span className={c("move-far")} data-testid="move-far">
          {far}
        </span>
      )}
      <progress
        className={c("move-progress")}
        aria-label={title}
        aria-valuetext={far}
        max={Math.max(1, bytes)}
        value={Math.min(doneBytes, Math.max(1, bytes))}
      />
    </>
  );
}

/** From "Start copying" until everything is there. */
function Copying({
  mover,
  move,
  sides,
  from,
  to,
  press,
}: NoteProps & { sides: CloudSides }) {
  const { state, side, files, done } = move.status;
  const left = files - done;
  const stop = (
    <Button
      key="stop"
      size="sm"
      variant="ghost"
      data-testid="move-stop"
      disabled={mover.busy}
      onClick={() =>
        press(async () => {
          await mover.stop();
          if (move.phase === "stopped")
            showNotice(
              t("Stopped. What is copied stays in {cloud}.", { cloud: to }),
            );
        })
      }
    >
      {t("Stop")}
    </Button>
  );
  const goOn = (label: string) => (
    <Button
      key="go"
      size="sm"
      data-testid="move-continue"
      disabled={mover.busy}
      onClick={() => press(() => mover.goOn())}
    >
      {label}
    </Button>
  );
  if (mover.elsewhere)
    return (
      <Notice tone="info" role="status" data-testid="move-progress">
        {t("Copying in another tab")}
      </Notice>
    );
  if (mover.running)
    return (
      <Notice
        tone="info"
        data-testid="move-progress"
        action={
          <Button
            key="go"
            size="sm"
            data-testid="move-pause"
            disabled={mover.busy}
            onClick={() => press(() => mover.pause())}
          >
            {t("Pause")}
          </Button>
        }
      >
        <Progress
          move={move}
          title={
            state === "offline"
              ? t("Offline. It goes on by itself.")
              : t("Copying to {cloud}", { cloud: to })
          }
        />
        <span>{t("Keep this page open.")}</span>
      </Notice>
    );
  if (mover.lost || state === "signed-out") {
    const cloud = side === "from" && !mover.lost ? from : to;
    return (
      <Notice
        tone="warn"
        role="status"
        data-testid="move-progress"
        action={
          <Actions>
            {cloud === to ? (
              <ConnectDrive
                connect={{
                  service: sides.connect.service,
                  start: () => sides.connect.start("/files"),
                }}
                size="sm"
                again
              />
            ) : (
              goOn(t("Try again"))
            )}
            {stop}
          </Actions>
        }
      >
        {t("{cloud} isn't connected any more.", { cloud })}
      </Notice>
    );
  }
  if (state === "full")
    return (
      <Notice
        tone="warn"
        role="status"
        data-testid="move-progress"
        action={
          <Actions>
            {goOn(t("Try again"))}
            {stop}
          </Actions>
        }
      >
        {tn(
          left,
          "{to} is full. {done} of {files} files are there. The other one is still in {from}.",
          "{to} is full. {done} of {files} files are there. The other {count} are still in {from}.",
          { to, from, done, files },
        )}
      </Notice>
    );
  return (
    <Notice
      tone={state === "error" ? "warn" : "info"}
      role="status"
      data-testid="move-progress"
      action={
        <Actions>
          {goOn(t("Continue"))}
          {stop}
        </Actions>
      }
    >
      {t(
        "Copying to {cloud} stopped at {done} of {files} files. What is copied stays there.",
        { cloud: to, done, files },
      )}
    </Notice>
  );
}

/** Everything that can be is there: which one to use? */
function Copied({ mover, move, from, to, press }: NoteProps) {
  const { files, done, failed } = move.status;
  const use = async () => {
    if (await mover.use())
      showNotice(
        t("My files uses {cloud} now, on all your devices.", { cloud: to }),
      );
  };
  return (
    <Notice
      tone={failed.length ? "warn" : "good"}
      role="status"
      data-testid="move-copied"
      action={
        <Actions>
          {failed.length > 0 && (
            <Retry mover={mover} failed={failed} press={press} />
          )}
          <Button
            size="sm"
            variant="primary"
            data-testid="move-use"
            disabled={mover.busy}
            onClick={() => press(use)}
          >
            {failed.length
              ? t("Use {cloud} anyway", { cloud: to })
              : t("Use {cloud}", { cloud: to })}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            data-testid="move-keep"
            disabled={mover.busy}
            onClick={() =>
              press(async () => {
                await mover.stop();
                if (move.phase === "stopped")
                  showNotice(
                    t("My files stays with {from}. The copies stay in {to}.", {
                      from,
                      to,
                    }),
                  );
              })
            }
          >
            {t("Keep {cloud}", { cloud: from })}
          </Button>
        </Actions>
      }
    >
      <p>
        {failed.length
          ? tn(
              failed.length,
              "{done} of {files} files are in {cloud}. {count} couldn't be copied.",
              "{done} of {files} files are in {cloud}. {count} couldn't be copied.",
              { done, files, cloud: to },
            )
          : files
            ? tn(
                files,
                "The file is in {cloud}, and the copy was checked.",
                "All {count} files are in {cloud}, and every copy was checked.",
                { cloud: to },
              )
            : t("There was nothing to copy.")}
      </p>
      <Failed failed={failed} />
      <p>
        {t(
          "Use {to} for My files from now on? New files then go there, on all your devices. The files in {from} stay too.",
          { from, to },
        )}
      </p>
      {failed.length > 0 && (
        <p>
          {tn(
            failed.length,
            "My files stops showing the one that couldn't be copied. It stays in {cloud}.",
            "My files stops showing the {count} that couldn't be copied. They stay in {cloud}.",
            { cloud: from },
          )}
        </p>
      )}
    </Notice>
  );
}

/** Not for files that are too big: trying again changes nothing then. */
function Retry({
  mover,
  failed,
  press,
}: {
  mover: Mover;
  failed: readonly FailedCopy[];
  press: Press;
}) {
  if (failed.every(({ problem }) => problem === "large")) return null;
  return (
    <Button
      size="sm"
      data-testid="move-retry"
      disabled={mover.busy}
      onClick={() => press(() => mover.retry())}
    >
      {t("Try again")}
    </Button>
  );
}

function Failed({ failed }: { failed: readonly FailedCopy[] }) {
  if (!failed.length) return null;
  const why = ({ problem, size }: FailedCopy) =>
    problem === "large"
      ? t("Too big to copy in a browser ({size})", { size: roomText(size) })
      : problem === "unverified"
        ? t("The copy couldn't be checked")
        : t("One of the two services refused it");
  return (
    <details className={c("move-failed")} data-testid="move-failed">
      <summary>{t("Show them")}</summary>
      <ul>
        {failed.map((file) => (
          <li key={[...file.path, file.name].join("/")} data-help-private>
            {[...file.path, file.name].join(" › ")}
            <span>{why(file)}</span>
          </li>
        ))}
      </ul>
    </details>
  );
}

/** They are still in the first service, and nobody has said what is to become of them. */
const hasOriginals = ({ phase, status }: CloudMove) =>
  (phase === "used" || phase === "removing") && status.originals > 0;

/** After the move: the originals go to the first service's trash, or stay, as the musician says. */
function Originals({
  mover,
  move,
  sides,
  from,
  to,
  press,
}: NoteProps & { sides: CloudSides }) {
  const { confirm, dialog } = useConfirm();
  const { originals, removed, stayed, state } = move.status;
  const google = sides.other.service === "google-drive";
  if (mover.removing) {
    const all = originals + removed + stayed;
    const title =
      state === "offline"
        ? t("Offline. It goes on by itself.")
        : t("Moving the originals to {cloud}'s trash", { cloud: from });
    const far = t("{done} of {files} files", {
      done: removed + stayed,
      files: all,
    });
    return (
      <Notice
        tone="info"
        data-testid="remove-progress"
        action={
          <Button
            size="sm"
            data-testid="remove-stop"
            disabled={mover.busy}
            onClick={() => press(() => mover.pause())}
          >
            {t("Stop")}
          </Button>
        }
      >
        <span role="status">{title}</span>
        <span className={c("move-far")}>{far}</span>
        <progress
          className={c("move-progress")}
          aria-label={title}
          aria-valuetext={far}
          max={Math.max(1, all)}
          value={removed + stayed}
        />
      </Notice>
    );
  }
  if (mover.running) return null;
  const stay =
    stayed > 0 &&
    tn(
      stayed,
      "{count} stayed because it changed.",
      "{count} stayed because they changed.",
    );
  if (mover.cleared)
    return (
      <Notice tone="good" role="status" data-testid="move-removed">
        {tn(
          removed,
          "{count} file went to {cloud}'s trash.",
          "{count} files went to {cloud}'s trash.",
          { cloud: from },
        )}{" "}
        {stay}
      </Notice>
    );
  if (!hasOriginals(move)) return null;
  const remove = async () => {
    const yes = await confirm({
      title: tn(
        originals,
        "Remove {count} file from {cloud}?",
        "Remove {count} files from {cloud}?",
        { cloud: from },
      ),
      body: (
        <p>
          {t("Each one is first checked in {cloud} again.", { cloud: to })}{" "}
          {google
            ? t(
                "They go to Google Drive's trash, where you can get them back for 30 days. They take up room there until you empty it. People you shared them with can open them until they are gone for good.",
              )
            : t(
                "They go to Dropbox's deleted files, where you can get them back for at least 30 days. They don't take up room there.",
              )}
        </p>
      ),
      action: t("Move to {cloud}'s trash", { cloud: from }),
    });
    if (yes) await mover.remove();
  };
  return (
    <>
      {dialog}
      <Notice
        tone={state === "error" ? "warn" : "info"}
        role="status"
        data-testid="move-originals"
        action={
          <Actions>
            <Button
              size="sm"
              data-testid="remove-originals"
              disabled={mover.busy}
              onClick={() => press(remove)}
            >
              {tn(
                originals,
                "Remove it from {cloud}",
                "Remove them from {cloud}",
                { cloud: from },
              )}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              data-testid="keep-originals"
              disabled={mover.busy}
              onClick={() => press(() => mover.keepOriginals())}
            >
              {tn(originals, "Keep it", "Keep them")}
            </Button>
          </Actions>
        }
      >
        {state === "error" && `${t("Not all of them could be removed.")} `}
        {state === "signed-out" &&
          `${t("{cloud} isn't connected any more.", { cloud: move.status.side === "to" ? to : from })} `}
        {tn(
          originals,
          "{count} original is still in {cloud}.",
          "The {count} originals are still in {cloud}.",
          { cloud: from },
        )}{" "}
        {stay}
      </Notice>
    </>
  );
}

/** After the move: what still came into the first service, from a device that hadn't heard yet. */
function Late({ mover, move, from, to, press }: NoteProps) {
  const { state, failed } = move.status;
  if (mover.removing) return null;
  if (mover.running)
    return (
      <Notice
        tone="info"
        data-testid="move-progress"
        action={
          <Button
            size="sm"
            data-testid="move-pause"
            disabled={mover.busy}
            onClick={() => press(() => mover.pause())}
          >
            {t("Pause")}
          </Button>
        }
      >
        <Progress
          move={move}
          title={
            state === "offline"
              ? t("Offline. It goes on by itself.")
              : t("Copying to {cloud}", { cloud: to })
          }
        />
        <span>{t("Keep this page open.")}</span>
      </Notice>
    );
  return (
    <>
      {mover.late > 0 && (
        <Notice
          tone="info"
          role="status"
          data-testid="move-late"
          action={
            <Button
              size="sm"
              data-testid="move-copy-late"
              disabled={mover.busy}
              onClick={() =>
                press(async () => {
                  const { late } = mover;
                  if (await mover.copyLate())
                    showNotice(
                      tn(
                        late,
                        "{count} file was copied to {cloud}.",
                        "{count} files were copied to {cloud}.",
                        { cloud: to },
                      ),
                    );
                })
              }
            >
              {tn(mover.late, "Copy it to {cloud}", "Copy them to {cloud}", {
                cloud: to,
              })}
            </Button>
          }
        >
          {tn(
            mover.late,
            "{count} file came into {cloud} since you moved.",
            "{count} files came into {cloud} since you moved.",
            { cloud: from },
          )}
          {state === "full" && ` ${t("{cloud} is full.", { cloud: to })}`}
        </Notice>
      )}
      {failed.length > 0 && (
        <Notice
          tone="warn"
          role="status"
          data-testid="move-late-failed"
          action={<Retry mover={mover} failed={failed} press={press} />}
        >
          <p>
            {tn(
              failed.length,
              "{count} file couldn't be copied to {to}. It stays in {from}.",
              "{count} files couldn't be copied to {to}. They stay in {from}.",
              { from, to },
            )}
          </p>
          <Failed failed={failed} />
        </Notice>
      )}
    </>
  );
}
