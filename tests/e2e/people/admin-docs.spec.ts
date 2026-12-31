import { expect, test, type Page } from "@playwright/test";

// Admin → Docs on the dev-only /dev/admin, with made-up docs (the real ones come from the Worker,
// staff only; apps/worker/src/app.test.ts covers that route).

const SHOTS = process.env.DOCS_SHOTS;

async function openDocs(page: Page, doc?: string, address = "/dev/admin") {
  await page.goto(doc ? `/dev/admin?doc=${encodeURIComponent(doc)}` : address);
  await page
    .getByRole("navigation", { name: "Admin sections" })
    .getByRole("link", { name: "Docs" })
    .click();
  await expect(page.getByTestId("admin-docs")).toBeVisible();
}

const contents = (page: Page) =>
  page.getByRole("navigation", { name: "Docs files" });
const title = (page: Page) =>
  page.getByTestId("doc-body").getByRole("heading", { level: 1 });

test("Docs opens the index, draws safe HTML, and follows links between docs, sections and folders", async ({
  page,
}) => {
  await openDocs(page);
  const body = page.getByTestId("doc-body");
  // The index opens first.
  await expect(page.getByTestId("doc-place")).toHaveText("Docs›README.md");
  await expect(title(page)).toHaveText("Docs index");
  await expect(body.locator("table")).toContainText("a new computer");
  // HTML in a doc: the safe part is drawn, nothing runs, and no tag shows as text.
  await expect(body.locator("details summary")).toHaveText(
    "Keyboard shortcuts",
  );
  await body.locator("details summary").click();
  await expect(body.locator("kbd")).toHaveText(["Cmd", "K"]);
  await expect(body.locator("sup")).toHaveText("1");
  await expect(body.locator("#a1")).toHaveCount(1);
  await expect(body).not.toContainText("<script");
  await expect(body).not.toContainText("a note for editors");
  await expect(body).not.toContainText("<kbd>");
  await expect(body.locator(".placeholder")).toHaveText("<lesson title>");
  // A javascript: link keeps its words and loses the link.
  await expect(body).toContainText(/later\. Missing picture.* Bad/);
  await expect(body.getByRole("link", { name: "Bad" })).toHaveCount(0);
  await expect(
    body.locator('[href^="javascript" i], [onerror], [onclick]'),
  ).toHaveCount(0);
  expect(
    await page.evaluate(
      () => (window as unknown as { injected?: boolean }).injected,
    ),
  ).toBeUndefined();
  // A picture in docs/ loads from the docs source, as an in-memory blob: address.
  await expect(body.getByRole("img", { name: "The library" })).toHaveAttribute(
    "src",
    /^blob:/,
  );
  // Links: a repository file opens on GitHub in a new tab; one that's gone is marked and not followed; the
  // web opens in a new tab; a missing doc is marked broken.
  await expect(body.getByRole("link", { name: "the Worker" })).toHaveAttribute(
    "href",
    "https://github.com/bgoonz/MusicLab/blob/main/apps/worker/src/app.ts",
  );
  await expect(body.getByRole("link", { name: "the Worker" })).toHaveAttribute(
    "target",
    "_blank",
  );
  await expect(body.getByText("an old file")).not.toHaveAttribute("href");
  await expect(body.getByRole("link", { name: "Google" })).toHaveAttribute(
    "target",
    "_blank",
  );
  await expect(body.getByText("setup guide")).toHaveAttribute(
    "data-broken",
    "",
  );
  await expect(page.getByTestId("related-broken")).toContainText(
    "docs/setup.md",
  );

  // A link to a folder with no README opens that folder in the contents.
  await body.getByRole("link", { name: "pictures" }).click();
  await expect(
    contents(page).getByRole("button", { name: /Pictures/ }),
  ).toHaveAttribute("aria-expanded", "true");
  await expect(
    contents(page).getByRole("link", { name: /library\.png/ }),
  ).toBeVisible();

  // A link to another doc opens it here, with its address, marked in the contents.
  await body.getByRole("link", { name: "working rules" }).click();
  await expect(page).toHaveURL(/[?&]doc=docs%2Frules\.md/);
  await expect(title(page)).toHaveText("Working rules");
  await expect(
    contents(page).getByRole("link", { name: "Working rules" }),
  ).toHaveAttribute("aria-current", "page");

  // A link to a section of another doc lands on that section, and its folder opens in the contents.
  await body.getByRole("link", { name: "index" }).click();
  await body.getByRole("link", { name: "credits" }).click();
  await expect(body.locator("#refunds")).toBeInViewport();
  await expect(
    contents(page).getByRole("button", { name: /Features/ }),
  ).toHaveAttribute("aria-expanded", "true");

  // Reloading keeps the open doc.
  await page.reload();
  await page
    .getByRole("navigation", { name: "Admin sections" })
    .getByRole("link", { name: "Docs" })
    .click();
  await expect(title(page)).toHaveText("Credits");
});

