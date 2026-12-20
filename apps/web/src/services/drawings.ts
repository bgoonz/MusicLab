import type { RunCost } from "@practice-lab/protocol";
import type { AppUser } from "./auth";
import { appCheckHeaders } from "./app-check";
import { publishedId, type CommunityRepository } from "./community";
import {
  DRAWING_HEIGHT,
  DRAWING_MAX_CHARS,
  DRAWING_WIDTH,
  showableImage,
  type ToolRecord,
  type ToolRepository,
} from "./tools";

/**
 * A drawing of a tool in Practice Lab's own style (Bryan, 19 December 2026). The Worker sends the tool's
 * screenshot to an image model (apps/worker/src/picture.ts); the result is shrunk here and kept with the
 * tool and its Community entry. It happens on its own while the tool is being used, never holds anything
 * up, and when there is none (no account, the month's budget used up, any failure) cards show their
 * category's drawing.
 */

interface Asked {
  title: string;
  category: string;
  description: string;
  /** The screenshot (JPEG data: URL), when there is one. */
  image?: string;
  /** The hosted run that built the tool: a build paid with credits pays for its picture too. */
  run?: string;
}

/**
 * Which hosted run built a tool, kept for this tab until its picture is drawn. The Worker looks the run up to
 * see who paid for it; without one (your own key, a later visit) the picture is on Practice Lab.
 */
const runKey = (toolId: string) => `practice-lab:built-by:${toolId}`;
export function rememberBuildRun(toolId: string, runId: string): void {
  try {
    sessionStorage.setItem(runKey(toolId), runId);
  } catch {
    /* private mode: the picture is on Practice Lab */
  }
}
export function buildRunOf(toolId: string): string | undefined {
  try {
    return sessionStorage.getItem(runKey(toolId)) ?? undefined;
  } catch {
    return undefined;
  }
}

/** Why there is no drawing: `off` and `limit` mean asking again now is pointless. */
export type DrawingAnswer = (
  | { image: string }
  | { none: "off" | "limit" | "failed" }
) & {
  /** What the build cost in all, with this picture, when credits paid. */
  cost?: RunCost;
};

export async function requestDrawing(
  api: string,
  idToken: string | null,
  asked: Asked,
  shrink: (image: string) => Promise<string | null> = shrinkDrawing,
): Promise<DrawingAnswer> {
  if (!api || !idToken) return { none: "off" };
  try {
    const response = await fetch(`${api}/free/picture`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${idToken}`,
        "Content-Type": "application/json",
        ...(await appCheckHeaders()),
      },
      body: JSON.stringify(asked),
    });
    const answer = (await response.json()) as {
      status?: unknown;
      image?: unknown;
      reason?: unknown;
      cost?: RunCost;
    };
    const cost = answer.cost?.paid ? { cost: answer.cost } : {};
    if (!response.ok || answer.status !== "drawn")
      return {
        none:
          answer.reason === "off" || answer.reason === "limit"
            ? answer.reason
            : "failed",
      };
    if (
      typeof answer.image !== "string" ||
      !/^data:image\/(jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(answer.image)
    )
      return { none: "failed", ...cost };
    const image = await shrink(answer.image);
    return image ? { image, ...cost } : { none: "failed", ...cost };
  } catch {
    return { none: "failed" };
  }
}

/** The drawing at card size, as a JPEG small enough to keep; null when it can't be read. */
async function shrinkDrawing(source: string): Promise<string | null> {
  const picture = new Image();
  picture.src = source;
  await picture.decode();
  const canvas = document.createElement("canvas");
  canvas.width = DRAWING_WIDTH;
  canvas.height = DRAWING_HEIGHT;
  const context = canvas.getContext("2d");
  if (!context || !picture.naturalWidth) return null;
  // Fill the card: the middle of a picture that came back in another shape.
  const scale = Math.max(
    DRAWING_WIDTH / picture.naturalWidth,
    DRAWING_HEIGHT / picture.naturalHeight,
  );
  const width = picture.naturalWidth * scale;
  const height = picture.naturalHeight * scale;
  context.drawImage(
    picture,
    (DRAWING_WIDTH - width) / 2,
    (DRAWING_HEIGHT - height) / 2,
    width,
    height,
  );
  for (const quality of [0.85, 0.7, 0.5]) {
    const jpeg = canvas.toDataURL("image/jpeg", quality);
    if (showableImage(jpeg) && jpeg.length <= DRAWING_MAX_CHARS) return jpeg;
  }
  return null;
}

/** A copy of a Community tool keeps its drawing. Without it the copy is still whole, so a failure is let go. */
export async function keepDrawing(
  tools: ToolRepository,
  toolId: string,
  entry: { drawing?: string },
): Promise<void> {
  if (showableImage(entry.drawing))
    await tools.setDrawing(toolId, entry.drawing!).catch(() => {});
}

/** Tools asked about during this visit: each is asked once, whatever came of it. */
const asked = new Set<string>();

/**
 * Draw one of your own tools, unless it has a drawing: kept with the tool, and with its Community entry if it
 * is published. One drawing a tool: a later change keeps it, since it shows what the tool is for. Answers with
 * what the build cost in all, when credits paid for it.
 */
export async function drawTool(
  deps: {
    api: string;
    idToken: () => Promise<string | null>;
    tools: ToolRepository;
    community: CommunityRepository;
    user: AppUser;
    request?: typeof requestDrawing;
  },
  record: ToolRecord,
  screenshot: string | undefined,
  run?: string,
): Promise<RunCost | undefined> {
  const { tools, community, user } = deps;
  if (user.isGuest || !deps.api) return undefined;
  let drawing = record.drawing;
  let cost: RunCost | undefined;
  if (!drawing) {
    if (asked.has(record.id)) return undefined;
    asked.add(record.id);
    const answer = await (deps.request ?? requestDrawing)(
      deps.api,
      await deps.idToken().catch(() => null),
      {
        title: record.title,
        category: record.category,
        description: record.description,
        ...(screenshot ? { image: screenshot } : {}),
        ...(run ? { run } : {}),
      },
    );
    cost = answer.cost;
    if (!("image" in answer)) return cost;
    drawing = answer.image;
    await tools.setDrawing(record.id, drawing);
  }
  if (!community.canWrite(user)) return cost;
  const entry = await community.get(publishedId(user.id, record.id));
  if (!entry || entry.ownerId !== user.id || entry.drawing) return cost;
  await community.setDrawing(entry.id, drawing);
  return cost;
}
