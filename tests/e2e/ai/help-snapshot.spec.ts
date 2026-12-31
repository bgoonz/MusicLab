import { expect, test, type Page } from "@playwright/test";

/**
 * Unit tests for page help's page reader (apps/web/src/help/snapshot.ts). It needs real layout to tell what's
 * visible, which the Node unit tests don't have, so these run in the browser: they import the module from the
 * dev server and read fixture pages.
 */

async function outline(page: Page, html: string): Promise<string> {
  return page.evaluate(async (fixture) => {
    const path = "/src/help/snapshot.ts";
    const { readPage } = await import(/* @vite-ignore */ path);
    document.body.innerHTML = fixture;
    return readPage(
      document,
      { path: "/fixture", title: "Fixture", signedIn: true, aiOff: false },
      [],
    ).text as string;
  }, html);
}

test.beforeEach(async ({ page }) => {
  await page.goto("/about");
});

test("private areas are left out, with everything in them", async ({
  page,
}) => {
  const text = await outline(
    page,
    `
    <main>
      <h1>Lesson</h1>
      <button>Edit</button>
      <section data-help-private>
        <h2>Ms Rivera's notes</h2>
        <p>Practice the Bach partita slowly.</p>
        <button>Secret button</button>
        <input type="checkbox" aria-label="Private switch">
      </section>
      <pre data-help-private>teacher: so your left hand…</pre>
      <p>After the private part.</p>
    </main>`,
  );
  expect(text).toContain("# Lesson");
  expect(text).toContain('button "Edit"');
  expect(text).toContain("After the private part.");
  for (const secret of [
    "Rivera",
    "Bach partita",
    "Secret button",
    "Private switch",
    "left hand",
  ])
    expect(text).not.toContain(secret);
});

test("a control keeps its place but not the private words in its name", async ({
  page,
}) => {
  const text = await outline(
    page,
    `
    <main>
      <button>Click to hear <span data-help-private>Jordan Lee</span></button>
      <a href="/live/abc"><span data-help-private>Lesson with Jordan</span></a>
      <h2 id="lesson-title" data-help-private>Jordan's Tuesday lesson</h2>
      <button aria-labelledby="lesson-title">ignored</button>
      <label data-help-private for="who">Jordan's email</label><input id="who" type="text" placeholder="Name">
    </main>`,
  );
  expect(text).toContain('button "Click to hear"');
  expect(text).toContain('link "" → /live/abc');
  expect(text).toContain('text field "Name": empty');
  expect(text).not.toContain("Jordan");
});

test("messages, headings and aria-labels keep private words out too", async ({
  page,
}) => {
  const text = await outline(
    page,
    `
    <main>
      <p role="status"><span data-help-private>Jordan Lee</span> is recording this lesson.</p>
      <p role="alert">Couldn't open <b data-help-private>Jordan's song.mid</b></p>
      <div class="banner">From <span data-help-private>Jordan</span>: hello</div>
      <h2>Move <span data-help-private>Jordan's take</span></h2>
      <h3><span data-help-private>Jordan only</span></h3>
      <button aria-label="Jordan's video"><span data-help-private>Jordan's video</span></button>
      <button aria-label="Move Jordan's video up" data-help-name="Move up">↑</button>
      <input type="checkbox" aria-label="Practiced: Jordan's scale" data-help-name="Practiced">
      <button aria-label="Close">x</button>
    </main>`,
  );
  expect(text).not.toContain("Jordan");
  expect(text).toContain("! is recording this lesson.");
  expect(text).toContain("! Couldn't open");
  expect(text).toContain("! From : hello");
  expect(text).toContain("## Move");
  expect(text).toContain('button "Move up"');
  expect(text).toContain('checkbox "Practiced": off');
  expect(text).toContain('button "Close"');
});

test("a dialog or menu inside a private area isn't read first, or at all", async ({
  page,
}) => {
  const text = await outline(
    page,
    `
    <main>
      <div data-help-private><div role="dialog" aria-label="Refund details"><p>Refunded $5.33</p></div></div>
      <div role="menu" aria-label="Account"><strong data-help-private>Sam Smith</strong><button role="menuitem">Settings</button></div>
      <p>Visible text</p>
    </main>`,
  );
  expect(text).not.toContain("Refund");
  expect(text).not.toContain("5.33");
  expect(text).not.toContain("Sam Smith");
  expect(text).toContain("Open menu: Account");
  expect(text).toContain('menu item "Settings"');
  expect(text).toContain("Visible text");
});

test("typed text, passwords, hidden elements and the help panel stay out; keys and emails are masked", async ({
  page,
}) => {
  const text = await outline(
    page,
    `
    <main>
      <label>Notes <textarea>my private thoughts</textarea></label>
      <label>Sound <select><option>Wood block</option><option selected>Beep</option></select></label>
      <label>Key <input type="password" value="sk-or-v1-abcdef123456"></label>
      <label>Tempo <input type="number" value="90"></label>
      <label>Day <input type="date" value="2031-04-05"></label>
      <p hidden>Hidden words</p>
      <p style="display:none">Undisplayed words</p>
      <p>Write to sam@example.com with sk-or-v1-zzzzzz999999</p>
      <aside data-help-panel><p>Ask about this page</p></aside>
    </main>`,
  );
  // A label wrapping its field names it without the field's text (React keeps a textarea's value as its text).
  expect(text).toContain('text box "Notes": 19 characters typed');
  expect(text).toContain('password field "Key" (not read)');
  expect(text).toContain('number "Tempo": 90');
  expect(text).toContain('date "Day": filled in');
  expect(text).toContain('menu "Sound": Beep (options: Wood block, Beep)');
  expect(text).toContain("Write to [email] with [key]");
  for (const secret of [
    "private thoughts",
    "2031",
    "abcdef",
    "Hidden words",
    "Undisplayed",
    "sam@example.com",
    "Ask about this page",
  ]) {
    expect(text).not.toContain(secret);
  }
});