test("files a doc names in its text open here or on GitHub, and Back returns", async ({
  page,
}) => {
  await openDocs(page, "docs/rules.md");
  const body = page.getByTestId("doc-body");
  await expect(title(page)).toHaveText("Working rules");
  // Backticked and plain paths to files that exist become links; code files open on GitHub.
  await expect(
    body.getByRole("link", { name: "firestore.rules" }),
  ).toHaveAttribute(
    "href",
    "https://github.com/bgoonz/MusicLab/blob/main/firestore.rules",
  );
  await expect(
    body.getByRole("link", { name: "apps/worker/src/app.ts", exact: true }),
  ).toHaveAttribute("target", "_blank");
  // A file that's gone, and a path in a code block, stay text.
  await expect(body.getByText("apps/old/gone.ts")).toBeVisible();
  await expect(body.locator("a", { hasText: "apps/old/gone.ts" })).toHaveCount(
    0,
  );
  await expect(body.locator("pre")).toHaveText("docs/features/app/credits.md");
  await expect(body.locator("pre a")).toHaveCount(0);

  // A doc named in text opens here, at its section, with its own address.
  await body.getByRole("link", { name: "features/app/credits.md#refunds" }).click();
  await expect(page).toHaveURL(/[?&]doc=docs%2Ffeatures%2Fcredits\.md/);
  await expect(title(page)).toHaveText("Credits");
  await expect(body.locator("#refunds")).toBeInViewport();
  // The browser's Back returns to the doc before; Forward goes again.
  await page.goBack();
  await expect(title(page)).toHaveText("Working rules");
  await page.goForward();
  await expect(title(page)).toHaveText("Credits");
  await page.goBack();
  await expect(title(page)).toHaveText("Working rules");

  // Repository Markdown outside docs/ opens here too, and names docs back.
  await body
    .getByRole("link", { name: "../packages/sdk/REFERENCE.md" })
    .click();
  await expect(title(page)).toHaveText("SDK reference");
  await expect(page).toHaveURL(/[?&]doc=packages%2Fsdk%2FREFERENCE\.md/);
  await body.getByRole("link", { name: "docs/rules.md" }).click();
  await expect(title(page)).toHaveText("Working rules");
});

test("the contents nest folders by name, search titles and folders, and show pictures", async ({
  page,
}) => {
  await openDocs(page);
  const nav = contents(page);
  // Folders have readable names and counts; old history stays folded until asked for.
  await expect(nav.getByRole("button", { name: /History/ })).toHaveAttribute(
    "aria-expanded",
    "false",
  );
  await expect(nav.getByRole("link", { name: "An old plan" })).toHaveCount(0);
  await nav.getByRole("button", { name: /History/ }).click();
  await nav.getByRole("link", { name: "An old plan" }).click();
  await expect(title(page)).toHaveText("An old plan");
  // Search: every word, across titles and folder names; each result says where it lives.
  await page.getByTestId("docs-filter").fill("features cred");
  await expect(nav.getByRole("link")).toHaveCount(1);
  await expect(nav.getByRole("link")).toContainText("Docs › Features");
  await page.getByTestId("docs-filter").fill("zzz");
  await expect(nav).toContainText("No doc's title or folder matches.");
  await page.getByTestId("docs-filter").fill("library");
  await nav.getByRole("link", { name: /library\.png/ }).click();
  await expect(page.getByTestId("doc-view").locator("img")).toHaveAttribute(
    "src",
    /^blob:/,
  );
});

