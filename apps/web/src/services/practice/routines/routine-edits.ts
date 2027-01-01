import {
  RecordsWithEdits,
  type KeepingOptions,
} from "../../kept-edits/kept-edits";
import { routineEditsKey } from "../../kept-edits/kept-edits-key";
import { resourcesOver } from "../../kept-edits/resources-over";
import type { EditableRecords } from "../../records";
import {
  applyRoutineEdit,
  type RoutineEdit,
  type RoutineEdits,
  type RoutineRecord,
} from "./routines";

const same = (a: unknown, b: unknown) =>
  JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
const pick = ({ title, drills }: RoutineEdit): RoutineEdit => ({
  title,
  drills,
});

/** An account's routines, with what was changed on a routine's page kept here until it can be sent (kept-edits.ts). */
export class RoutinesWithEdits
  extends RecordsWithEdits<RoutineRecord>
  implements RoutineEdits
{
  constructor(
    account: EditableRecords<RoutineRecord>,
    uid: string,
    ...options: KeepingOptions
  ) {
    super(account, routineEditsKey(uid), ...options);
  }

  protected lay(
    current: RoutineRecord,
    opened: Partial<RoutineRecord>,
    edited: Partial<RoutineRecord>,
  ): RoutineRecord {
    return {
      ...current,
      ...edited,
      ...applyRoutineEdit(
        current,
        { ...current, ...opened },
        { ...current, ...edited },
      ),
      ...resourcesOver(current, opened, edited),
    };
  }

  async edit(id: string, opened: RoutineEdit, edited: RoutineEdit) {
    const sent = await this.keepAndSend(id, opened, edited, [
      "title",
      "drills",
    ]);
    return pick(sent ?? edited);
  }

  async change(
    known: RoutineRecord,
    next: RoutineRecord,
  ): Promise<RoutineRecord> {
    const changed = (Object.keys(next) as (keyof RoutineRecord)[]).filter(
      (field) => !same(next[field], known[field]),
    );
    const sent = await this.keepAndSend(known.id, known, next, changed);
    return sent ?? { ...next, updatedAt: Date.now() };
  }
}
