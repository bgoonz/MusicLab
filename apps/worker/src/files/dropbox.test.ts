import { describe, expect, it } from "vitest";
import { DROPBOX_SCOPES, dropbox } from "./dropbox";
import { KeyEnded } from "./provider";

const client = {
  id: "app-key",
  secret: "app-secret",
  redirectUri: "https://practicelabmusic.com/files/connect",
};

interface Asked {
  url: string;
  body: URLSearchParams;
  token: string | null;
}
/** Dropbox's answers, in order. */
function setup(...answers: [status: number, body: unknown][]) {
  const asked: Asked[] = [];
  const send = (async (url, init) => {
    asked.push({
      url: String(url),
      body: new URLSearchParams(String(init?.body ?? "")),
      token: new Headers(init?.headers).get("authorization"),
    });
    const [status, body] = answers[asked.length - 1]!;
    return new Response(JSON.stringify(body), { status });
  }) as typeof fetch;
  return { asked, service: dropbox(client, send) };
}
const given = {
  access_token: "at",
  refresh_token: "key",
  account_id: "dbid:ana",
  scope: ["account_info.read", ...DROPBOX_SCOPES].join(" "),
};

describe("Dropbox's sign-in", () => {
  it("asks for a key that lasts, and only for the files in our folder", async () => {
    const url = new URL(
      await setup().service.allowUrl("the-state", "v".repeat(43)),
    );
    expect(url.origin + url.pathname).toBe(
      "https://www.dropbox.com/oauth2/authorize",
    );
    expect(Object.fromEntries(url.searchParams)).toEqual({
      client_id: "app-key",
      redirect_uri: client.redirectUri,
      response_type: "code",
      scope: "files.metadata.read files.content.read files.content.write",
      state: "the-state",
      code_challenge: expect.stringMatching(/^[\w-]{43}$/),
      code_challenge_method: "S256",
      token_access_type: "offline",
    });
  });

  it("swaps the code once, for the key and the account's id", async () => {
    const { asked, service } = setup([200, given]);
    expect(await service.connect("code", "verifier")).toEqual({
      key: "key",
      account: "dbid:ana",
    });
    expect(asked).toHaveLength(1);
    expect(asked[0]!.url).toBe("https://api.dropboxapi.com/oauth2/token");
    expect(Object.fromEntries(asked[0]!.body)).toEqual({
      grant_type: "authorization_code",
      code: "code",
      code_verifier: "verifier",
      redirect_uri: client.redirectUri,
      client_id: "app-key",
      client_secret: "app-secret",
    });
    const down = setup([503, {}]);
    await expect(down.service.connect("code", "verifier")).rejects.toThrow();
    expect(down.asked).toHaveLength(1);
  });

  it("never connects by half", async () => {
    const less = { ...given, scope: "files.metadata.read" };
    expect(await setup([200, less]).service.connect("c", "v")).toBe(
      "not_allowed",
    );
    for (const without of ["refresh_token", "account_id"])
      await expect(
        setup([200, { ...given, [without]: undefined }]).service.connect(
          "c",
          "v",
        ),
      ).rejects.toThrow("no lasting key");
  });

  it("gets a device its four hours, and knows a key that is over from a bad moment", async () => {
    const fresh = { access_token: "at", expires_in: 14_400 };
    expect(await setup([200, fresh]).service.refresh("key")).toEqual(fresh);
    await expect(
      setup([400, { error: "invalid_grant" }]).service.refresh("key"),
    ).rejects.toBeInstanceOf(KeyEnded);
    const down = setup([500, {}], [200, fresh]);
    expect(await down.service.refresh("key")).toEqual(fresh);
  });

  it("cancels a key by a token made from it", async () => {
    const { asked, service } = setup(
      [200, { access_token: "at" }],
      [200, null],
    );
    expect(await service.revoke("key")).toBe(true);
    expect(asked[1]).toMatchObject({
      url: "https://api.dropboxapi.com/2/auth/token/revoke",
      token: "Bearer at",
    });
    // Over already.
    const over = setup([400, { error: "invalid_grant" }]);
    expect(await over.service.revoke("key")).toBe(true);
    const no = setup([200, { access_token: "at" }], [403, {}]);
    expect(await no.service.revoke("key")).toBe(false);
  });
});
