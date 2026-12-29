import { webkit, type Browser, type BrowserContext } from "@playwright/test";
import { MUTE_SCRIPT } from "./mute";

/**
 * Mutes every page of every WebKit browser this process opens, also those of a context or page a test makes
 * itself. WebKit has no mute switch (tests/mute.ts), and adding the script spec by spec left six specs playing
 * out loud beside Bryan at night (29 December 2026). Each Playwright config calls this: every worker loads its
 * config before it opens a browser. `mute-webkit.spec.ts` checks it.
 */
export function muteWebKit() {
  const type = webkit as typeof webkit & { __muted?: boolean };
  if (type.__muted) return;
  type.__muted = true;

  const muted = async (opening: Promise<BrowserContext>) => {
    const context = await opening;
    await context.addInitScript(MUTE_SCRIPT);
    return context;
  };

  const launch = type.launch.bind(type);
  type.launch = async (options) => {
    const browser: Browser = await launch(options);
    const newContext = browser.newContext.bind(browser);
    browser.newContext = (choices) => muted(newContext(choices));
    // Its own context, muted, that closes with the page, as Playwright's own newPage does.
    browser.newPage = async (choices) => {
      const context = await browser.newContext(choices);
      const page = await context.newPage();
      page.once("close", () => void context.close().catch(() => {}));
      return page;
    };
    return browser;
  };

  const launchPersistentContext = type.launchPersistentContext.bind(type);
  type.launchPersistentContext = (folder, options) =>
    muted(launchPersistentContext(folder, options));
}
