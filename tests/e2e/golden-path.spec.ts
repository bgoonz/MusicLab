/**
 * The after-deploy check (scripts/golden-path.ts) driven against the local build, so a change to a
 * daily-five tool's buttons breaks here before it breaks the check on the live site. Each page is checked
 * exactly as after a deploy, in a fresh muted context that may only read. YouTube is mocked.
 */
import { expect, test, type Page } from "@playwright/test";
import { DAILY_FIVE } from "../../scripts/daily-five";
import { checkPage, type BrowserName } from "../../scripts/golden-path/check";
import { APP_ORIGIN, SANDBOX_ORIGIN } from "./origins";

const targets = { site: APP_ORIGIN, sandbox: SANDBOX_ORIGIN };

/** A YouTube player whose time moves while it plays, as far as the app's controls need one. */
async function movingPlayer(tab: Page) {
  await tab.route("https://www.youtube.com/iframe_api", (route) =>
    route.fulfill({
      contentType: "application/javascript",
      body: `
      window.YT = { Player: class {
        constructor(iframe, { events }) {
          this.events = events; this.at = 0; this.since = null;
          queueMicrotask(() => events.onReady({ target: this }));
        }
        cueVideoById(video) { this.at = video.startSeconds; this.events.onStateChange({ target: this, data: 5 }); }
        getCurrentTime() { return this.since === null ? this.at : this.at + (performance.now() - this.since) / 1000; }
        getDuration() { return 180; }
        getAvailablePlaybackRates() { return [1]; }
        getPlaybackRate() { return 1; }
        setPlaybackRate() {}
        seekTo(seconds) { this.at = seconds; if (this.since !== null) this.since = performance.now(); }
        playVideo() { this.since ??= performance.now(); this.events.onStateChange({ target: this, data: 1 }); }
        pauseVideo() { this.at = this.getCurrentTime(); this.since = null; this.events.onStateChange({ target: this, data: 2 }); }
      } };
      window.onYouTubeIframeAPIReady();
    `,
    }),
  );
  await tab.route("https://www.youtube-nocookie.com/**", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: "<p>Mock YouTube player</p>",
    }),
  );
}

for (const page of DAILY_FIVE) {
  test(`the after-deploy check passes on ${page.name}`, async ({
    browser,
    browserName,
  }) => {
    test.setTimeout(90_000);
    const result = await checkPage(browser, page, {
      targets,
      browserName: browserName as BrowserName,
      ...(page.id === "video-loop" ? { prepare: movingPlayer } : {}),
    });
    expect(result, result.detail).toMatchObject({ ok: true });
    expect(result.note, result.detail).toBeUndefined();
    expect(result.readyMs).toBeGreaterThan(0);
  });
}

test("the after-deploy check fails a metronome that makes no sound", async ({
  browser,
  browserName,
}) => {
  test.setTimeout(90_000);
  const result = await checkPage(
    browser,
    DAILY_FIVE.find((p) => p.id === "metronome")!,
    {
      targets,
      browserName: browserName as BrowserName,
      // A graph that never reaches the speakers: everything else about the page works. A string script,
      // as overriding connect() in typed code means restating both of its overloads.
      prepare: async (tab) => {
        await tab.addInitScript(`{
          const connect = AudioNode.prototype.connect;
          AudioNode.prototype.connect = function (target, ...rest) {
            if (target instanceof AudioDestinationNode) return target;
            return connect.call(this, target, ...rest);
          };
        }`);
      },
    },
  );
  expect(result.ok).toBe(false);
  expect(result.detail).toContain("no sound after Play");
});

test("the after-deploy check follows a tool that the app starts again in another frame", async ({
  browser,
  browserName,
}) => {
  test.setTimeout(90_000);
  let swapped = false;
  const result = await checkPage(
    browser,
    DAILY_FIVE.find((p) => p.id === "metronome")!,
    {
      targets,
      browserName: browserName as BrowserName,
      // The check finds the page's early frame first; the app then takes it away for its own.
      prepare: async (tab) => {
        await tab.exposeFunction("earlyFrameGone", () => {
          swapped = true;
        });
        await tab.route(`${SANDBOX_ORIGIN}/run-early`, (route) =>
          route.fulfill({ contentType: "text/html", body: "<p>Early</p>" }),
        );
        await tab.addInitScript(`if (window.top === window) {
          const early = document.createElement("iframe");
          early.src = ${JSON.stringify(`${SANDBOX_ORIGIN}/run-early`)};
          early.onload = () => setTimeout(() => {
            early.remove();
            window.earlyFrameGone();
          }, 500);
          // As soon as the page has a body, before the app can draw in it.
          new MutationObserver((_, watching) => {
            if (!document.body) return;
            watching.disconnect();
            document.body.prepend(early);
          }).observe(document, { childList: true, subtree: true });
        }`);
      },
    },
  );
  expect(swapped).toBe(true);
  expect(result, result.detail).toMatchObject({ ok: true });
});
