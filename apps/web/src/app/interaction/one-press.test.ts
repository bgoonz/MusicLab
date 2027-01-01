import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * One press does it (rule 9 of docs/interaction-standard.md, U8 of docs/plans/intuitive-app.md): a press
 * does what its label says at once, with no second button that confirms the same thing. A question first
 * is kept only where rule 5 allows one: what can't be brought back, money, someone else's access or
 * lesson, publishing, Reset. This test lists every question the app still asks, with the reason it is
 * allowed; a new one fails here until it is either made one press or added with its reason.
 */

type Why =
  | "can't be brought back"
  | "money"
  | "someone else"
  | "publishing"
  | "reset"
  | "unsaved work"
  | "not a press"
  | "an error, not a question"
  | "the app's own button for a tool it didn't write";

/** File (under apps/web/src) and the start of the question's title as written in the code. */
const KEPT: { file: string; title: string; why: Why }[] = [
  { file: "admin/money/AdminMoney.tsx", title: "`Mark ${amount}", why: "money" },
  { file: "admin/people/Admins.tsx", title: "`Remove ${email}", why: "someone else" },
  { file: "admin/people/FeedbackRewards.tsx", title: "`Award ${amount}", why: "money" },
  { file: "admin/people/Moderation.tsx", title: '`Unpublish "', why: "someone else" },
  { file: "admin/people/Moderation.tsx", title: 'status === "banned"', why: "someone else" },
  { file: "admin/people/Moderation.tsx", title: "`Lift the ", why: "someone else" },
  { file: "app/credits/Credits.tsx", title: "unused === null", why: "money" },
  // Settings: deleting data in bulk, deleting the account, clearing this device.
  { file: "app/settings/SettingsPage.tsx", title: "`${action}?`", why: "can't be brought back" },
  { file: "app/settings/SettingsPage.tsx", title: "text.title", why: "can't be brought back" },
  { file: "app/settings/SettingsPage.tsx", title: "T.data.clearConfirm.title", why: "can't be brought back" },
  { file: "app/settings/ToolMemory.tsx", title: 't("Delete what {name} keeps?"', why: "can't be brought back" },
  { file: "app/frame/leave-warning.tsx", title: 't("Leave without saving?")', why: "unsaved work" },
  { file: "community/CommunityPage.tsx", title: `t('Take "{title}" out`, why: "publishing" },
  { file: "community/PublishPanel.tsx", title: 't("Take this tool out', why: "publishing" },
  { file: "excerpts/ExcerptPicker.tsx", title: '`Delete "${record.title}"?`', why: "can't be brought back" },
  { file: "files/FileList.tsx", title: 't("Delete {name}?"', why: "can't be brought back" },
  // Every original at once, and gone for good after 30 days in the service's trash.
  { file: "files/connect/MoveFiles.tsx", title: "tn(", why: "can't be brought back" },
  // Replaces the musician's own edits to the notes.
  { file: "lessons/LessonPage.tsx", title: "lesson.cleaned", why: "can't be brought back" },
  { file: "lessons/LessonPage.tsx", title: 't("Replace what was written meanwhile?")', why: "can't be brought back" },
  { file: "lessons/LessonPage.tsx", title: '`Delete "${lesson.title}"?`', why: "can't be brought back" },
  { file: "library/your-tools/RecentlyDeleted.tsx", title: "t('Delete \"{title}\" for good?'", why: "can't be brought back" },
  // Takes the template away from everyone.
  { file: "library/templates/TemplateAdminControls.tsx", title: '`Delete "${title}"?`', why: "someone else" },
  { file: "library/your-tools/YouTubeLibraryPage.tsx", title: 't("Remove saved video?")', why: "can't be brought back" },
  { file: "live/LivePage.tsx", title: '"End the lesson?"', why: "someone else" },
  { file: "live/LiveRoomPage.tsx", title: '"End the lesson?"', why: "someone else" },
  { file: "practice/PlayRoutinePage.tsx", title: 't("Discard this session?")', why: "can't be brought back" },
  { file: "practice/RoutinePage.tsx", title: "`Delete the routine", why: "can't be brought back" },
  // The link stops working for students, and their recaps are deleted.
  { file: "practice/SharePanel.tsx", title: '"Stop sharing this routine?"', why: "someone else" },
  { file: "profiles/PostPages.tsx", title: '"Delete this post?"', why: "can't be brought back" },
  // Only for someone else's comment, or one with replies, which go too.
  { file: "profiles/PostPages.tsx", title: 't("Delete this comment?")', why: "can't be brought back" },
  // lab.export from a tool the app didn't write, or without a press (save-file.ts: one press otherwise).
  { file: "sandbox/ToolFrame.tsx", title: "exportPrompt", why: "the app's own button for a tool it didn't write" },
  // lab.media.saveStem from a tool the app didn't write (its own templates save at once on the press).
  { file: "sandbox/ToolFrame.tsx", title: "stemSavePrompt", why: "the app's own button for a tool it didn't write" },
  { file: "sandbox/ToolFrame.tsx", title: 't("Reset {title}?"', why: "reset" },
  { file: "sandbox/ToolFrame.tsx", title: 't("Delete “{name}”?"', why: "can't be brought back" },
  { file: "sandbox/recording/takes.ts", title: "`Delete “${take.name}”?`", why: "can't be brought back" },
  // lab.takes save from a tool the app didn't write, or without a press.
  { file: "sandbox/recording/takes.ts", title: "`Save ${name}?`", why: "the app's own button for a tool it didn't write" },
  { file: "tool/useDeleteTool.tsx", title: "t('Delete \"{title}\"?'", why: "publishing" },
  { file: "tool/useDeleteTool.tsx", title: 't("Couldn\'t delete it")', why: "an error, not a question" },
  { file: "videos/PlaylistLibrary.tsx", title: 't("Delete this playlist?")', why: "can't be brought back" },
];

