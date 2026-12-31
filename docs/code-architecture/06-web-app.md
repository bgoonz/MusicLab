# 6. The web app (`apps/web`)

The React app is the website and, with a different build, the inside of the phone. Pages, the shell and the data interfaces live here. The phone-only differences are in [Phone app](14-phone-app.md). Sentences on screen are in [Languages](15-languages.md).

## Boot sequence

`main.tsx`:

1. On the website, `claimHandoffCode()` (`handoff-fragment.ts`) pulls a one-time sign-in code out of the URL before anything else can log it.
2. Fonts, `global.css`, and the microphone-capture counter (`services/sound/audio-session.ts`).
3. `createPlatform()` in `app/services.tsx` builds the long-lived pieces: auth, community, analytics, and a lazy handle on Firestore.
4. In the phone build, `native/shell.ts` starts (splash, links, hardware back, haptics).
5. If there is a handoff code, sign-in is completed before the first paint.
6. The app waits, up to a few seconds, for auth to settle, for the current route's code to preload, and for the language catalog. Then it renders `<App>`.

`IS_NATIVE` is `import.meta.env.VITE_TARGET === "native"` (`platform.ts`). The website bundle does not contain the native plugins. The phone bundle does not contain the Workshop, Admin, billing or live-lesson chunks.

## Provider stack

Outermost first, in `App.tsx`:

`ServicesProvider` → `SettingsProvider` → `ThemeProvider` → `AiProvider` → `BrowserRouter` → `LiveDockProvider` → the shell and `<Routes>`.

| Provider | Holds |
|---|---|
| Services | The repositories for this person. Rebuilt when they sign in or out |
| Settings | `UserSettings`, from localStorage or Firestore |
| Theme | Light, dark, or the system, applied as CSS variables |
| AI | The generator, the chosen model, the musician's key, free-tier status |
| Live dock | A lesson call that stays up while the musician moves to another page |

Feature flags (`app/flags.tsx`, `app/features.ts`) are not a provider. `useFlag` reads Firestore `flags/public` and, on this device only, `localStorage["practice-lab:features"]`.

## First paint

Every page is `lazyRoute` (`app/lazy-route.tsx`). A chunk that 404s after a deploy is handled by `app/chunk-recovery.ts`: the page reloads the same address once, instead of showing a blank error. It does not reload while the page is being left by a full page load, because Safari and Firefox give up the page's downloads then. Offline it does not reload either: the page says it needs a connection and reopens once the site answers. Use `lazyRoute` for a page and `lazyChunk` for any other deferred component. A bare `lazy()` does not recover.

**On a first visit a practice page starts its tool before the app.** The pre-rendered page carries a small script (`apps/web/head-start.js`) that makes the tool's frame and starts it, then loads the app. `SandboxController` takes the running frame over (`sandbox/head-start.ts`), so a tool already playing plays on. It happens only when all of these hold; otherwise the app starts the tool as it always did:

- Nothing of the app is on the device, and the address asks for nothing but settings.
- The browser can move a frame without reloading it (`moveBefore`: Chrome 133, Firefox 144; not Safari yet).
- The message the app would start the tool with is the one the tool got. `prerender-snapshots.ts` records it from the app itself at build time, so the two can't drift.

What the tool saves before the app is there is kept: the script answers each save and puts it where the app keeps progress, so it is there even if the visitor leaves first. The app saves the newest again as it takes the tool over, which is when a full device is reported. If the visitor follows a link first, the frame goes.

In Safari the page downloads the tool's code beside the app's instead, through a hidden `warm.html` frame.

`preloadPage(pathname)` starts the matching chunk before render, and the template HTML when the route is a practice page. Public pages are also pre-rendered to static HTML ([chapter 9](09-build-deploy-and-config.md)), so the first paint has real text before React loads.

`afterStartup` (`services/after-startup.ts`) waits until the browser is idle, then does work the first view does not need: the hidden-templates list, the banners, analytics, and similar. Signed out on the website these are small REST requests (`services/firestore/public-docs.ts`), read again on coming back to the tab and every five minutes. The Firestore client is 142 KB and loads only when something needs it.

