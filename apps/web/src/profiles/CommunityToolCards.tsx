import { Link } from "react-router";
import { classes } from "../app/interaction/classes";
import type { PublishedTool } from "../services/community/community";
import { useBlocking } from "../community/blocking";

const c = classes();

/** Cards linking to community tools, as a profile's shelf and a post list them. */
export function CommunityToolCards({
  tools,
  testId,
}: {
  tools: PublishedTool[];
  testId?: string;
}) {
  // Tools by people you blocked aren't shown (blocking.tsx).
  const { isBlocked } = useBlocking();
  return (
    <div className={c("cards")} data-testid={testId}>
      {tools
        .filter((tool) => !isBlocked(tool.ownerId))
        .map((tool) => (
          <Link
            key={tool.id}
            to={`/community/${tool.id}`}
            className={c("card")}
          >
            <span className={c("card-category")}>{tool.category}</span>
            <strong>{tool.title}</strong>
            <span className={c("card-description")}>{tool.description}</span>
          </Link>
        ))}
    </div>
  );
}
