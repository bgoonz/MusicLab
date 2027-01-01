import { createScreenAwake } from "../../../sandbox/tool-view/wake-lock";
import type { CloudSide, CloudSides } from "../../storage/location";
import { CloudMove, MOVE_LOCK } from "./cloud-move";
import { everyChange } from "../clouds/cloud-service";
import { MoveRecords, moveId, type MovePhase } from "./move-records";
import { LockTimeout, webLocks, type Locks } from "../sync-locks";

/**
 * What the musician does with moving My files from one service to the other (docs/plans/product/move-between-clouds.md): the
 * screens (connect/MoveFiles.tsx) show this, and press its methods. The copying itself is cloud-move.ts. It goes on while
 * the app is open, on any page, and only ever starts from a press.
 */

/** How often a tab looks whether the other one is done. */
const LOOK_AGAIN_MS = 5_000;
/** Whether another tab is copying shows at once. */
const LOCK_LOOK_MS = 100;

export interface MoverDeps {
  locks: Locks;
  database?: ConstructorParameters<typeof MoveRecords>[1];
  wait?: ConstructorParameters<typeof CloudMove>[0]["wait"];
  awake?: { set(on: boolean): void };
}

export interface Amount {
  files: number;
  bytes: number;
}

/** Nothing can be asked of a service that isn't connected. */
const active: readonly MovePhase[] = ["copying", "copied"];
const over: readonly MovePhase[] = ["used", "removing", "done"];

export class Mover {
  /** From the one in use to the other. Null until there is something to know of it. */
  #to: CloudMove | null = null;
  /** The move that brought them to the one in use now: its late files. */
  #back: CloudMove | null = null;
  #sides: CloudSides;
  readonly #deps: MoverDeps;
  readonly #listeners = new Set<() => void>();
  #left = false;
  #timer: ReturnType<typeof setTimeout> | undefined;
  /** The dialog is open. */
  asking = false;
  /** What there is to copy, for the dialog. */
  amount: Amount | "counting" | "unknown" = "counting";
  /** A press is being carried out. */
  busy = false;
  /** Copying, now, in this tab. */
  running = false;
  /** Another tab of this browser is copying. */
  elsewhere = false;
  /** The other service was connected when this began, and isn't now. */
  lost = false;
  /** Putting the originals in the trash, now, in this tab. */
  removing = false;
  /** That ended on this page: what came of it stands there until the page is opened again. */
  cleared = false;
  /** The last press came to nothing. */
  failed = false;
  /** Files that came into the first service since. */
  late = 0;