## Routes

Defined in `App.tsx`. A new page is added there **and** to `LAZY_PAGES` in the same file (that is the list `preloadPage` walks), or the pre-rendered HTML is replaced by an empty shell on first visit.

| Path | Page | Notes |
|---|---|---|
| `/` | Library | Eager |
| `/tools` | Your tools | |
| `/templates`, `/templates/:file` | Templates, and run one | Eager list. Run and edit go through `TemplateGate` |
| `/practice/:slug` | Public practice page | Pre-rendered, indexed |
| `/new`, `/t/:id/edit`, `/templates/:file/edit` | Workshop | Website only |
| `/t/:id` | A saved tool | |
| `/calendar`, `/routines/:id`, `/routines/:id/play` | Calendar and routines | Calendar is a beta feature |
| `/shared/:shareId` | A routine shared by link | |
| `/lessons`, `/lessons/new`, `/lessons/:id` | Lessons | Beta |
| `/videos` | YouTube library | Beta |
| `/live`, `/live/:roomId` | Live lessons | Beta. Website only |
| `/audio` | Retired; goes to `/files` | |
| `/community`, `/community/:id` | Community | |
| `/discover`, `/u/:username`, `/profile`, `/posts/…` | Profiles | Flag `profiles` |
| `/guides`, `/guides/:slug` | Guides | |
| `/settings` | Settings | `#billing` opens Plan & billing. Hidden in the phone |
| `/pricing` | Pricing | Website only |
| `/feedback`, `/about`, `/accuracy` | Feedback, about, the accuracy page | |
| `/terms`, `/privacy` | Legal | |
| `/admin`, `/admin/:group`, … | Admin | Website only |
| `/dev/…` | Grids, models, admin experiments | Dev builds only |

`/history` redirects home. `/today` redirects to the calendar. `/start` redirects to Guides. `app/legacy-links.ts` redirects old template URLs. Unknown paths render not-found.

The phone draws `TabBar` instead of the website's sidebar and footer, and it does not show the update banner or the "get the app" banner.

## What is hidden

Two different switches, easy to confuse:

| Switch | Where it lives | Effect |
|---|---|---|
| **Beta features** | `BETA_FEATURES` in `user-settings.ts`: calendar, lessons, videos, live | Left out of the sidebar until the musician turns them on. The route still works |
| **Unfinished flags** | `UNFINISHED` in `features.ts`: `profiles`, `audio`, `help` | The route answers not-found until an admin turns the flag on, or this browser sets `practice-lab:features` |

The phone build forces the unfinished flags off. It also omits Workshop, Admin, pricing and live lessons at build time, so a flag cannot turn them on after App Review.

## Page by page

Each area is a folder under `apps/web/src/`. The notes below are the behavior that is easy to miss. The folder listing is in the [repository map](02-repository-map.md).

### Library, templates, practice pages

`library/LibraryPage.tsx` is the home page: a builder box, recent tools, and featured templates. Template lists load manifests only (`file.html?lab-manifest`, via `template-manifests.ts`). The HTML is fetched when a page is about to run the tool (`loadTemplate` / `useTemplateTool`). That split is what keeps the Templates page small.