const ROOT = "apps/web/src";

function sources(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) sources(path, out);
    else if (/\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name))
      out.push(path);
  }
  return out;
}

/** Every question the app's code asks: useConfirm's confirm/ask, and takes.ts's own #ask. */
function questions() {
  const found: { file: string; title: string }[] = [];
  const pattern =
    /(?:\bconfirm|\bask|#ask)\(\{\s*(?:\.\.\.(\w+)\(|title:\s*([^\n]+))/g;
  for (const path of sources(ROOT)) {
    const text = readFileSync(path, "utf8");
    for (const match of text.matchAll(pattern))
      found.push({
        file: path.slice(ROOT.length + 1),
        title: (match[1] ?? match[2]!).trim(),
      });
  }
  return found;
}

describe("one press does it (rule 9)", () => {
  it("asks a question first only where rule 5 allows one", () => {
    const kept = KEPT.map((k) => ({ ...k }));
    const unexplained: string[] = [];
    for (const q of questions()) {
      const i = kept.findIndex(
        (k) => k.file === q.file && q.title.startsWith(k.title),
      );
      if (i === -1) unexplained.push(`${q.file}: ${q.title}`);
      else kept.splice(i, 1);
    }
    // A new question: make the first press do it (rule 9), or add it to KEPT with its reason.
    expect(unexplained).toEqual([]);
    // A question that went: take it out of KEPT too.
    expect(kept.map((k) => `${k.file}: ${k.title}`)).toEqual([]);
  });

  it("uses no browser confirm, except the sign-in link from the app, which comes without a press", () => {
    const uses = sources(ROOT).flatMap((path) =>
      [...readFileSync(path, "utf8").matchAll(/window\.confirm\(/g)].map(
        () => path.slice(ROOT.length + 1),
      ),
    );
    expect(uses).toEqual(["main.tsx"]);
  });

  it("has no second tap to confirm in the templates or the SDK", () => {
    const twoStep =
      /(tap|press|click) (it )?again to (delete|remove|confirm|clear)|really-delete|data-act="confirm"/i;
    const files = [
      ...readdirSync("templates")
        .filter((name) => name.endsWith(".html"))
        .map((name) => join("templates", name)),
      ...sources("packages/sdk/src"),
    ];
    const found = files.filter((path) =>
      twoStep.test(readFileSync(path, "utf8")),
    );
    expect(found).toEqual([]);
  });
});
