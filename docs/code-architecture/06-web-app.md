# 6. The web app (`apps/web`)

## Boot sequence

```
index.html → src/main.tsx
  platform = createPlatform()
  wait for (at most 4 s):
    platform.auth.ready, then, if someone is signed in, platform.account.load()   (Firestore + repositories)
    preloadPage(path)
  createRoot(#root).render(<StrictMode><App platform={platform} /></StrictMode>)
```

Until that render, the pre-rendered page stays on screen. A guest never waits for Firestore: its SDK
isn't in the entry chunk at all (see [deferred Firestore](#deferred-firestore)). If a page's code is gone after a deploy,
the tab reloads the same address (keeping `history.state`), once per build; if that doesn't help, the page
says "Practice Lab was just updated" with Reload instead of "Something went wrong" (`app/chunk-recovery.ts`:
`lazyRoute`, `lazyChunk` for any other `lazy()`, `PageErrorBoundary`, `ChunkBoundary` outside pages). Use
`lazyChunk(() => import("./X"), (m) => m.X)` rather than bare `lazy()`. Once `UpdateBanner` sees a newer
deploy, the next page change is a full page load. `deploy.mjs app` also keeps the live deploy's hashed
files for one more deploy (`scripts/carry-live-assets.mjs`).

`createPlatform()` (in `app/services.tsx`) runs **once**, before React, and decides the long-lived
pieces from the environment:

```ts
const config = firebaseConfig();                       // reads VITE_FIREBASE_*
if (!config) return { auth: LocalAuthService, loadDb: null, account: null, community: DeviceCommunity,
                      analytics: NoAnalytics, secrets: BrowserSecretStore };

const firebase = connectFirebase(config);              // app + Auth only; no Firestore yet
const live = import.meta.env.PROD && hostname is not localhost;
if (live) afterStartup(startGoogleAnalytics);
return { auth: FirebaseAuthService,
         loadDb: firebase.loadDb,                      // imports and initializes Firestore once, on first call
         account: { current, load },                   // load(): loadDb() + import("services/firestore")
                                                       //   → createAccountStorage(db), cached
         community: localStorage["practice-lab:community"] === "device"
                      ? DeviceCommunity : FirestoreCommunity(loadDb),
         analytics: live ? FirestoreAnalytics(loadDb) : NoAnalytics };
```

Consequences worth remembering:

- **No Firebase config ⇒ the whole app runs locally.** This is also how the e2e tests run.
- **Analytics only count on the deployed site.** Local development and tests never write counters.
- **`localStorage["practice-lab:community"] = "device"`** forces a device-local community catalog;
  the e2e tests use exactly this.

## Deferred Firestore

Since `a38dfcc` (3 December) the Firestore SDK (about 142 KiB Brotli) is its own chunk, loaded the first
time something needs the database. Code that the entry chunk reaches imports it only as a type, or with
`await import("firebase/firestore")` inside the function that queries; modules that import it at the top
(`services/firestore.ts` for the account repositories, `live.ts`, `shared-routines.ts`, `moderation.ts`,
`public-profiles.ts`, the admin page) are reached only through lazy pages or dynamic imports.

| Who                                                                                                                | When Firestore loads                                                                                                                                                                                                                                                                                                                                                                    |
| ------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A signed-in account                                                                                                | Before the first render (`main.tsx` waits for `platform.account.load()`). `ServicesProvider` then builds every repository from `createAccountStorage(db).repositories(uid)`. If the account signs in later, or the load hadn't finished, it shows "Connecting to cloud storage…" (or a Reload button if it failed) until it has, so no page ever writes an account's data to the device |
| Guests on the Community and ratings                                                                                | `FirestoreCommunity(loadDb)`: each method awaits `loadDb()` and the SDK functions it uses                                                                                                                                                                                                                                                                                               |
| Public pages that query directly (`/live`, `/live/:roomId`, `/shared/:shareId`, the profiles pages, `/dev/models`) | Wrapped in `<DatabaseRoute>` in `App.tsx`, which loads the database and provides it as `useServices().db` for that route                                                                                                                                                                                                                                                                |
| Analytics, the announcement and feature-flag listeners                                                             | After the page is on screen (`afterStartup`), through `loadDb`                                                                                                                                                                                                                                                                                                                          |
| The admin page                                                                                                     | `useIsAdmin()` imports the SDK to read `admin/config`                                                                                                                                                                                                                                                                                                                                   |