`PracticePage` is the public, indexed page for one template. Its title and description live in `library/practice-pages/seo.ts`. A hidden or deleted template is handled by `TemplateGate` and the catalog document ([data model](07-data-model.md#template-catalog-status)).

### Workshop

`workshop/WorkshopPage.tsx` is the builder: the prompt, the model and effort, the editor, the live `ToolFrame`, the console, and Keep change / Undo. Generation state lives in `useGeneration.ts`. A build that finishes after the musician has left is reported by `history/BuildHistory.tsx`. Runs can be resumed (`services/ai/builds/run-recovery.ts`, `paused-build.ts`) because a hosted build continues on the Worker after the tab closes.

The phone has no Workshop. Those routes render a short "on the website" page.

### Tool page

`tool/ToolPage.tsx` runs a saved tool full size. Above every `ToolFrame`, `sandbox/tool-view/tool-bar.tsx` draws Reset and Full screen (and Open tuner where the tool offers it). Pass `toolbar={false}` to leave the bar out. Full screen reuses `lab.view`'s full-page cover. Reset clears that tool's saved progress and restarts it. Takes and loops are kept.

Free-play time is recorded here (`tool/practice/use-free-play.ts`), not inside the tool.

### Routines

`practice/RoutinePage.tsx` edits the drill list. `PlayRoutinePage.tsx` runs one drill at a time. The timer (`services/practice/drill-timer.ts`) waits until the tool reports activity, and pauses while the sound is stopped. A shared routine is `SharedRoutinePage`, backed by `services/practice/routines/shared-routines.ts`.

`SharePanel.tsx` keeps one link for the whole routine and one for each drill shared on its own. **Known gap:** it looks for links by the drills the routine has now. A drill taken out of the routine keeps its working link, but the panel no longer shows it, so it can't be stopped on its own there. Deleting the routine still stops it.

### Calendar, lessons, live, video, audio

The calendar (`calendar/`) is week and month views plus the planner chat ([flow 5](03-runtime-architecture.md#flow-5-the-practice-planner)). Lessons (`lessons/`) store notes and can attach score files that stay on the device. Live (`live/`) is the call UI; the Firestore handshake is `services/lessons/live.ts`. The YouTube library (`videos/`) stores links and playlists. Your audio (`audio/`) practises against a file the musician opened, behind the `audio` flag.

### Community

`community/` lists published tools, a tool's page, the publish panel and ratings. The list reads a card projection (no HTML, no image) and loads a picture for the cards on screen. Adding a tool to the library fetches the full entry. Publishing runs the Worker's moderation check first (`services/community/publish-check.ts`).

### Settings, billing, help, admin

`SettingsPage` holds practice defaults, the language, appearance, the data export, and account deletion. Plan & billing is the `#billing` panel (`app/credits/Credits.tsx`), fed by `services/credits/billing.ts`. It is a website page. The phone does not ship it.

Page help is `help/`, loaded on first open, behind the `help` flag ([flow 9](03-runtime-architecture.md#flow-9-page-help)).

`admin/AdminPage.tsx` is the staff dashboard: home, people, money, messages, growth, system, docs. The English copy is not translated. The page can read `admin/config` only when Firestore rules say this person is an admin, which is a different check from the Worker's `STAFF_UIDS` ([authentication](12-authentication-and-authorization.md)).

### Guides and legal

`guides/` is the public how-to and the glossary. `guides/tools/` is the guide to each listed tool: one running tool that shows at the top of the page and, once that is out of view, in the place kept for it below the guide. It must never leave the document (moving an iframe in the DOM restarts it), so it is a child of the page's grid and only its row changes (`use-two-places.ts`; the rule for when is `two-places.ts`). `legal/` is Terms and Privacy. Their body copy stays in English. A short note that the legal text is English may be translated.

## Signing in

| Where | How | Code |
|---|---|---|
| Website | Google popup, created on the first click | `services/sign-in/firebase-auth.ts` |
| iOS | Apple or Google, through the native plugin, then Firebase | `services/sign-in/native-sign-in.ts` |
| App → website | A one-time code, redeemed by the Worker | `services/sign-in/sign-in-handoff.ts` |
| No Firebase config | A local guest, everything on device | `services/sign-in/auth.ts` |

Android does not have the native sign-in plugin yet. Guests are a `guest-…` id in localStorage. The move into an account is [flow 8](03-runtime-architecture.md#flow-8-guest--account).

## Conventions in this app

- Page copy lives in a `messages.ts` beside the page, or in `t("…")` / `msg("…")` at the point of use. Show it with `t()` or `localize()`. See [Languages](15-languages.md).
- Style with `apps/web/src/ui` and the tokens in [design-system.md](../design-system.md). No raw colours, radii or font sizes in a module.
- Tables use `DataGrid` (`ui/DataGrid.tsx`). Import that file, not a barrel, so the grid stays lazy.
- `data-testid` on anything a browser test clicks.
- Comments say why, not what the next line does.

The shared rules are [conventions](11-conventions-and-invariants.md).
