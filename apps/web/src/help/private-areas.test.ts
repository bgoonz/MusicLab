import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PRIVATE } from "./snapshot";

/**
 * Page help sends an outline of the page to the AI, and skips anything marked data-help-private
 * (the reader itself is tested in the browser: tests/e2e/ai/help-snapshot.spec.ts). These checks fail if a
 * marker is lost from an area whose contents must never be sent.
 */
const source = (path: string) =>
  readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

/** Without whitespace, so reformatting (line breaks, indents) doesn't break the checks. */
const squash = (text: string) => text.replace(/\s+/g, "");

/** [file, the code that must carry data-help-private (whitespace ignored), what it holds] */
const AREAS: [string, string, string][] = [
  [
    "app/ai/KeySettings.tsx",
    "<code data-help-private>{maskKey(savedKey)}</code>",
    "the saved OpenRouter key",
  ],
  [
    "app/ai/KeySettings.tsx",
    "id={inputId}\n              data-help-private",
    "the API key field",
  ],
  [
    "app/settings/SettingsPage.tsx",
    '<div className={c("profile")} data-help-private>',
    "account name, email and photo",
  ],
  [
    "app/account/Account.tsx",
    "<strong data-help-private>{user.name}</strong>",
    "the account menu's name",
  ],
  [
    "app/account/Account.tsx",
    "data-help-private>{user.email}</span>",
    "the account menu's email",
  ],
  [
    "app/credits/Credits.tsx",
    "<div data-help-private>\n            <DataGrid rows={state.history}",
    "purchase and credit history",
  ],
  [
    "app/credits/Credits.tsx",
    'data-testid="refund-done" data-help-private',
    "refund amounts",
  ],
  [
    "app/credits/Credits.tsx",
    "<div data-help-private>\n              <strong>{T.refunds.unused",
    "the refundable amount",
  ],
  [
    "lessons/Notes.tsx",
    'data-testid="lesson-notes" data-help-private',
    "lesson notes",
  ],
  [
    "lessons/LessonPage.tsx",
    "<pre data-help-private>{lesson.transcript}</pre>",
    "the lesson transcript",
  ],
  [
    "lessons/LessonPage.tsx",
    'data-testid="lesson-heading" data-help-private',
    "the lesson title",
  ],
  [
    "lessons/LessonPage.tsx",
    'data-testid="lesson-summary" data-help-private',
    "the lesson summary",
  ],
  [
    "lessons/LessonPage.tsx",
    '<p className={c("muted")} data-help-private>{item.details}</p>',
    "plan item details",
  ],
  [
    "lessons/LessonsPage.tsx",
    '<span className={c("card-description")} data-help-private>',
    "lesson previews",
  ],
  [
    "live/LiveRoomPage.tsx",
    'data-testid="transcript-lines" data-help-private',
    "the live transcript",
  ],
  [
    "live/LiveRoomPage.tsx",
    "<h1 data-help-private>{lessonTitle}</h1>",
    "the live lesson's title",
  ],
  [
    "live/LiveRoomPage.tsx",
    'aria-label="Lesson link" data-help-private',
    "the invite link",
  ],
  [
    "live/LiveRoomPage.tsx",
    "<span data-help-private>{othersNotice}</span>",
    "who is recording",
  ],
  [
    "live/call/StatusLine.tsx",
    'className={c("status")}\n      data-help-private={named || undefined}',
    "the other person's name in the call status",
  ],
  [
    "live/LivePage.tsx",
    "with <span data-help-private>{other}</span>",
    "who past lessons were with",
  ],
  [
    "lessons/LessonPage.tsx",
    '<div className={c("row wrap")} data-help-private>{lesson.topics.map(',
    "a lesson's topics",
  ],
  [
    "lessons/LessonPage.tsx",
    "<strong data-help-private>{item.title}</strong>",
    "what a practice plan has",
  ],
  [
    "lessons/LessonPage.tsx",
    'aria-label={`Practiced: ${item.title}`} data-help-name="Practiced"',
    "a plan item's name on its checkbox",
  ],
  [
    "videos/PlaylistLibrary.tsx",
    'title: entry.title })} data-help-name="Move up"',
    "a video's title on its buttons",
  ],
  [
    "files/FileList.tsx",
    '<strong className={c("file-name")} data-help-private>{file.name}',
    "a file's name",
  ],
  [
    "files/FileList.tsx",
    '<h2 id="move-title" data-help-private>',
    "the name of the file being moved",
  ],
  [
    "files/FileList.tsx",
    'title: t("Delete {name}?", { name: file.name }), privateTitle: true',
    "the name of the file being deleted",
  ],
  [
    "files/saving/SavedToast.tsx",
    '<div className={c("text")} data-help-private>',
    "the name of the file just saved",
  ],
  [
    "files/opening/pick-dialog.tsx",
    '<strong className={c("pick-name")} data-help-private>{file.name}',
    "a file's name in the chooser",
  ],
  [
    "app/interaction/dialogs/ConfirmDialog.tsx",
    "data-help-private={request.privateTitle || undefined}",
    "a question that names a lesson or a file",
  ],
  [
    "admin/AdminPage.tsx",
    '<main className={c("page admin-page")} data-help-private>',
    "admin data",
  ],
];

describe("private areas for page help", () => {
  it("uses one attribute for private areas", () => {
    expect(PRIVATE).toBe("[data-help-private]");
  });

  it.each(AREAS)("%s marks %j private (%s)", (file, marked) => {
    expect(squash(source(file))).toContain(squash(marked));
  });
});