So `useServices().db` is the database only for a signed-in account or inside a `DatabaseRoute`; elsewhere
it's `null`, and code that may run for guests uses `useServices().loadDb` instead. **A new page that reads
Firestore for signed-out visitors goes inside `<DatabaseRoute>`.** `services/firebase.test.ts` checks that
Auth starts without Firestore, that concurrent callers share one database, and that a failed load can be retried.

## Homepage text paint

The homepage's description (`.hero-lede`, the LCP element) is set in `system-ui`, not the web font, so the
pre-rendered paint and React's paint use the same metrics and the browser doesn't record a second, larger
paint when the font arrives. With web fonts delayed at 360–430 px the hero stays put (CLS 0). Keep the
largest text block on the homepage in a system font, and keep the pre-rendered markup and the live
markup the same, so the first render replaces it with an identical page.

## Provider stack

```tsx
<ServicesProvider platform>   // picks repositories per user; blocks render until auth is known
  <SettingsProvider>          // the musician's UserSettings, debounced writes
    <ThemeProvider>           // light/dark/system → data-theme on <html>, passed to every tool
      <AiProvider>            // key source, model, effort, free-tier status, the key dialog
        <BrowserRouter>
          <ScrollToTop />       // a page opened by a link starts at the top
          <Sidebar />           // pages from app/nav.ts; Sign in at the bottom
          <UpdateBanner /> <AnnouncementBanner /> <BuildNotice /> <PageTip />
          <Suspense> <Routes/>
          <PaidLimitNotice /> <Help /> <Footer />
```

`ServicesProvider` returns `null` until `auth.ready` resolves, and a signed-in account's cloud storage
is loaded: rendering the guest library and then swapping it for the account's would be worse than a brief
blank. `main.tsx` waits for the same things before rendering, so the blank normally never shows.

## First visit, kept small

The [mobile performance plan](../plans/mobile-performance.md) has the measurements. What the code does:

| What                  | How                                                                                                                                                                                                                                                    |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Pages                 | Only Library, Templates and Not found are in the entry chunk. Every other page is a `lazyRoute()` (`app/lazy-route.tsx`): **add a new one to both `<Routes>` and `LAZY_PAGES`** in `App.tsx`                                                           |
| Templates             | Listed from manifests alone (`?lab-manifest`, `apps/web/template-manifests.ts`, also in `vitest.config.ts`). A page that runs one calls `loadTemplate(file)` (`library/templates.ts`) or `useTemplateTool(file)`                                       |
| Auth                  | `initializeAuth()` with no popup resolver (`services/firebase.ts`), so restoring the account reads only the device. `signIn` passes the resolver; on phones and Safari it's set up at the first tap or key press while signed out (`services/auth.ts`) |
| App Check             | Starts inside `appCheckHeaders()`, never at startup (`services/app-check.ts`). Every guarded Worker request spreads `await appCheckHeaders()` and is listed in `services/protected-requests.test.ts`; pages leading to one call `useWarmAppCheck`      |
| Loaded when used      | OpenRouter model list (`useModels`), free-AI offer (`useFreeOffer`), own-key generation (`services/browser-generation.ts`, with the SDK reference and template HTML), page help, the key dialog, the sign-in card                                      |
| Firestore             | Its own chunk, loaded by a signed-in account before the first render and by guests only when a feature needs it ([deferred Firestore](#deferred-firestore))                                                                                            |
| Homepage text         | The hero description uses the system font, so the pre-rendered and live paints match ([homepage text paint](#homepage-text-paint))                                                                                                                     |
| After load, when idle | Google Analytics, the visit counter (which then loads Firestore), the deploy check, announcement and feature-flag listeners (`afterStartup`)                                                                                                           |

## Providers in detail

`SettingsProvider` writes immediately for toggles and selects, debounces text fields by 400 ms,
and flushes on `pagehide` so a half-typed value is never lost.

`AiProvider` is the most involved. It resolves, on every render:

| Value                                   | Meaning                                                                   |
| --------------------------------------- | ------------------------------------------------------------------------- |
| `keySource`                             | `"browser"` (your encrypted key) · `"server"` (local `.env`) · `"none"`   |
| `toolSource`                            | `keySource`, or `"free"` when a signed-in user has free builds left       |
| `assistSource`                          | the same for lesson notes and the planner (a separate, cheaper allowance) |
| `freeMessage` / `assistMessage`         | _why_ free AI is unavailable, phrased for the exact situation             |
| `toolGenerator()` / `assistGenerator()` | the `ToolGenerator` to actually call                                      |

## Routes

| Path                                                | Component                         | Indexed? | Notes                                                                                                      |
| --------------------------------------------------- | --------------------------------- | -------- | ---------------------------------------------------------------------------------------------------------- |
| `/`                                                 | `LibraryPage`                     | yes      | Prompt (with template match), a preview of your tools, three featured templates                            |
| `/tools`                                            | `YourToolsPage`                   | no       | Every tool you've made, newest first                                                                       |
| `/templates`                                        | `TemplatesPage`                   | **yes**  | Every template, search and categories; pre-rendered                                                        |
| `/new`                                              | `WorkshopPage`                    | no       | Accepts `{ prompt, lesson, lessonLink, images }` in router state                                           |
| `/t/:id`                                            | `ToolPage`                        | no       | Run full size, export, delete, publish, ratings                                                            |
| `/t/:id/edit`                                       | `WorkshopPage`                    | no       |                                                                                                            |
| `/templates/:file` · `…/edit`                       | `ToolPage` / `WorkshopPage`       | no       | Editing saves your own copy                                                                                |
| `/practice/:slug`                                   | `PracticePage`                    | **yes**  | Public SEO page per built-in tool; pre-rendered                                                            |
| `/calendar`                                         | `CalendarPage`                    | no       | Week/month, planner chat, routines below                                                                   |
| `/today`                                            | → `/calendar`                     | —        | Permanent redirect                                                                                         |
| `/routines/:id` · `…/play`                          | `RoutinePage` / `PlayRoutinePage` | no       | Play runs the drill timer (`services/drill-timer.ts`)                                                      |
| `/shared/:shareId`                                  | `SharedRoutinePage`               | no       | A routine a teacher shared by link                                                                         |
| `/live` · `/live/:roomId`                           | `LivePage` / `LiveRoomPage`       | no       | Live lessons (a lesson in progress stays in `LiveDockHost`, outside the routes, and floats on other pages) |
| `/audio`                                            | `AudioPracticePage`               | no       | Behind the `audio` feature flag                                                                            |
| `/lessons` · `/lessons/new` · `/lessons/:id`        | lesson pages                      | no       |                                                                                                            |
| `/videos`                                           | `YouTubeLibraryPage`              | no       | Saved YouTube links and ordered playlists; lessons and routines attach from here                           |
| `/community` · `/community/:publishedId`            | community pages                   | **yes**  |                                                                                                            |
| `/settings`                                         | `SettingsPage`                    | no       | `#billing` opens Plan & billing (`Credits.tsx`)                                                            |
| `/guides` · `/guides/:slug`                         | `GuidesPage` / `GuidePage`        | **yes**  | `/start` redirects here                                                                                    |
| `/feedback`                                         | `FeedbackPage`                    | no       |                                                                                                            |
| `/discover`, `/u/:username`, `/profile`, `/posts/…` | profile pages                     | no       | Behind the `profiles` feature flag                                                                         |
| `/history`                                          | → `/`                             | —        | Redirect; builds are reported by `BuildNotice`                                                             |
| `/admin`                                            | `AdminPage`                       | no       | Gated by `useIsAdmin()`                                                                                    |
| `/dev/models`                                       | `DevModelsPage`                   | —        | **Dev builds only** — lazily imported, excluded from production                                            |
| `/about` · `/terms` · `/privacy`                    | static pages                      | **yes**  |                                                                                                            |
| `*`                                                 | `NotFound`                        | no       |                                                                                                            |

Public pages set their own metadata via `usePageMeta(title, description)`; private ones pass
`{ index: false }`, which adds `<meta name="robots" content="noindex">`. On unmount the hook
restores the home page's tags, so navigating never leaves stale metadata behind.

## Page by page

### `LibraryPage`

The prompt box (Enter submits, Shift+Enter newlines) navigates to `/new` with the prompt in router
state. A picture of a tool can be pasted, dropped, or chosen (up to three; the browser shrinks
them to JPEG). With no typed text the prompt is "Build a practice tool like the attached picture."
Shows your tools as `ToolCard`s, the guest→account move banner when relevant, tool-file
import, and three featured templates. The preview is the five tools you open most, then the five
you created most recently (`shelf.ts`); Show more opens `/tools`, which lists every tool, newest
first. While the musician types, `template-match.ts` offers a
template that already does what's asked (a local keyword match, no AI). Every template is on
`/templates`, each linking to its public `/practice/:slug` page where one exists.

### `WorkshopPage`, the most complex page

Holds a `Subject` union — `loading` | `missing` | `new` | `template` | `saved` — because the same
component serves three routes; the work is split into `useGeneration`, `useToolRun`, `useToolVersions`
and `useLessonLink`. A running preview is as tall as the tool, like the tool page. Key behaviours:

- `editableBase()` decides whether a change edits your tool in place or forks a template into a new
  tool (`asNewTool` gives it a fresh id; `basedOn` records the ancestry).
- `save()` adds a version and, if the tool is new, navigates to `/t/:id/edit` while setting
  `selfNavigated` so the route change doesn't reload what it just saved.
- Pasted pictures travel with create, with a change, and with the automatic repair that follows
  that build. "Fix with AI" later does not resend them.
- The **automatic repair loop**: after a generated tool has run for 2 s, collected errors (runtime
  errors, unhandled rejections, `console.error`, and CSP "Blocked by the sandbox" warnings) are
  sent back as a `repair` request, up to twice. "Fix with AI" in the console does the same on
  demand.
- The code editor and console are hidden by default; the choice is remembered in
  `localStorage["practice-lab:workshop-code"]`.
- A version `<select>` switches versions, which also updates the tool's current-version record.
- A saved tool can be published from here: **Publish to community** sits under **Build a new tool instead** and opens the same publish panel as the tool page.

### `CalendarPage` + `PlannerChat` + `RoutinesSection`

Week view (per-day slots, rest toggle, note, >75 min warning), month view, streaks over the last 7
and 30 days, HTML drag-and-drop to move a routine to another day (past days refuse and say why),
and the planner chat beside it. Routines and recent sessions render below. `refreshKey` is bumped
whenever the planner writes, so the routines section reloads.

### `PlayRoutinePage`

Walks the drills in order and times each one (count-up or count-down per settings). The timer waits
until the tool makes music or you press Start drill, and holds while the tool is stopped or you pause
(`services/drill-timer.ts`, fed by `ToolFrame`'s `onActivity`). It plays a two-note
chime from the app itself at time-up, collects each drill's `lab.result`, and writes one
`SessionRecord` with a suggested "where to pick up next time" line. When the routine was shared for
a completion code, the code also carries each drill's reported score (`scoresFrom` in
`services/completion-codes.ts`; see [signed capabilities](12-authentication-and-authorization.md#signed-capabilities-completion-codes)),
and `SharedRoutinePage` lists those scores under a checked code.

### Links with settings

A tool whose manifest declares `settings` gets **Link with settings** on its tool page, its practice
page and its Community page (`tool/SettingsLink.tsx`, `useSettingsLink`). The panel is the routine
editor's `SettingsForm`; **Copy link** puts the values that differ from the defaults into `?settings=`
as base64url JSON (`tool/settings-link.ts`). Opening such a link passes the values to `ToolFrame` as a
routine would (`lab.settings.preset` is true) and shows a notice above the tool. `decodeSettings` keeps
only keys the tool still declares with values that fit, and treats a link whose keys all went stale as
a plain link. A link to a tool in your own library opens only for you.

### `LessonsPage` / `NewLessonPage` / `LessonPage`

`transcript.ts` strips WebVTT/SRT timestamps and cue numbers. `useCleanup.tsx` drives the AI
digest. The lesson page renders light Markdown notes and an editable plan whose items link to
tools.

### `CommunityPage` / `CommunityToolPage` / `PublishPanel` / `Ratings`

Search, category filter, newest/top-rated ordering. Publishing writes one
`community/{ownerPrefix}-{toolId}` document, so republishing updates the same entry instead of
creating duplicates. Ratings are 1–10 with optional text, one per person per tool, averaged with
Firestore aggregate queries (`average()` + `count()` — no counter documents to keep in sync), and
publishers cannot rate their own tools.

### `SettingsPage`

Four sections — Practice, AI, Appearance, Your data — plus `KeySettings` (the OpenRouter key
dialog, reused from the AI bar). Microphone calibration isn't here: it's the `MicTiming` bar above every
tool that listens (`sandbox/MicTiming.tsx`). "Your data" wires
up `services/data.ts`: export everything as one JSON file, import an export, bulk-delete an area,
and delete the account with everything in it; its Community tools stay up as a "Former member"'s
([data model](07-data-model.md#deleting-an-account-keeps-its-community-tools)).

### Page help

`help/` is the chat under each page's **?** (flag `help`, off by default): `HelpPanel` (lazy),
`snapshot.ts` (the page as a text outline; it skips anything inside `[data-help-private]`, which marks
the key field, account name and email, billing history and refunds, lesson notes, transcripts and titles,
live-lesson names and transcripts, and the whole admin page; `help/private-areas.test.ts` keeps the markers
in place, and `tests/e2e/help-snapshot.spec.ts` tests the reader in a browser), `context.ts` (what running tools registered), `store.ts`.
Tips and the glossary come from `packages/protocol` (`guide.ts`, `glossary.ts`). See
[flow 9](03-runtime-architecture.md#flow-9-page-help).

### Signing in

Sign-in errors are worded by `app/sign-in-error.ts` (the account button, the sign-in card, live
lessons, ratings); Firebase's own messages are never shown.

### `AdminPage` / `ModelLab`

Gated by `useIsAdmin()`, which simply **attempts to read `admin/config`** — only an admin can, per
`firestore.rules`, so a successful read _is_ the answer. There is no client-side list of admins.
Shows daily counters, an account browser, moderation reports, deployment health
(`/deploy-meta.json`) and the model comparison. Its Usage section also has a **Page help** table
(questions, answered, people and credits used over a day, 7 and 30 days) from the Worker's staff-only
`GET /free/help/stats`, which totals the ledger's `help:` holds; non-staff admins see a note instead.

Two more sections, at the top:

- **Change log** (`admin/Changelog.tsx`): the commits this build was made from, in a paged, searchable
  `DataGrid` (Details shows a commit's message). It sits at the bottom of the admin **Home** (since 7
  December), open to start with; its summary folds it away and shows the number of new changes. Commits since you last opened the page (in this browser, `localStorage`) are marked New, and
  the last 7 days are outlined. The list comes from `git log` at build time through a Vite plugin
  (`apps/web/changelog-plugin.ts`, `virtual:practice-lab-changelog`, its own lazy chunk), with commit
  trailers and email addresses removed (`admin/change-log.ts`). Handoff-note commits are hidden by default.
- **Ask AI** (`admin/AdminChat.tsx`): a chat about the website for staff, with a model picker and the
  cost of each answer. It calls the Worker's staff-only `/free/admin/chat` (see
  [AI generation](08-ai-generation.md#admin-chat)); the conversation stays in `sessionStorage`.
- **Docs** (`admin/AdminDocs.tsx`, the **Docs** group at `/admin/docs`, since 8 December): the whole
  `docs/` folder, readable in the browser. The files come from the Worker's staff-only
  `GET /free/admin/docs` (the list: path, title from the first `# ` heading, kind, size, and a
  Markdown file's links as written) and `GET /free/admin/docs/file?path=docs/…` (Markdown as JSON
  text, pictures and PDFs as files), both `no-store` and `X-Robots-Tag: noindex` (every
  `/free/admin/*` answer is). `apps/worker/src/docs-library.ts` bundles every `.md`, picture and PDF
  in `docs/` at build time, so the docs are as of the last **Worker** deploy, and they are never in the
  public site's files (anyone can download those).
  - **Contents:** nested folders with readable names ("Code architecture"), the current ones first and
    Archive and History last, README and numbered files first in a folder (`contentsTree`), with a
    search over titles and folder names. On a phone (≤960px) the contents and the doc are two screens,
    with "Contents" (and the browser's Back) to return.
  - **A doc:** drawn with `marked` (`admin/docs.ts`). HTML in a doc goes through `sanitizeHtml`, an
    allowlist (details, kbd, sup, br, anchors, tables…; no script, frames, styles, `on…` handlers or
    `javascript:` links; comments dropped); a `<placeholder>` that isn't HTML shows as a dashed chip.
    Headings get GitHub-style ids. Its header has the place, size, reading time and Copy link;
    Previous / Next follow the contents order; long docs get "On this page"; at the end, Related lists
    the docs that link here (from the list's links), the docs it links to, its folder, and its broken
    links.
  - **Links:** between docs they stay in Docs (`?doc=docs/…#section`, so they can be shared); a folder
    with no README opens in the contents; a missing doc or section is struck through as broken; links
    to code are marked and not followed; web links open in a new tab. Pictures load through the same
    staff-only route as in-memory `blob:` addresses, never a public URL.
  - `/dev/admin` shows it with made-up docs, `/dev/admin?docs=real` with the real folder (development
    only, `admin/dev-docs.ts`; `tests/e2e/admin-docs.spec.ts`). Admins not on `STAFF_UIDS` see a note;
    anyone else sees "Admins only" and the docs are never asked for.

## Conventions in this app

- **CSS Modules** everywhere (`Component.module.css`), with scoped names like `day-card_x7f2a`.
  `app/classes.ts` provides `const c = classes(styles)`, which maps known names to their scoped
  form and passes anything else through — so shared utilities from `global.css` (`page`, `row`,
  `muted`, `primary`, `narrow`, `banner`) keep working alongside scoped names.
- **`data-testid`** on anything Playwright needs. Scoped class names make CSS selectors useless in
  tests, so test ids are the contract.
- **No state manager.** React context for cross-cutting concerns (services, settings, theme, AI);
  local `useState` everywhere else; repositories are the source of truth and pages re-read after
  writing.
- **`usePageMeta` on every page**, even private ones, so metadata is always correct.
- **Confirmations** use the app's own dialog (`useConfirm`, `app/ConfirmDialog.tsx`), not
  `window.confirm`.
- **Unfinished features** stay hidden behind flags (`app/features.ts`: `profiles`, `audio`, `help`).
- **`UpdateBanner`** polls `/deploy-meta.json` on tab focus and every 5 minutes, and offers a
  reload when the deployed commit differs from the one this tab loaded.