  constructor(sides: CloudSides, deps: MoverDeps = { locks: webLocks }) {
    this.#sides = sides;
    this.#deps = { ...deps, awake: deps.awake ?? createScreenAwake() };
    sides.onLeave(() => this.#leave());
  }

  get sides(): CloudSides {
    return this.#sides;
  }
  /** The move that was started, from its first press until the musician decided. */
  get going(): CloudMove | null {
    return this.#to && active.includes(this.#to.phase) ? this.#to : null;
  }
  /** The move that is behind them. */
  get behind(): CloudMove | null {
    return this.#back && over.includes(this.#back.phase) ? this.#back : null;
  }

  onChange(listener: () => void): () => void {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }
  readonly #changed = () => {
    for (const listener of [...this.#listeners]) listener();
  };

  #records(from: string, to: string) {
    return new MoveRecords(moveId(from, to), this.#deps.database);
  }

  #move(from: CloudSide, to: CloudSide): CloudMove {
    const id = moveId(from.id, to.id);
    const move = new CloudMove({
      from: this.#sides.storage(from),
      to: this.#sides.storage(to),
      records: this.#records(from.id, to.id),
      move: { id, account: this.#sides.account, from, to },
      locks: this.#deps.locks,
      ...(this.#deps.wait ? { wait: this.#deps.wait } : {}),
    });
    move.onStatus(this.#changed);
    return move;
  }

  /** How far things were when the page was closed. Asks the services only for late files. */
  async open(): Promise<void> {
    const { inUse, other, account } = this.#sides;
    if (other.id === null) {
      // Disconnected, or its permission ended, while files were being copied.
      const moves = await MoveRecords.of(account, this.#deps.database);
      const cut = moves.find(
        ({ from, to, phase }) =>
          from.id === inUse.id &&
          to.service === other.service &&
          active.includes(phase),
      );
      if (!cut) return;
      const move = this.#move(cut.from, cut.to);
      await move.open();
      this.lost = true;
      this.#to = move;
      return this.#changed();
    }
    const there = { service: other.service, id: other.id };
    const [to, back] = [this.#move(inUse, there), this.#move(there, inUse)];
    await Promise.all([to.open(), back.open()]);
    // Chosen, but the answer was lost, or this page was closed then. Or another device finished the move.
    if (back.phase === "copied") await back.enter("used");
    if (back.phase === "copying") await back.enter("stopped");
    this.#to = to;
    this.#back = back;
    this.#changed();
    if (to.phase === "copying") return this.#lookElsewhere();
    if (this.behind && !this.going) await this.#lookLate();
  }

  /** Another tab may be at it: then that one's progress is what counts. */
  async #lookElsewhere(): Promise<void> {
    clearTimeout(this.#timer);
    if (this.#left || this.running) return;
    try {
      await this.#deps.locks.hold(MOVE_LOCK, async () => {}, LOCK_LOOK_MS);
      this.elsewhere = false;
    } catch (error) {
      if (!(error instanceof LockTimeout)) throw error;
      this.elsewhere = true;
      this.#timer = setTimeout(
        () => void this.#lookElsewhere().catch(() => {}),
        LOOK_AGAIN_MS,
      );
    }
    await this.#to?.open();
    this.#changed();
  }
  async #lookLate(): Promise<void> {
    this.#sides.named();
    this.late = (await this.#back?.late()) ?? 0;
    this.#changed();
  }

  // The dialog.

  ask() {
    this.asking = true;
    this.failed = false;
    this.#changed();
    void this.count();
  }
  close() {
    this.asking = false;
    this.#changed();
  }

  async count(): Promise<void> {
    this.amount = "counting";
    this.#changed();
    try {
      const { latest } = await everyChange(
        this.#sides.storage(this.#sides.inUse),
        null,
        new AbortController().signal,
      );
      const amount = { files: 0, bytes: 0 };
      for (const change of latest.values())
        if (change.type === "file") {
          amount.files += 1;
          amount.bytes += change.file.size;
        }
      this.amount = amount;
    } catch {
      this.amount = "unknown";
    }
    this.#changed();
  }

  // The presses. One at a time; none throws.

  async #press(work: () => Promise<void>): Promise<void> {
    if (this.busy || this.#left) return;
    this.busy = true;
    this.failed = false;
    this.#changed();
    try {
      await work();
    } catch (error) {
      console.warn("My files couldn't do that", error);
      this.failed = true;
    } finally {
      this.busy = false;
      this.#changed();
    }
  }

  async #run(
    move: CloudMove,
    work: () => Promise<void> = () => move.run(),
  ): Promise<void> {
    if (this.#left || this.running) return;
    this.running = true;
    this.elsewhere = false;
    this.#sides.named();
    this.#deps.awake?.set(true);
    // Fewer browsers clear what is known of the copies by themselves then.
    void globalThis.navigator?.storage?.persist?.().catch(() => {});
    this.#changed();
    try {
      await work();
    } finally {
      this.running = false;
      this.#deps.awake?.set(false);
      this.#changed();
    }
    if (move.status.state === "elsewhere") await this.#lookElsewhere();
  }

  /** "Start copying". Goes on from what an earlier try copied. */
  async start(): Promise<void> {
    const { inUse, other, account } = this.#sides;
    if (other.id === null) return;
    const there = { service: other.service, id: other.id };
    this.asking = false;
    await this.#press(async () => {
      // Tries with an account that isn't connected any more.
      for (const old of await MoveRecords.of(account, this.#deps.database))
        if (
          old.from.service === inUse.service &&
          (old.from.id !== inUse.id || old.to.id !== there.id)
        )
          await new MoveRecords(old.id, this.#deps.database).clear();
      // They moved this way before, and back on another device: that one's lines are of files that went.
      if (!this.#to || over.includes(this.#to.phase)) {
        await this.#records(inUse.id, there.id).clear();
        this.#to = this.#move(inUse, there);
      }
      await this.#to.enter("copying");
      await this.#to.forgive();
    });
    if (this.#to?.phase === "copying") await this.#run(this.#to);
  }

  /** "Continue", and "Try again" when the other service was full or something went wrong. */
  async goOn(): Promise<void> {
    if (this.#to?.phase !== "copying" || this.running) return;
    await this.#run(this.#to);
  }

  /** "Try again", for the files that couldn't be copied. */
  async retry(): Promise<void> {
    const move = this.going ?? this.behind;
    if (!move) return;
    await this.#press(async () => {
      await move.forgive();
      if (move === this.#to) await move.enter("copying");
    });
    await this.#run(move);
    if (move === this.#back) await this.#lookLate();
  }

  pause(): Promise<void> {
    return this.#press(async () => {
      await Promise.all([this.#to?.pause(), this.#back?.pause()]);
    });
  }

  /** "Stop", and "Keep Google Drive": the copies stay. */
  stop(): Promise<void> {
    return this.#press(async () => {
      await this.#to?.pause();
      await this.#to?.enter("stopped");
      if (this.#to?.phase === "stopped") this.lost = false;
    });
  }

  /**
   * "Use Dropbox". What was saved since the copying ended goes first. True when it is in use; otherwise the page shows
   * why not.
   */
  async use(): Promise<boolean> {
    const move = this.going;
    const { inUse, other } = this.#sides;
    if (move?.phase !== "copied" || other.id === null) return false;
    const known = move.status.failed.length;
    await this.#press(() => move.enter("copying"));
    await this.#run(move);
    if (move.status.state !== "copied") return false;
    // One more that couldn't be copied: they said yes without knowing of it.
    if (move.status.failed.length > known) return false;
    let used = false;
    await this.#press(async () => {
      try {
        await this.#sides.use(other.service);
      } catch (error) {
        // Maybe only the answer was lost: then this finds it in use, and `open` notes it.
        await this.#sides.recheck();
        throw error;
      }
      used = true;
      await move.enter("used");
      // What was moved the other way before is behind them.
      await this.#records(other.id!, inUse.id).clear();
      await this.#sides.recheck();
    });
    return used;
  }

  /** "Copy them to Dropbox". True when nothing is left. */
  async copyLate(): Promise<boolean> {
    const move = this.behind;
    if (!move || this.running) return false;
    await this.#run(move);
    if (move.status.state !== "copied") {
      await this.#lookLate();
      return false;
    }
    this.late = 0;
    this.#changed();
    return move.status.failed.length === 0;
  }

  /** "Move to Google Drive's trash", once they were asked. */
  async remove(): Promise<void> {
    const move = this.behind;
    if (!move || this.running) return;
    this.removing = true;
    try {
      await this.#run(move, () => move.remove(() => this.#sides.stillInUse()));
    } finally {
      this.removing = false;
      this.cleared = move.status.state === "removed";
      this.#changed();
    }
    // Another device chose the other one: this page goes by that.
    if (move.status.state === "not-in-use") await this.#sides.recheck();
  }

  /** "Keep them": nothing asks again. */
  keepOriginals(): Promise<void> {
    return this.#press(async () => {
      await this.behind?.enter("done");
    });
  }

  async disconnectOther(): Promise<boolean> {
    let done = false;
    await this.#press(async () => {
      await this.#sides.disconnectOther();
      done = true;
    });
    return done;
  }

  /** The connection is back, or somebody looks at the page: waits no longer. */
  readonly wake = () => {
    this.#to?.goOn();
    this.#back?.goOn();
  };

  /** A new answer of our server, which says the same. */
  update(sides: CloudSides) {
    this.#sides = sides;
    sides.onLeave(() => this.#leave());
  }

  /** Signed out, or other connections: this one does nothing more. */
  async #leave(): Promise<void> {
    this.#left = true;
    clearTimeout(this.#timer);
    this.asking = false;
    await Promise.all([this.#to?.pause(), this.#back?.pause()]);
    this.#deps.awake?.set(false);
  }
  leave(): Promise<void> {
    return this.#leave();
  }
  get over(): boolean {
    return this.#left;
  }
}

const keyOf = ({ account, inUse, other }: CloudSides) =>
  `${account} ${inUse.id} ${other.id}`;
let current: { key: string; mover: Mover } | null = null;

/** The one of this page, for the connections as they are now. */
export function moverFor(sides: CloudSides): Mover {
  const key = keyOf(sides);
  if (current?.key === key && !current.mover.over) {
    if (current.mover.sides !== sides) current.mover.update(sides);
    return current.mover;
  }
  if (current) {
    window.removeEventListener("online", current.mover.wake);
    void current.mover.leave();
  }
  const mover = new Mover(sides);
  current = { key, mover };
  void mover
    .open()
    .catch((error: unknown) =>
      console.warn("My files couldn't look how far the copying is", error),
    );
  window.addEventListener("online", mover.wake);
  return mover;
}
