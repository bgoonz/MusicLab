import { describe, expect, it } from "vitest";
import {
  communityImage,
  isCommunityImagePath,
  jpegBytes,
} from "./community-image";

const JPEG = "data:image/jpeg;base64,/9j/4AAQSkZJRg==";
const firestore = (image: string | undefined, status = 200) => {
  const calls: string[] = [];
  const send = (async (url: string) => {
    calls.push(url);
    return new Response(
      JSON.stringify(
        image === undefined
          ? {}
          : { fields: { image: { stringValue: image } } },
      ),
      { status },
    );
  }) as unknown as typeof fetch;
  return { send, calls };
};
const get = (path: string, method = "GET") =>
  new Request(`https://w.example${path}`, { method });

describe("community images", () => {
  it("matches only picture paths", () => {
    expect(isCommunityImagePath("/community-image/ada-drill-1.jpg")).toBe(true);
    expect(isCommunityImagePath("/community-image/../x.jpg")).toBe(false);
    expect(isCommunityImagePath("/free/offer")).toBe(false);
  });

  it("decodes JPEG data: URLs and nothing else", () => {
    expect(jpegBytes(JPEG)?.slice(0, 2)).toEqual(new Uint8Array([0xff, 0xd8]));
    expect(jpegBytes("data:image/png;base64,iVBORw0KGgo=")).toBeNull();
    expect(jpegBytes("data:image/jpeg;base64,AAAA")).toBeNull(); // not a JPEG inside
    expect(jpegBytes(42)).toBeNull();
  });

  it("serves the stored picture as image/jpeg, reading only the image field", async () => {
    const { send, calls } = firestore(JPEG);
    const response = await communityImage(
      get("/community-image/ada-drill-1.jpg"),
      { projectId: "p", fetch: send },
    );
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("image/jpeg");
    expect(response.headers.get("cache-control")).toContain("public");
    expect(new Uint8Array(await response.arrayBuffer()).slice(0, 2)).toEqual(
      new Uint8Array([0xff, 0xd8]),
    );
    expect(calls[0]).toBe(
      "https://firestore.googleapis.com/v1/projects/p/databases/(default)/documents/community/ada-drill-1?mask.fieldPaths=image",
    );
  });

  it("answers 404 for a tool without a picture or not published", async () => {
    expect(
      (
        await communityImage(get("/community-image/ada-drill-1.jpg"), {
          projectId: "p",
          fetch: firestore(undefined).send,
        })
      ).status,
    ).toBe(404);
    expect(
      (
        await communityImage(get("/community-image/ada-drill-1.jpg"), {
          projectId: "p",
          fetch: firestore(undefined, 404).send,
        })
      ).status,
    ).toBe(404);
    expect(
      (
        await communityImage(get("/community-image/ada-drill-1.jpg"), {
          projectId: "p",
          fetch: firestore("https://evil.example/x.jpg").send,
        })
      ).status,
    ).toBe(404);
  });

  it("refuses other methods and answers HEAD without a body", async () => {
    expect(
      (
        await communityImage(get("/community-image/ada-drill-1.jpg", "POST"), {
          projectId: "p",
          fetch: firestore(JPEG).send,
        })
      ).status,
    ).toBe(405);
    const head = await communityImage(
      get("/community-image/ada-drill-1.jpg", "HEAD"),
      { projectId: "p", fetch: firestore(JPEG).send },
    );
    expect(head.status).toBe(200);
    expect(head.body).toBeNull();
  });

  it("uses the cache before Firestore", async () => {
    const stored = new Map<string, Response>();
    const cache = {
      match: async (r: Request) => stored.get(r.url)?.clone(),
      put: async (r: Request, res: Response) => {
        stored.set(r.url, res);
      },
    };
    const first = firestore(JPEG);
    await communityImage(get("/community-image/ada-drill-1.jpg"), {
      projectId: "p",
      fetch: first.send,
      cache,
    });
    const second = firestore(JPEG);
    const again = await communityImage(
      get("/community-image/ada-drill-1.jpg"),
      { projectId: "p", fetch: second.send, cache },
    );
    expect(again.status).toBe(200);
    expect(second.calls).toHaveLength(0);
  });

  it("ignores the query string when using the cache, so ?x=1 can't force a Firestore read", async () => {
    const stored = new Map<string, Response>();
    const cache = {
      match: async (r: Request) => stored.get(r.url)?.clone(),
      put: async (r: Request, res: Response) => {
        stored.set(r.url, res);
      },
    };
    await communityImage(get("/community-image/ada-drill-1.jpg"), {
      projectId: "p",
      fetch: firestore(JPEG).send,
      cache,
    });
    const second = firestore(JPEG);
    const again = await communityImage(
      get("/community-image/ada-drill-1.jpg?v=" + Math.random()),
      { projectId: "p", fetch: second.send, cache },
    );
    expect(again.status).toBe(200);
    expect(second.calls).toHaveLength(0);
  });
});
