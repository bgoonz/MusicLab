import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, test, type Page, type Route } from "@playwright/test";
import { toolFrame } from "../../helpers";

/**
 * Song Studio's work goes on after its page is left (Bryan, 31 December 2026): the notes service's part of it, with the
 * notice, My files, a reload, and the song opened again. The separation's part is in song-studio.spec.ts.
 */
const NO_WORKER =
  "This app has no Worker address, so it writes no instruments apart: run with E2E_FREE_API=https://free.test.";
const SONG = "01-strum-pop-c.mp3";
const GUIDE = "/guides/song-chords-tempo-key-score-guide";
const mp3 = () => ({
  name: SONG,
  mimeType: "audio/mpeg",
  buffer: readFileSync(
    fileURLToPath(new URL(`../../../fixtures/chords/${SONG}`, import.meta.url)),
  ),
});

/** The Worker's ticket and the notes service, which answers only once `ready`. */
async function standInNotes(page: Page) {
  test.skip(process.env.E2E_FREE_API === "", NO_WORKER);
  const cors = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST",
    "Access-Control-Allow-Headers":
      "authorization, content-type, x-firebase-appcheck",
  };
  const answer = (route: Route, json: unknown, status = 200) =>
    route.request().method() === "OPTIONS"
      ? route.fulfill({ status: 204, headers: cors })
      : route.fulfill({ status, json, headers: cors });
  const seen = {
    tickets: 0,
    songs: 0,
    /** Where each song was sent. */
    urls: [] as string[],
    ready: false,
    /** The notes' usual answer never arrives: its connection drops. */
    drops: false,
    dropped: 0,
    passes: [] as unknown[],
    again: [] as (string | undefined)[],
  };
  await page.route("**/free/offer*", (route) =>
    answer(route, {
      limit: 2,
      tiers: [],
      assists: { model: "x", effort: "medium", builds: 0 },
      packs: [],
      notes: { perDay: 15, piano: true },
    }),
  );
  await page.route("**/free/notes/ticket", (route) => {
    if (route.request().method() === "POST") seen.tickets++;
    return answer(route, {
      url: "https://notes.test/transcribe",
      token: "t.k",
      expires: 0,
      song: "song-1",
    });
  });
  await page.route("**/free/notes/again", (route) => {
    if (route.request().method() === "POST")
      seen.passes.push(route.request().postDataJSON().song);
    return answer(route, {
      url: "https://notes.test/transcribe",
      token: "p.1",
      expires: 0,
    });
  });
  const at = (i: number) => 0.5 + i * 0.5;
  const each = Array.from({ length: 16 }, (_, i) => i);
  await page.route("https://notes.test/**", (route) => {
    if (route.request().method() === "POST") {
      seen.songs++;
      seen.urls.push(route.request().url());
      return answer(route, { job: "job-0123456789abcdefghij" }, 202);
    }
    if (!seen.ready) return answer(route, { pending: true }, 202);
    if (route.request().method() === "GET") {
      if (route.request().url().endsWith("/transcribe/again"))
        seen.again.push(route.request().headers()["authorization"]);
      else if (seen.drops) {
        seen.dropped++;
        return route.abort("connectionreset");
      }
    }
    return answer(route, {
      notes: [
        ...each.map((i) => ({
          midi: 36 + (i % 3) * 7,
          time: at(i),
          duration: 0.45,
          instrument: "electric_bass",
        })),
        ...each.flatMap((i) =>
          [60, 64, 67].map((midi) => ({
            midi,
            time: at(i),
            duration: 0.45,
            instrument: "acoustic_piano",
          })),
        ),
      ],
      drums: each.map((i) => ({
        drum: i % 2 ? "snare" : "kick",
        time: at(i),
        strength: 1,
      })),
      beats: each.map(at),
      downbeats: [0, 4, 8, 12].map(at),
      meter: 4,
    });
  });
  return seen;
}

/** Opens the song, names its band and leaves for another page while the service writes it. */
async function sendAndLeave(
  page: Page,
  seen: { songs: number },
  from = "/templates/song-studio",
) {
  page.on("filechooser", () => {});
  const offered = page
    .waitForRequest("**/free/offer*", { timeout: 30_000 })
    .catch(() => null);
  await page.goto(from);
  test.skip(!(await offered), NO_WORKER);
  const frame = toolFrame(page);
  await frame.getByRole("button", { name: "Open a song" }).press("Enter");
  await page.getByTestId("media-panel-file").setInputFiles(mp3());
  const ask = frame.getByRole("dialog", {
    name: "What's playing in this song?",
  });
  for (const name of ["Piano", "Bass guitar", "Drums"])
    await ask
      .getByRole("checkbox", { name, exact: true })
      .evaluate((box: HTMLInputElement) => {
        if (!box.checked) box.click();
      });
  await ask.getByRole("button", { name: "Write it down" }).press("Enter");
  await expect.poll(() => seen.songs, { timeout: 120_000 }).toBe(1);
  await page.getByRole("link", { name: "Community" }).first().click();
  await expect(page).toHaveURL(/community/);
}

const writtenAgain = async (page: Page) => {
  const frame = toolFrame(page);
  await expect(frame.locator("#status")).toContainText(
    "Written down by MuScriptor",
    { timeout: 60_000 },
  );
  await expect(frame.locator("#staves")).toContainText(
    "Piano, Bass Guitar, Drums",
  );
  await expect(frame.getByRole("dialog")).toHaveCount(0);
};

