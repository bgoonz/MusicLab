/**
 * Not our Worker: a small one with only what reading a picture would add to it, to see what each way costs.
 * measure.ts sends everything it fetches to a stand-in on this computer, so its OpenRouter client reaches nobody.
 */
import { feedbackPictures } from "../../../../apps/worker/src/feedback/pictures";
import { createOpenRouterModel } from "../../../../packages/generator/src/models/openrouter";
import { LessonReadingSchema } from "../../../../packages/protocol/src/ai/lesson-picture";
import { checkReading } from "../../../../packages/sdk/src/lesson-picture/checks";

/** Passes one picture on in the least a request can hold. */
const passOn = (url: string) =>
  fetch("https://openrouter.ai/pass-on", {
    method: "POST",
    body: `{"image_url":{"url":${url}}}`,
  });

const model = createOpenRouterModel({ apiKey: "stand-in" });
/** The whole of it: our OpenRouter client, the format and our checks. */
async function read(url: string) {
  const { text } = await model.complete({
    model: "stand-in",
    effort: "low",
    messages: [
      { role: "system", content: "x".repeat(12_000) },
      { role: "user", content: [{ type: "image_url", image_url: { url } }] },
    ],
  });
  const reading = LessonReadingSchema.parse(JSON.parse(text));
  return { reading, problems: checkReading(reading) };
}

/** A data URL in JSON, as the tool builder and the feedback form send pictures. */
async function fromJson(request: Request) {
  const { picture } = (await request.json()) as { picture: string };
  const start = "data:image/jpeg;base64,";
  const isJpeg =
    picture.startsWith(start) &&
    atob(picture.slice(start.length)).startsWith("\xff\xd8\xff");
  if (!isJpeg) throw new Error("Not a picture");
  return picture;
}
/** The picture's own bytes. What we make of them is base64 by itself, so there is nothing to check but the start. */
async function fromBytes(request: Request) {
  const bytes = new Uint8Array(await request.arrayBuffer());
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) throw new Error("Not a picture");
  const { toBase64 } = bytes as unknown as { toBase64(): string };
  return `data:image/jpeg;base64,${toBase64.call(bytes)}`;
}

const routes: Record<string, (request: Request) => Promise<unknown>> = {
  "/nothing": async () => "ok",
  "/feedback": async (request) => {
    const { pictures } = (await request.json()) as { pictures: unknown };
    await passOn(JSON.stringify(feedbackPictures(pictures)));
  },
  "/json": async (request) =>
    void (await passOn(JSON.stringify(await fromJson(request)))),
  "/bytes": async (request) =>
    void (await passOn(`"${await fromBytes(request)}"`)),
  "/read-json": async (request) => read(await fromJson(request)),
  "/read-bytes": async (request) => read(await fromBytes(request)),
};

export default {
  async fetch(request: Request) {
    const route = routes[new URL(request.url).pathname];
    if (!route) return new Response("Not found", { status: 404 });
    return Response.json((await route(request)) ?? "ok");
  },
};
