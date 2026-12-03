# 6. The web app (`apps/web`)

## Boot sequence

```
index.html → src/main.tsx
  createRoot(#root).render(<StrictMode><App platform={createPlatform()} /></StrictMode>)
```

`createPlatform()` (in `app/services.tsx`) runs **once**, before React, and decides the long-lived
pieces from the environment:

```ts
const config = firebaseConfig();                       // reads VITE_FIREBASE_*
if (!config) return { auth: LocalAuthService, db: null, community: DeviceCommunity,
                      profiles: NoProfiles, analytics: NoAnalytics, secrets: BrowserSecretStore };

const firebase = connectFirebase(config);
const live = import.meta.env.PROD && hostname is not localhost;
return { auth: FirebaseAuthService, db: firebase.db,
         community: localStorage["practice-lab:community"] === "device"
                      ? DeviceCommunity : FirestoreCommunity,
         profiles: FirestoreProfiles,
         analytics: live ? FirestoreAnalytics : NoAnalytics };
```

Consequences worth remembering:

- **No Firebase config ⇒ the whole app runs locally.** This is also how the e2e tests run.
- **Analytics only count on the deployed site.** Local development and tests never write counters.
- **`localStorage["practice-lab:community"] = "device"`** forces a device-local community catalog;
  the e2e tests use exactly this.

## Provider stack

```tsx
<ServicesProvider platform>   // picks repositories per user; blocks render until auth is known
  <SettingsProvider>          // the musician's UserSettings, debounced writes
    <ThemeProvider>           // light/dark/system → data-theme on <html>, passed to every tool
      <AiProvider>            // key source, model, effort, free-tier status, the key dialog
        <BrowserRouter>
          <Sidebar />           // pages from app/nav.ts; Sign in at the bottom
          <UpdateBanner /> <AnnouncementBanner /> <BuildNotice /> <PageTip />
          <Routes/>
          <PaidLimitNotice /> <AiOffRibbon /> <Footer />
```

`ServicesProvider` returns `null` until `auth.ready` resolves: rendering the guest library and then
swapping it for the account's would be worse than a brief blank. To keep that blank off screen,
`main.tsx` doesn't render until Auth is ready and the landing page's code (and template) has loaded
(`preloadPage`, capped at 4 s); until then the pre-rendered page stays visible. Auth is created
with `initializeAuth()` and no popup resolver, so knowing who's signed in reads only the device's
storage; the popup's resolver is passed at sign-in (on phones and Safari it's set up at the first
tap). App Check starts on demand inside `appCheckHeaders()`, never at startup.

**First visit, kept small** (mobile plan, December 2026): only Library, Templates and Not found are
in the entry chunk; every other page is a `lazyRoute()` (`app/lazy-route.tsx`) listed in
`LAZY_PAGES` in `App.tsx`, so a new page must be added there as well as in `<Routes>`. Templates are
listed from their manifests alone (`?lab-manifest`, `template-manifests.ts`); a page that runs one
gets its HTML with `loadTemplate(file)`. The OpenRouter model list (`useModels`), the free-AI offer
(`useFreeOffer`), the key and sign-in dialogs, page help, Google Analytics, the deploy check and the
announcement and feature-flag listeners all load when used or after the page is on screen
(`afterStartup`).

`SettingsProvider` writes immediately for toggles and selects, debounces text fields by 400 ms,
and flushes on `pagehide` so a half-typed value is never lost.

`AiProvider` is the most involved. It resolves, on every render:

| Value | Meaning |
|---|---|
| `keySource` | `"browser"` (your encrypted key) · `"server"` (local `.env`) · `"none"` |
| `toolSource` | `keySource`, or `"free"` when a signed-in user has free builds left |
| `assistSource` | the same for lesson notes and the planner (a separate, cheaper allowance) |
| `freeMessage` / `assistMessage` | *why* free AI is unavailable, phrased for the exact situation |
| `toolGenerator()` / `assistGenerator()` | the `ToolGenerator` to actually call |

## Routes