test("each doc has Previous and Next in contents order, related docs, an outline when long, and a copyable link", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await openDocs(page, "docs/rules.md");
  await expect(title(page)).toHaveText("Working rules");
  // Contents order: Docs index, Working rules, Features › Credits, History › An old plan.
  const top = page.getByTestId("doc-pager-top");
  await expect(
    top.getByRole("link", { name: /Previous.*Docs index/ }),
  ).toBeVisible();
  await expect(top.getByRole("link", { name: /Next.*Credits/ })).toBeVisible();
  // Related: the index links here, this links to the index, and the index is in the same folder.
  const related = page.getByTestId("doc-related");
  await expect(related.getByTestId("related-links-here")).toContainText(
    "Docs index",
  );
  await expect(related.getByTestId("related-linked")).toContainText(
    "Docs index",
  );
  await expect(related.getByTestId("related-folder")).toContainText(
    "Docs index",
  );
  // A long doc lists its sections.
  const sections = page.getByTestId("doc-sections");
  await expect(sections).toContainText("4 sections");
  await sections.locator("summary").click();
  await sections.getByRole("link", { name: "Deploying" }).click();
  await expect(
    page.getByTestId("doc-body").locator("#deploying"),
  ).toBeInViewport();
  // Next at the end goes on to the next folder's first doc.
  await page
    .getByTestId("doc-pager-bottom")
    .getByRole("link", { name: /Next/ })
    .click();
  await expect(title(page)).toHaveText("Credits");
  await page
    .getByTestId("doc-pager-bottom")
    .getByRole("link", { name: /Next/ })
    .click();
  await expect(title(page)).toHaveText("An old plan");
  // The repository's own Markdown comes last.
  await page
    .getByTestId("doc-pager-bottom")
    .getByRole("link", { name: /Next/ })
    .click();
  await expect(title(page)).toHaveText("SDK reference");
  await expect(page.getByTestId("doc-place")).toHaveText(
    "Docs›Repository›packages/sdk/REFERENCE.md",
  );
  await expect(
    page.getByTestId("doc-pager-bottom").getByRole("link", { name: /Next/ }),
  ).toHaveCount(0);
  // The index is short: no section list, and the first doc has no Previous.
  await contents(page).getByRole("link", { name: "Docs index" }).click();
  await expect(title(page)).toHaveText("Docs index");
  await expect(page.getByTestId("doc-sections")).toHaveCount(0);
  await expect(
    page.getByTestId("doc-pager-top").getByRole("link", { name: /Previous/ }),
  ).toHaveCount(0);
  await page.getByTestId("doc-copy-link").click();
  await expect(page.getByTestId("doc-copy-link")).toHaveText("Link copied");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(
    /\?doc=docs%2FREADME\.md$/,
  );
});

test("on a phone the contents and the doc are separate screens", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openDocs(page);
  // The contents come first, with no doc under them.
  await expect(contents(page)).toBeVisible();
  await expect(page.getByTestId("doc-view")).toHaveCount(0);
  await contents(page)
    .getByRole("button", { name: /Features/ })
    .click();
  await contents(page).getByRole("link", { name: "Credits" }).click();
  // The doc replaces the contents.
  await expect(title(page)).toHaveText("Credits");
  await expect(contents(page)).toHaveCount(0);
  await expect(page.getByTestId("doc-view")).toBeInViewport();
  // Back to the contents, with the doc just read marked.
  await page.getByTestId("docs-back").click();
  await expect(page.getByTestId("doc-view")).toHaveCount(0);
  await expect(
    contents(page).getByRole("link", { name: "Credits" }),
  ).toHaveAttribute("aria-current", "page");
  // The browser's Back works too.
  await contents(page).getByRole("link", { name: "Credits" }).click();
  await expect(title(page)).toHaveText("Credits");
  await page.goBack();
  await expect(page.getByTestId("doc-view")).toHaveCount(0);
});

test("the admin page, Docs included, is only for admins: no docs are asked for", async ({
  page,
}) => {
  const asked: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("/free/admin")) asked.push(request.url());
  });
  await page.goto("/admin/docs");
  await expect(
    page.getByRole("heading", { name: "Admins only" }),
  ).toBeVisible();
  await expect(page.getByTestId("admin-docs")).toHaveCount(0);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    "content",
    /noindex/,
  );
  expect(asked).toEqual([]);
});

for (const [name, size] of [
  ["phone", { width: 375, height: 812 }],
  ["desktop", { width: 1280, height: 900 }],
] as const) {
  test(`Docs fits a ${name} screen with seven admin groups`, async ({
    page,
  }) => {
    await page.setViewportSize(size);
    await openDocs(page, "docs/README.md");
    await expect(title(page)).toHaveText("Docs index");
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
    // Every group's link is on screen (no group hidden off the edge on a phone).
    for (const link of await page
      .getByRole("navigation", { name: "Admin sections" })
      .getByRole("link")
      .all())
      await expect(link).toBeInViewport();
    if (SHOTS)
      await page.screenshot({ path: `${SHOTS}/admin-docs-${name}.png` });
  });
}

test("the contents say how old the docs are, wide and on a phone, and nothing when the Worker sends no date", async ({
  page,
}) => {
  await openDocs(page);
  const asOf = page.getByTestId("docs-as-of");
  await expect(asOf).toHaveText(/^Docs as of Dec 2[12], 2026, /);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/docs-date-wide.png` });
  await page.setViewportSize({ width: 375, height: 812 });
  await expect(asOf).toBeVisible();
  if (SHOTS) {
    await asOf.scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${SHOTS}/docs-date-phone.png` });
  }

  await openDocs(page, undefined, "/dev/admin?docs=undated");
  await expect(
    contents(page).getByRole("link", { name: "Working rules" }),
  ).toBeVisible();
  await expect(asOf).toHaveCount(0);
});
