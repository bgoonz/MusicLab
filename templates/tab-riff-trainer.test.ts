import { describe, expect, it } from "vitest";
import { cutScript, runScript } from "./cut-script";

const FILE = "tab-riff-trainer.html";

/** Undo takes back edits to the tab on screen, so another tab on screen starts with nothing to undo. */
describe("Tab & Riff Trainer: Undo belongs to one tab", () => {
  const run = (head: string, then: string) => {
    const undone = ["an edit to the tab that was on screen"];
    let press = () => {};
    const button = {
      addEventListener: (_: string, handler: () => void) => (press = handler),
    };
    const tab = { id: "b", name: "My tab 2", tab: "0-3" };
    const mine = [{ id: "a", name: "My tab 1", tab: "5-7" }, tab];
    runScript(`${cutScript(FILE, head)} ${then}`, {
      undone,
      mine,
      deleted: tab,
      own: () => tab,
      deleteTab: button,
      $: () => button,
      setTimeout: () => 1,
      clearTimeout: () => {},
    });
    press();
    return undone;
  };

  it("after a tab is deleted", () => {
    expect(run('deleteTab.addEventListener("click"', "")).toEqual([]);
  });
  it("after a deleted tab comes back", () => {
    expect(run('$("undo-delete").addEventListener("click"', "")).toEqual([]);
  });
  it("after Write opens the last tab written", () => {
    expect(run("function openOwn() {", "openOwn();")).toEqual([]);
  });
});