test("the notes come after the page is left: told there, saved to My files with one press, and shown on the next visit", async ({
  page,
}) => {
  test.setTimeout(240_000);
  const seen = await standInNotes(page);
  await page.addInitScript(() => {
    (
      window as unknown as { showDirectoryPicker: () => Promise<unknown> }
    ).showDirectoryPicker = async () =>
      (await navigator.storage.getDirectory()).getDirectoryHandle("Documents", {
        create: true,
      });
  });
  await page.goto("/files");
  await page.getByTestId("choose-folder").click();
  await expect(page.getByTestId("choose-folder")).toHaveCount(0);

  await sendAndLeave(page, seen);
  const notice = page.getByTestId("song-notice");
  await page.waitForTimeout(1000);
  await expect(notice).toHaveCount(0);
  seen.ready = true;
  await expect(notice).toContainText("Your song is ready", { timeout: 60_000 });
  await notice.getByRole("button", { name: "Save to My files" }).click();
  await expect(page.getByTestId("saved-toast")).toContainText("Sheet music");
  await expect(notice).toHaveCount(0);
  await page.goto("/files");
  await expect(page.getByText("Sheet music").first()).toBeVisible();

  await page.goto("/templates/song-studio");
  await writtenAgain(page);
  expect(seen).toMatchObject({ tickets: 1, songs: 1 });
});

test("reloaded meanwhile, the same job is asked after, and the notice opens the song", async ({
  page,
}) => {
  test.setTimeout(240_000);
  const seen = await standInNotes(page);
  await sendAndLeave(page, seen);
  await page.reload();
  seen.ready = true;
  const notice = page.getByTestId("song-notice");
  await expect(notice).toContainText("Your song is ready", { timeout: 60_000 });
  await notice.getByRole("link", { name: "Open in Song Studio" }).click();
  await writtenAgain(page);
  await expect(notice).toHaveCount(0);
  expect(seen).toMatchObject({ tickets: 1, songs: 1 });
});

// The guide runs Song Studio itself, and says that its page can be left too.
test("left from Song Studio's guide, the song is finished as well", async ({
  page,
}) => {
  test.setTimeout(240_000);
  const seen = await standInNotes(page);
  await sendAndLeave(page, seen, GUIDE);
  seen.ready = true;
  const notice = page.getByTestId("song-notice");
  await expect(notice).toContainText("Your song is ready", { timeout: 60_000 });
  await notice.getByRole("link", { name: "Open in Song Studio" }).click();
  await writtenAgain(page);
  expect(seen).toMatchObject({ tickets: 1, songs: 1 });
});

// A piano alone (Bryan, 31 December 2026): what is asked after the page is left is what the page itself asked for.
test("a piano sent from its page is written after the page is left, and is there on the next visit, sent once", async ({
  page,
}) => {
  test.setTimeout(240_000);
  const seen = await standInNotes(page);
  const offered = page
    .waitForRequest("**/free/offer*", { timeout: 30_000 })
    .catch(() => null);
  await page.goto("/templates/song-studio");
  test.skip(!(await offered), NO_WORKER);
  const frame = toolFrame(page);
  await frame.getByRole("button", { name: "Open a song" }).press("Enter");
  await page.getByTestId("media-panel-file").setInputFiles(mp3());
  await frame
    .getByRole("button", { name: "Not sure: the usual way" })
    .press("Enter");
  await expect(frame.locator("#status")).toContainText("Written down", {
    timeout: 120_000,
  });
  await frame.locator("#layout").selectOption("piano");
  await frame
    .getByRole("button", { name: "Write it more accurately" })
    .press("Enter");
  await expect.poll(() => seen.songs, { timeout: 60_000 }).toBe(1);
  await page.getByRole("link", { name: "Community" }).first().click();
  await expect(page).toHaveURL(/community/);
  seen.ready = true;
  const notice = page.getByTestId("song-notice");
  await expect(notice).toContainText("Your song is ready", { timeout: 60_000 });
  await notice.getByRole("link", { name: "Open in Song Studio" }).click();
  await expect(frame.locator("#piano-offer")).toContainText(
    "Notes by Dettato (kobimusic).",
    { timeout: 60_000 },
  );
  await expect(frame.locator("#layout")).toHaveValue("piano");
  await expect(frame.getByRole("dialog")).toHaveCount(0);
  expect(seen).toMatchObject({ tickets: 1, songs: 1 });
  expect(seen.urls).toEqual([
    "https://notes.test/transcribe?instruments=acoustic_piano&piano=1",
  ]);
});

test("the connection drops as the notes come in: they are fetched again, and the song isn't sent or counted twice", async ({
  page,
}) => {
  test.setTimeout(240_000);
  const seen = await standInNotes(page);
  seen.drops = true;
  await sendAndLeave(page, seen);
  seen.ready = true;
  const notice = page.getByTestId("song-notice");
  await expect(notice).toContainText("Your song is ready", { timeout: 60_000 });
  await notice.getByRole("link", { name: "Open in Song Studio" }).click();
  await writtenAgain(page);
  expect(seen).toMatchObject({
    tickets: 1,
    songs: 1,
    dropped: 1,
    passes: ["song-1"],
    again: ["Bearer p.1"],
  });
});
