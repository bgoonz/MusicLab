import { describe, expect, it } from "vitest";
import type { ChatModel } from "@practice-lab/generator";
import type { GenerateEvent } from "@practice-lab/protocol";
import { createApp } from "./app";

const reply = `Done.\n\`\`\`html\n<script type="application/lab-manifest">{"id":"x","version":1,"sdkVersion":"0","title":"Drone Lab","category":"Technique","description":"A drone.","instructions":"Play long tones against it."}</script>\n<script>lab.sound.drone("A3")</script>\n\`\`\``;
const chat: ChatModel = {
  complete: async () => ({ text: reply, finishReason: "stop" }),
};
const sources = async () => ({
  reference: "ref",
  conventions: "conv",
  templates: [],
});
const models = async () => [
  {
    id: "anthropic/claude-opus-5.5",
    name: "Claude Opus 5.5",
    inputPrice: 4,
    outputPrice: 20,
    contextLength: 1_000_000,
    recommended: true,
  },
];

const JSON_HEADERS = { "Content-Type": "application/json" };

const app = (withKey = true) =>
  createApp({
    chat: withKey ? chat : null,
    loadSources: sources,
    listModels: models,
    defaultModel: "anthropic/claude-opus-5.5",
    defaultEffort: "high",
  });

async function events(response: Response) {
  return (await response.text())
    .trim()
    .split("\n")
    .map((line) => JSON.parse(line) as GenerateEvent);
}

describe("API server", () => {
  it("reports whether it has a key", async () => {
    expect(await (await app().request("/api/status")).json()).toMatchObject({
      configured: true,
      defaultModel: "anthropic/claude-opus-5.5",
    });
    expect(
      await (await app(false).request("/api/status")).json(),
    ).toMatchObject({
      configured: false,
      message: expect.stringContaining("OPENROUTER_API_KEY"),
    });
  });

  it("streams generation events ending in a tool", async () => {
    const response = await app().request("/api/generate", {
      method: "POST",
      headers: JSON_HEADERS,
      body: JSON.stringify({ mode: "create", prompt: "a drone" }),
    });
    expect(response.headers.get("content-type")).toContain("ndjson");
    const all = await events(response);
    expect(all[0]).toMatchObject({ type: "status" });
    expect(all.at(-1)).toMatchObject({
      type: "tool",
      tool: { manifest: { title: "Drone Lab" } },
      summary: "Done.",
    });
  });

  it("rejects invalid requests and requests it can't serve", async () => {
    const bad = await app().request("/api/generate", {
      method: "POST",
      headers: JSON_HEADERS,
      body: JSON.stringify({ mode: "create", prompt: "" }),
    });
    expect(bad.status).toBe(400);
    const badModel = await app().request("/api/generate", {
      method: "POST",
      headers: JSON_HEADERS,
      body: JSON.stringify({
        mode: "create",
        prompt: "x",
        model: "not a model",
      }),
    });
    expect(badModel.status).toBe(400);
    const noKey = await app(false).request("/api/generate", {
      method: "POST",
      headers: JSON_HEADERS,
      body: JSON.stringify({ mode: "create", prompt: "x" }),
    });
    expect(noKey.status).toBe(503);
  });

  it("returns model errors as an error event", async () => {
    const failing = createApp({
      chat: {
        complete: async () => ({ text: "no file", finishReason: "stop" }),
      },
      loadSources: sources,
      listModels: models,
      defaultModel: "m/x",
      defaultEffort: "low",
    });
    const all = await events(
      await failing.request("/api/generate", {
        method: "POST",
        headers: JSON_HEADERS,
        body: JSON.stringify({ mode: "create", prompt: "x" }),
      }),
    );
    expect(all.at(-1)).toMatchObject({
      type: "error",
      message: expect.stringContaining("did not contain a tool file"),
    });
  });

  it("cleans up a lesson into notes and a plan", async () => {
    const lesson = createApp({
      chat: {
        complete: async () => ({
          text: '```json\n{"title":"Drones","notes":"## Long tones","plan":[{"title":"Long tones on A"}]}\n```',
          finishReason: "stop",
        }),
      },
      loadSources: sources,
      listModels: models,
      defaultModel: "m/x",
      defaultEffort: "low",
    });
    const all = (
      await (
        await lesson.request("/api/lesson", {
          method: "POST",
          headers: JSON_HEADERS,
          body: JSON.stringify({ transcript: "so uh long tones" }),
        })
      ).text()
    )
      .trim()
      .split("\n")
      .map((l) => JSON.parse(l));
    expect(all.at(-1)).toMatchObject({
      type: "lesson",
      digest: {
        title: "Drones",
        plan: [{ title: "Long tones on A", template: null }],
      },
    });
    expect(
      (
        await app().request("/api/lesson", {
          method: "POST",
          headers: JSON_HEADERS,
          body: JSON.stringify({ transcript: "" }),
        })
      ).status,
    ).toBe(400);
    expect(
      (
        await app(false).request("/api/lesson", {
          method: "POST",
          headers: JSON_HEADERS,
          body: JSON.stringify({ transcript: "x" }),
        })
      ).status,
    ).toBe(503);
  });

  it("serves the model list", async () => {
    expect(await (await app().request("/api/models")).json()).toEqual(
      await models(),
    );
  });

  it("refuses paid requests from other sites or without JSON", async () => {
    const body = JSON.stringify({ mode: "create", prompt: "x" });
    const evil = await app().request("/api/generate", {
      method: "POST",
      headers: { ...JSON_HEADERS, Origin: "https://evil.example" },
      body,
    });
    expect(evil.status).toBe(403);
    const crossSite = await app().request("/api/lesson", {
      method: "POST",
      headers: { ...JSON_HEADERS, "Sec-Fetch-Site": "cross-site" },
      body: JSON.stringify({ transcript: "x" }),
    });
    expect(crossSite.status).toBe(403);
    const plain = await app().request("/api/generate", {
      method: "POST",
      headers: { "Content-Type": "text/plain" },
      body,
    });
    expect(plain.status).toBe(415);
    const fromApp = await app().request("/api/generate", {
      method: "POST",
      headers: { ...JSON_HEADERS, Origin: "http://localhost:5173" },
      body,
    });
    expect(fromApp.status).toBe(200);
  });
});
