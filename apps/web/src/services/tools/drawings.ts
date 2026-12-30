import { apiFetch } from "@practice-lab/protocol";
import type { RunCost } from "@practice-lab/protocol";
import type { AppUser } from "../sign-in/auth";
import { appCheckHeaders } from "../sign-in/app-check";
import { publishedId, type CommunityRepository } from "../community/community";
import {
  DRAWING_MAX_CHARS,
  showableDrawing,
  type ToolRecord,
  type ToolRepository,
} from "./tools";

/**
 * A drawing of a tool in Practice Lab's own style (Bryan, 19 December 2026). The Worker checks its
 * words, picks what to draw and has it engraved (apps/worker/src/pictures/picture.ts); the shapes are kept with the tool and
 * its Community entry. It happens on its own while the tool is being used, never holds anything
 * up, and when there is none (no account, the month's budget used up, any failure) cards show their
 * category's drawing.
 */

interface Asked {
  title: string;
  category: string;
  description: string;
  /** The picture it had was wrong: draw something else. */
  again?: boolean;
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

/** Why there is no drawing: only after `failed` can asking again help now. `blocked`: the check refused its words. */
export type DrawingAnswer = (
  | { image: string }
  | { none: "off" | "limit" | "blocked" | "failed" }
) & {
  /** What the build cost in all, with this picture, when credits paid. */
  cost?: RunCost;
};

export async function requestDrawing(
  api: string,
  idToken: string | null,
  asked: Asked,
): Promise<DrawingAnswer> {
  if (!api || !idToken) return { none: "off" };
  try {
    const response = await apiFetch("never", `${api}/free/picture`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${idToken}`,
        "Content-Type": "application/json",
        ...(await appCheckHeaders()),
      },
      body: JSON.stringify({ ...asked, style: "engraving" }),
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
          answer.reason === "off" ||
          answer.reason === "limit" ||
          answer.reason === "blocked"
            ? answer.reason
            : "failed",
      };
    const { image } = answer;
    return showableDrawing(image) && image.length <= DRAWING_MAX_CHARS
      ? { image, ...cost }
      : { none: "failed", ...cost };
  } catch {
    return { none: "failed" };
  }
}

/** A copy of a Community tool keeps its drawing. Without it the copy is still whole, so a failure is let go. */
export async function keepDrawing(
  tools: ToolRepository,
  toolId: string,
  entry: { drawing?: string },
): Promise<void> {
  if (showableDrawing(entry.drawing))
    await tools.setDrawing(toolId, entry.drawing).catch(() => {});
}

/** Tools asked about during this visit: each is asked once, whatever came of it. */
const asked = new Set<string>();

interface Deps {
  api: string;
  idToken: () => Promise<string | null>;
  tools: ToolRepository;
  community: CommunityRepository;
  user: AppUser;
  request?: typeof requestDrawing;
}

const ask = async (deps: Deps, record: ToolRecord, extra: Partial<Asked>) =>
  (deps.request ?? requestDrawing)(
    deps.api,
    await deps.idToken().catch(() => null),
    {
      title: record.title,
      category: record.category,
      description: record.description,
      ...extra,
    },
  );

/** Your Community entry for this tool, when it is published. */
async function ownEntry({ community, user }: Deps, toolId: string) {
  if (!community.canWrite(user)) return null;
  const entry = await community.get(publishedId(user.id, toolId));
  return entry?.ownerId === user.id ? entry : null;
}

/**
 * Draw one of your own tools, unless it has a drawing or you took it off: kept with the tool, and with its Community
 * entry if it is published. One drawing a tool: a later change keeps it, since it shows what the tool is for, and one
 * its Community entry already has (or had taken off) is used rather than drawing a second. Answers
 * with what the build cost in all, when credits paid for it.
 */
export async function drawTool(
  deps: Deps,
  record: ToolRecord,
  run?: string,
): Promise<RunCost | undefined> {
  if (deps.user.isGuest || !deps.api) return undefined;
  let { drawing } = record;
  let cost: RunCost | undefined;
  if (drawing === undefined) {
    if (asked.has(record.id)) return undefined;
    asked.add(record.id);
    const theirs = (await ownEntry(deps, record.id).catch(() => null))?.drawing;
    if (theirs !== undefined) {
      await deps.tools.setDrawing(record.id, theirs);
      return undefined;
    }
    const answer = await ask(deps, record, run ? { run } : {});
    cost = answer.cost;
    if (!("image" in answer)) return cost;
    drawing = answer.image;
    await deps.tools.setDrawing(record.id, drawing);
  }
  const entry = await ownEntry(deps, record.id);
  if (entry && entry.drawing === undefined)
    await deps.community.setDrawing(entry.id, drawing);
  return cost;
}

/** Put this drawing on your tool and on its Community entry; "" takes the one it has off both. */
export async function replaceDrawing(
  deps: Deps,
  toolId: string,
  drawing: string,
): Promise<void> {
  await deps.tools.setDrawing(toolId, drawing);
  const entry = await ownEntry(deps, toolId);
  if (entry) await deps.community.setDrawing(entry.id, drawing);
}

/**
 * Draw your tool again because its picture is wrong, or missing. It keeps the one it has until a new one arrives, and
 * it never costs credits: it is drawn at Practice Lab's cost, inside your pictures for the day.
 */
export async function redrawTool(
  deps: Deps,
  record: ToolRecord,
): Promise<DrawingAnswer> {
  const answer = await ask(
    deps,
    record,
    showableDrawing(record.drawing) ? { again: true } : {},
  );
  if ("image" in answer) await replaceDrawing(deps, record.id, answer.image);
  return answer;
}
