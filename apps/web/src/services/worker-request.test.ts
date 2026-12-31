import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const HEADER = { "X-Firebase-AppCheck": "app-check-token" };
vi.mock("./sign-in/app-check", () => ({ appCheckHeaders: vi.fn(async () => HEADER) }));

const fetchMock = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(
  async () => Response.json({}),
);

beforeEach(() => {
  vi.resetModules();
  vi.stubEnv("VITE_FREE_API", "https://worker.test");
  fetchMock.mockClear();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("one JSON request to the Worker", () => {
  it("posts JSON with the ID token and, when asked, App Check", async () => {
    const { workerFetch } = await import("./worker-request");
    await workerFetch("/free/checkout", {
      idToken: "id",
      body: { pack: "p" },
      appCheck: true,
    });
    expect(fetchMock).toHaveBeenCalledWith(
      "https://worker.test/free/checkout",
      {
        method: "POST",
        headers: {
          Authorization: "Bearer id",
          "Content-Type": "application/json",
          ...HEADER,
        },
        body: JSON.stringify({ pack: "p" }),
      },
    );
  });

  it("reads with the ID token alone", async () => {
    const { workerFetch } = await import("./worker-request");
    await workerFetch("/free/credits", { idToken: "id", appCheck: false });
    expect(fetchMock).toHaveBeenCalledWith("https://worker.test/free/credits", {
      headers: { Authorization: "Bearer id" },
    });
  });

  it("can go to another Worker address and hands back the response untouched", async () => {
    const { workerFetch } = await import("./worker-request");
    fetchMock.mockResolvedValueOnce(
      Response.json({ error: "no" }, { status: 403 }),
    );
    const response = await workerFetch("/free/practice/verify", {
      api: "https://other.test",
      idToken: "id",
      body: {},
      appCheck: true,
    });
    expect(fetchMock.mock.calls[0]![0]).toBe(
      "https://other.test/free/practice/verify",
    );
    expect(response.status).toBe(403);
  });
});
