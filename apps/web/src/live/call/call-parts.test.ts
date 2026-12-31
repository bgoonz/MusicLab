import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { find, mount } from "../../testing/mini-react";

vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  ...(await import("../../testing/mini-react")).hooks,
}));
const { workerFetch } = vi.hoisted(() => ({ workerFetch: vi.fn() }));
vi.mock("../../services/worker-request", () => ({ workerFetch }));

import { canSetVolume } from "./CallSettings";
import { RelayNote } from "./RelayNote";
import { StatusLine } from "./StatusLine";
import { buyRelayHour, type useIceServers } from "./useIceServers";

type Relay = ReturnType<typeof useIceServers>;

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(1_000_000);
});
afterEach(() => vi.useRealTimers());

const relayNote = (relayUntil: number | null, failed: boolean) => {
  const relay = {
    relayUntil,
    offer: null,
    state: { kind: "idle" },
  } as unknown as Relay;
  const { result } = mount(() => RelayNote({ relay, failed }));
  return result as { props: Record<string, unknown> } | null;
};
const words = (note: ReturnType<typeof relayNote>) =>
  JSON.stringify(note?.props.children);

it("the relay's line is true: on, on but not getting through, or over", () => {
  expect(relayNote(null, false)).toBeNull();
  expect(words(relayNote(2_000_000, false))).toContain("Using the relay until");
  expect(words(relayNote(2_000_000, true))).toContain("didn't get through");
  expect(relayNote(500_000, false)!.props["data-testid"]).toBe("relay-ended");
  // Over, and the call failed: what someone without a relay is told.
  expect(words(relayNote(500_000, true))).toBe(words(relayNote(null, true)));
});

it("the relay's error keeps its code, which says whether to buy again", async () => {
  workerFetch.mockResolvedValue({
    ok: false,
    json: async () => ({ error: "That hour is over.", code: "turn_ended" }),
  });
  await expect(buyRelayHour("token", "q1", "r1")).rejects.toMatchObject({
    message: "That hour is over.",
    code: "turn_ended",
  });
});

it("only the state of the call is read out, not the figures that keep changing", () => {
  const Line = (StatusLine as unknown as { type: typeof StatusLine }).type;
  const line = (Line as unknown as (props: Record<string, unknown>) => unknown)(
    {
      status: "connected",
      stats: { rttMs: 42, quality: "good" },
      other: "Ben",
      everConnected: true,
    },
  );
  const spoken = find(line, (e) => e.props.role === "status")!;
  expect(spoken.props["data-testid"]).toBeUndefined();
  expect(JSON.stringify(spoken.props.children)).not.toContain("42");
  expect(JSON.stringify(line)).toContain("42");
});

it("their volume is offered only where the browser lets a page set it", () => {
  expect(canSetVolume({ volume: 1 })).toBe(true);
  expect(
    canSetVolume({
      get volume() {
        return 1;
      },
      set volume(_: number) {},
    }),
  ).toBe(false);
});
