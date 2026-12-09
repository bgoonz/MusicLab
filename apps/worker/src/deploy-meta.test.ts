import { describe, expect, it } from "vitest";
import { deployMeta } from "./deploy-meta";

describe("GET /deploy-meta", () => {
  it("serves the commit the deploy script set", async () => {
    const response = deployMeta({ DEPLOY_COMMIT: "e32d887abc" });
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual({ commit: "e32d887abc" });
  });

  it("answers null when the Worker was deployed without one", async () => {
    expect(await deployMeta({}).json()).toEqual({ commit: null });
    expect(await deployMeta({ DEPLOY_COMMIT: "not a sha; rm" }).json()).toEqual(
      { commit: null },
    );
  });
});