| Path | Component | Indexed? | Notes |
|---|---|---|---|
| `/` | `LibraryPage` | yes | Prompt (with template match), your tools, three featured templates |
| `/templates` | `TemplatesPage` | **yes** | Every template, search and categories; pre-rendered |
| `/new` | `WorkshopPage` | no | Accepts `{ prompt, lesson, lessonLink }` in router state |
| `/t/:id` | `ToolPage` | no | Run full size, export, delete, publish, ratings |
| `/t/:id/edit` | `WorkshopPage` | no | |
| `/templates/:file` · `…/edit` | `ToolPage` / `WorkshopPage` | no | Editing saves your own copy |
| `/practice/:slug` | `PracticePage` | **yes** | Public SEO page per built-in tool; pre-rendered |
| `/calendar` | `CalendarPage` | no | Week/month, planner chat, routines below |
| `/today` | → `/calendar` | — | Permanent redirect |
| `/routines/:id` · `…/play` | `RoutinePage` / `PlayRoutinePage` | no | Play runs the drill timer (`services/drill-timer.ts`) |
| `/shared/:shareId` | `SharedRoutinePage` | no | A routine a teacher shared by link |
| `/live` · `/live/:roomId` | `LivePage` / `LiveRoomPage` | no | Live lessons |
| `/audio` | `AudioPracticePage` | no | Behind the `audio` feature flag |
| `/lessons` · `/lessons/new` · `/lessons/:id` | lesson pages | no | |
| `/community` · `/community/:publishedId` | community pages | **yes** | |
| `/settings` | `SettingsPage` | no | `#billing` opens Plan & billing (`Credits.tsx`) |
| `/guides` · `/guides/:slug` | `GuidesPage` / `GuidePage` | **yes** | `/start` redirects here |
| `/feedback` | `FeedbackPage` | no | |
| `/discover`, `/u/:username`, `/profile`, `/posts/…` | profile pages | no | Behind the `profiles` feature flag |
| `/history` | → `/` | — | Redirect; builds are reported by `BuildNotice` |
| `/admin` | `AdminPage` | no | Gated by `useIsAdmin()` |
| `/dev/models` | `DevModelsPage` | — | **Dev builds only** — lazily imported, excluded from production |
| `/about` · `/terms` · `/privacy` | static pages | **yes** | |
| `*` | `NotFound` | no | |

Public pages set their own metadata via `usePageMeta(title, description)`; private ones pass
`{ index: false }`, which adds `<meta name="robots" content="noindex">`. On unmount the hook
restores the home page's tags, so navigating never leaves stale metadata behind.

## Page by page

### `LibraryPage`

The prompt box (Enter submits, Shift+Enter newlines) navigates to `/new` with the prompt in router
state. Shows your tools as `ToolCard`s, the guest→account move banner when relevant, tool-file
import, and three featured templates. While the musician types, `template-match.ts` offers a
template that already does what's asked (a local keyword match, no AI). Every template is on
`/templates`, each linking to its public `/practice/:slug` page where one exists.

### `WorkshopPage` — 530 lines, the most complex page

Holds a `Subject` union — `loading` | `missing` | `new` | `template` | `saved` — because the same
component serves three routes. Key behaviours:

- `editableBase()` decides whether a change edits your tool in place or forks a template into a new
  tool (`asNewTool` gives it a fresh id; `basedOn` records the ancestry).
- `save()` adds a version and, if the tool is new, navigates to `/t/:id/edit` while setting
  `selfNavigated` so the route change doesn't reload what it just saved.
- The **automatic repair loop**: after a generated tool has run for 2 s, collected errors (runtime
  errors, unhandled rejections, `console.error`, and CSP "Blocked by the sandbox" warnings) are
  sent back as a `repair` request, up to twice. "Fix with AI" in the console does the same on
  demand.
- The code editor and console are hidden by default; the choice is remembered in
  `localStorage["practice-lab:workshop-code"]`.
- A version `<select>` switches versions, which also updates the tool's current-version record.

### `CalendarPage` + `PlannerChat` + `RoutinesSection`

Week view (per-day slots, rest toggle, note, >75 min warning), month view, streaks over the last 7
and 30 days, HTML drag-and-drop to move a routine to another day (past days refuse and say why),
and the planner chat beside it. Routines and recent sessions render below. `refreshKey` is bumped
whenever the planner writes, so the routines section reloads.

### `PlayRoutinePage`

Walks the drills in order, times each one (count-up or count-down per settings), plays a two-note
chime from the app itself at time-up, collects each drill's `lab.result`, and writes one
`SessionRecord` with a suggested "where to pick up next time" line.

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
and delete the account including anything published or reviewed.

### `AdminPage` / `ModelLab`

Gated by `useIsAdmin()`, which simply **attempts to read `admin/config`** — only an admin can, per
`firestore.rules`, so a successful read *is* the answer. There is no client-side list of admins.
Shows daily counters, an account browser, moderation reports, deployment health
(`/deploy-meta.json`) and the model comparison.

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
- **`UpdateBanner`** polls `/deploy-meta.json` on tab focus and every 5 minutes, and offers a
  reload when the deployed commit differs from the one this tab loaded.
