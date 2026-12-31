import { RecordsWithEdits, type KeepingOptions } from "../kept-edits/kept-edits";
import { lessonEditsKey } from "../kept-edits/kept-edits-key";
import { listOver } from "../kept-edits/list-over";
import {
  LINKED_PLAYLIST_MAX,
  RESOURCE_VIDEO_MAX,
} from "../tools/youtube-library";
import {
  applyLessonEdit,
  sortLessons,
  type LessonRecord,
  type LessonRepository,
} from "./lessons";

const same = (a: unknown, b: unknown) =>
  JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/** An account's lessons, with what was changed on a lesson kept here until it can be sent (kept-edits.ts). */
export class LessonsWithEdits
  extends RecordsWithEdits<LessonRecord>
  implements LessonRepository
{
  constructor(
    account: LessonRepository,
    uid: string,
    ...options: KeepingOptions
  ) {
    super(account, lessonEditsKey(uid), ...options);
  }

  protected lay(
    current: LessonRecord,
    opened: Partial<LessonRecord>,
    edited: Partial<LessonRecord>,
  ): LessonRecord {
    const { title, lessonDate, notes, plan } = applyLessonEdit(
      current,
      { ...current, ...opened },
      { ...current, ...edited },
    );
    const { videos, playlistIds } = edited;
    return {
      ...current,
      ...edited,
      title,
      lessonDate,
      notes,
      plan,
      // As they were when it began: the change's own list, which can be in another order.
      ...(videos &&
        !same(current.videos, opened.videos) && {
          videos: listOver(
            current.videos ?? [],
            opened.videos ?? [],
            videos,
            (video) => video.videoId,
          ).slice(0, RESOURCE_VIDEO_MAX),
        }),
      ...(playlistIds &&
        !same(current.playlistIds, opened.playlistIds) && {
          playlistIds: listOver(
            current.playlistIds ?? [],
            opened.playlistIds ?? [],
            playlistIds,
          ).slice(0, LINKED_PLAYLIST_MAX),
        }),
    };
  }

  /** An edit can change a lesson's date. */
  override async list() {
    return sortLessons(await super.list());
  }

  async edit(known: LessonRecord, next: LessonRecord): Promise<LessonRecord> {
    const changed = (Object.keys(next) as (keyof LessonRecord)[]).filter(
      (field) => !same(next[field], known[field]),
    );
    const sent = await this.keepAndSend(known.id, known, next, changed);
    return sent ?? { ...next, updatedAt: Date.now() };
  }
}
