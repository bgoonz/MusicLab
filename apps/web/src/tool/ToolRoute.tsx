import { createContext, Fragment, type ReactNode } from "react";
import { useParams } from "react-router";
import { useLoad } from "../app/load";
import { useServices } from "../app/services";
import { useBlocking } from "../community/blocking";
import { practiceFile, templatePath } from "../library/practice-pages/practice-routes";
import { byNewest } from "../library/shelf";
import {
  currentTemplate,
  groupByCategory,
  TEMPLATES,
} from "../library/templates/templates";
import { useListedTemplates } from "../library/templates/useTemplateStatus";
import { latestPublication } from "../services/community/community";

type Destination = { id: string; title: string; to: string };
type Neighbors = { previous: Destination; next: Destination };
/** The tools before and after this one; undefined while the list loads, null when there are none. */
export const ToolNeighbors = createContext<Neighbors | null | undefined>(null);

/**
 * Keep the collection while browsing, but give each tool a fresh page (frame, settings,
 * passage, practice timer and dialogs). Changing a query or hash stays on the same tool.
 */
export function ToolRoute({ children }: { children: ReactNode }) {
  const { id, publishedId, file, slug } = useParams();
  const { listed } = useListedTemplates();
  const { tools, community } = useServices();
  const { isBlocked } = useBlocking();
  const collection = id ? "saved" : publishedId ? "community" : "templates";
  const current =
    id ??
    publishedId ??
    currentTemplate(file ?? practiceFile(slug ?? "") ?? "");

  // One list read per visit to a collection, never a download of every published tool.
  const { value, status } = useLoad<Destination[]>(async () => {
    if (collection === "saved")
      return (await tools.list()).sort(byNewest).map(({ id, title }) => ({
        id,
        title,
        to: `/t/${encodeURIComponent(id)}`,
      }));
    if (collection === "community") {
      return (await community.cards())
        .filter((card) => !isBlocked(card.ownerId))
        .filter(latestPublication)
        .map(({ id, title }) => ({
          id,
          title,
          to: `/community/${encodeURIComponent(id)}`,
        }));
    }
    return [];
  }, [collection, tools, community, isBlocked]);

  const entries: Destination[] = [];
  if (collection === "templates") {
    for (const group of groupByCategory(TEMPLATES)) {
      for (const { file: name, tool } of group.templates) {
        if (!tool || !listed(name)) continue;
        entries.push({
          id: name,
          title: tool.manifest.title,
          to: file ? `/templates/${name}` : templatePath(name),
        });
      }
    }
  } else if (value) entries.push(...value);
  const index = entries.findIndex((entry) => entry.id === current);
  const neighbors =
    entries.length > 1 && index >= 0
      ? {
          previous: entries.at(index - 1)!,
          next: entries[(index + 1) % entries.length]!,
        }
      : collection !== "templates" && status === "loading"
        ? undefined
        : null;
  return (
    <ToolNeighbors.Provider value={neighbors}>
      <Fragment key={current}>{children}</Fragment>
    </ToolNeighbors.Provider>
  );
}
