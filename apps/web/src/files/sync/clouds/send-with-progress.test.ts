import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { sendWithProgress } from "./send-with-progress";

/** The browser's request, answered by hand. */
class FakeRequest {
  static last: FakeRequest;
  upload: { onprogress?: (at: { loaded: number; total: number }) => void } = {};
  onload = () => {};
  onerror = () => {};
  onabort = () => {};
  onloadend = () => {};
  status = 0;
  responseText = "";
  sent: unknown;
  opened: string[] = [];
  headers: Record<string, string> = {};
  constructor() {
    FakeRequest.last = this;
  }
  open(...args: string[]) {
    this.opened = args;
  }
  setRequestHeader(name: string, value: string) {
    this.headers[name] = value;
  }
  getAllResponseHeaders() {
    return "content-type: application/json\r\nrange: bytes=0-41\r\n";
  }
  send(body: unknown) {
    this.sent = body;
  }
  abort() {
    this.onabort();
    this.onloadend();
  }
}

beforeEach(() => void vi.stubGlobal("XMLHttpRequest", FakeRequest));
afterEach(() => void vi.unstubAllGlobals());

const start = (init: RequestInit = {}) => {
  const heard: number[] = [];
  const answer = sendWithProgress((share) => heard.push(share))(
    "https://up.example/1",
    { method: "PUT", headers: { Authorization: "Bearer x" }, ...init },
  );
  return { heard, answer, request: FakeRequest.last };
};

it("sends as fetch does, says how far it is, and answers as fetch does", async () => {
  const body = new Blob(["abcd"]);
  const { heard, answer, request } = start({ body });
  expect(request.opened).toEqual(["PUT", "https://up.example/1"]);
  expect(request.headers).toEqual({ authorization: "Bearer x" });
  expect(request.sent).toBe(body);
  request.upload.onprogress!({ loaded: 1, total: 4 });
  request.upload.onprogress!({ loaded: 4, total: 4 });
  expect(heard).toEqual([0.25, 1]);
  request.status = 308;
  request.responseText = '{"id":"f1"}';
  request.onload();
  const response = await answer;
  expect(response.status).toBe(308);
  expect(response.headers.get("Range")).toBe("bytes=0-41");
  expect(await response.json()).toEqual({ id: "f1" });
});

it("rejects when there is no answer, and when it is stopped", async () => {
  const lost = start();
  lost.request.onerror();
  await expect(lost.answer).rejects.toBeInstanceOf(TypeError);

  const stop = new AbortController();
  const stopped = start({ signal: stop.signal });
  stop.abort();
  await expect(stopped.answer).rejects.toMatchObject({ name: "AbortError" });
  await expect(start({ signal: stop.signal }).answer).rejects.toMatchObject({
    name: "AbortError",
  });
});

it("settles for answers without a body, and for a status that isn't one", async () => {
  for (const status of [204, 205, 304]) {
    const { answer, request } = start();
    request.status = status;
    request.onload();
    expect((await answer).status).toBe(status);
  }
  const odd = start();
  odd.request.status = 0;
  odd.request.onload();
  await expect(odd.answer).rejects.toBeInstanceOf(TypeError);
});

it("rejects with an AbortError when the browser stops it by itself", async () => {
  const { answer, request } = start();
  request.abort();
  await expect(answer).rejects.toMatchObject({ name: "AbortError" });
});
