import { useRef } from "react";
import type { Tool } from "@practice-lab/protocol";
import { useServices } from "../app/services";
import { addPublishedImage } from "../services/community";
import {
  checkedThumbnail,
  wantsThumbnail,
  type ToolRecord,
} from "../services/tools";

/**
 * The card picture for a tool built with AI: hand the returned function to `ToolFrame`'s `onSnapshot`
 * and the picture of the running tool is kept with the tool. Undefined (no picture taken) unless the
 * frame shows your saved tool's current version, that version was built with AI, and the tool has no
 * picture of it yet. Template copies and hand edits keep what they had.
 */
export function useThumbnailCapture(
  record: ToolRecord | null,
  shown: Tool | null,
): ((image: string) => void) | undefined {
  const { tools, community, user } = useServices();
  // Versions pictured during this visit, so running the tool again doesn't take another.
  const taken = useRef(new Set<string>());
  if (
    !record ||
    !shown ||
    shown.manifest.id !== record.id ||
    taken.current.has(record.currentVersionId)
  )
    return undefined;
  if (record.thumbnail?.versionId === record.currentVersionId) return undefined;

  return (image: string) => {
    void (async () => {
      const [latest, version] = await Promise.all([
        tools.get(record.id),
        tools.current(record.id),
      ]);
      // Only a picture of the version the tool shows, and only if it is still the one running here.
      if (
        !latest ||
        !version ||
        version.tool.html !== shown.html ||
        !wantsThumbnail(latest, version)
      )
        return;
      if (taken.current.has(version.id)) return;
      const thumbnail = checkedThumbnail(image, version.id);
      if (!thumbnail) return;
      taken.current.add(version.id);
      try {
        await tools.setThumbnail(record.id, thumbnail);
      } catch {
        taken.current.delete(version.id);
        return;
      }
      await addPublishedImage(
        community,
        user,
        record.id,
        version.number,
        thumbnail.image,
      ).catch(() => {});
    })().catch(() => {
      /* the card keeps its label */
    });
  };
}
