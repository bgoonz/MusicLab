import { describe, expect, it } from "vitest";
import { splitHandoff, takeHandoffFromAddress } from "./handoff-fragment";

const CODE = "a".repeat(43);

describe("splitHandoff", () => {
  it("takes the code and keeps anything else in the fragment", () => {
    expect(splitHandoff(`#handoff=${CODE}`)).toEqual({ code: CODE, rest: "" });
    expect(splitHandoff(`#x=1&handoff=${CODE}`)).toEqual({
      code: CODE,
      rest: "#x=1",
    });
    expect(splitHandoff("#section")).toEqual({ code: null, rest: "#section" });
    expect(splitHandoff("")).toEqual({ code: null, rest: "" });
    expect(splitHandoff("#handoff=")).toEqual({ code: null, rest: "" });
  });
});

describe("takeHandoffFromAddress", () => {
  it("removes the code from the address, keeping the page and its query", () => {
    const calls: string[] = [];
    const code = takeHandoffFromAddress(
      { pathname: "/", search: "?from=app", hash: `#handoff=${CODE}` },
      {
        state: { idx: 0 },
        replaceState: (_s, _t, url) => calls.push(String(url)),
      },
    );
    expect(code).toBe(CODE);
    expect(calls).toEqual(["/?from=app"]);
  });

  it("leaves an address without a code alone", () => {
    const calls: string[] = [];
    expect(
      takeHandoffFromAddress(
        { pathname: "/practice/x", search: "", hash: "#top" },
        { state: null, replaceState: (_s, _t, url) => calls.push(String(url)) },
      ),
    ).toBeNull();
    expect(calls).toEqual([]);
  });
});
