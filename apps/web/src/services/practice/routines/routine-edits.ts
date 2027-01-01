import { RecordsWithEdits, type KeepingOptions } from "../../kept-edits/kept-edits";
import { routineEditsKey } from "../../kept-edits/kept-edits-key";
import type { EditableRecords } from "../../records";
import {
  applyRoutineEdit,
  type RoutineEdit,
  type RoutineEdits,
  type RoutineRecord,
} from "./routines";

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
      ...applyRoutineEdit(
        current,
        { ...current, ...opened },
        { ...current, ...edited },
      ),
    };
  }

  async edit(id: string, opened: RoutineEdit, edited: RoutineEdit) {
    const sent = await this.keepAndSend(id, opened, edited, [
      "title",
      "drills",
    ]);
    return pick(sent ?? edited);
  }
}
