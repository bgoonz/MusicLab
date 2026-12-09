# UI improvements

> **Sorted by area (2 December 2026):** open items from this doc are in [proposals](../../proposals/README.md) (UX and accessibility), with current status. This doc is kept as written.

Visual review of the running Practice Lab web app. Screenshots were captured with the existing
Playwright package at desktop (1440 × 1000) and mobile (390 × 844) viewports. The review covers the
Library and Today's Practice routes in their current local, signed-out state.

## Screenshots

| Surface          | Desktop                                                            | Mobile                                                            |
| ---------------- | ------------------------------------------------------------------ | ----------------------------------------------------------------- |
| Library          | [Open screenshot](ui-improvements/screenshots/library-desktop.png) | [Open screenshot](ui-improvements/screenshots/library-mobile.png) |
| Today's Practice | [Open screenshot](ui-improvements/screenshots/today-desktop.png)   | [Open screenshot](ui-improvements/screenshots/today-mobile.png)   |

## Design language

- **Audited surface:** Practice Lab web app shell, Library, and Today's Practice.
- **Design sources:** `apps/web/src/styles.css`; the rendered screenshots above.
- **Documented decisions:** CSS variables define light/dark surfaces, ink, muted text, borders,
  accent and status colors. The app uses a centered 1180px page, 24px page padding, rounded surface
  cards, and flexible card grids. The viewport meta tag is configured in `apps/web/index.html`.
- **Governing owners and consumers:** `.app-header`, `.app-nav`, `.page`, `.hero-form`, `.cards`,
  `.app-footer`, and the `.row` utility in `apps/web/src/styles.css`; route content is rendered by
  `LibraryPage` and `TodayPage`.
- **Explicit exceptions:** None documented.

## Recommendations

| #   | Observed issue                                                                       | Evidence                                                                                                                                                                                                                                                 | Suggested improvement                                                                                                                                                        | Scope            | Confidence |
| --- | ------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- | ---------- |
| 1   | The mobile header compresses and wraps navigation and account controls.              | In the 390px screenshots, “Practice Lab,” “New tool,” “Dark theme,” and “Sign in” wrap within narrow controls. The header remains a single flex row with 24px gaps and desktop padding; it has no narrow-screen layout rule.                             | Add a narrow-screen header layout that keeps the brand and controls legible, and gives navigation a deliberate compact treatment such as a second row or an accessible menu. | Shared app shell | High       |
| 2   | The Library prompt textarea is too short for its wrapped mobile text.                | In `library-mobile.png`, the example prompt wraps across multiple lines inside the textarea, but its lower lines are clipped. `.hero-form` stays a horizontal flex row and the textarea has no mobile-specific height or form stacking rule.             | At narrow widths, stack the prompt and Build button and give the textarea enough height to show several lines of text.                                                       | Library          | High       |
| 3   | The Library’s mobile section headers compete with their supporting text and actions. | In the mobile screenshot, “Your tools” and “Templates” sit in compact rows beside helper copy and the import action; the labels wrap while their adjacent content remains dense. `.shelf-head` uses a single `space-between` row at all viewport widths. | On narrow screens, let section headings, helper copy, and actions flow as separate rows with consistent alignment.                                                           | Library          | Medium     |

## Improve first

Address the mobile header first. It appears on every route and currently forces several high-use
controls to wrap at a 390px viewport. A shared shell adjustment improves the first impression and
keeps navigation easy to scan throughout the app.

## Guidance for full mobile responsiveness

Treat mobile support as a property of every route and embedded practice tool, not as a single
breakpoint tweak. Keep the existing visual language and let content determine when layouts change.

### Layout behavior

- Check narrow widths beginning at 320px, common phone widths around 360–430px, tablet widths, and
  desktop. Include portrait and landscape where the task needs both. Choose breakpoints when content
  stops fitting, rather than targeting named devices.
- Keep the page within the viewport: use flexible widths with `min-width: 0` for flex/grid children,
  allow long text and controls to wrap, and avoid fixed widths that force horizontal scrolling.
- Reduce page gutters and large hero spacing on small screens while preserving readable line lengths
  and consistent section spacing. Let grid cards collapse to one column when their minimum useful
  width no longer fits.
- Reflow paired layouts into a clear vertical order. In particular, stack the Library prompt and
  action, let shelf headings/helper text/actions flow, and keep tool and workshop control groups from
  squeezing each other.
- Keep the app header usable without mid-word wrapping: preserve a readable brand, expose the active
  route clearly, and use a compact navigation pattern when the full link set cannot fit. Any menu
  needs an obvious open/close control and keyboard operation.

### Touch and content

- Make primary controls comfortable to tap, with enough separation to prevent neighboring actions
  from being triggered accidentally. Do not rely on hover to expose essential actions.
- Ensure text inputs, selects, textareas, buttons, and labels remain visible and usable at phone
  widths. Textareas should grow or have enough initial height to show the entered content; buttons
  should wrap or become full-width rather than compressing adjacent fields.
- Keep modals and menus inside the visible screen, scroll their contents when needed, and keep
  important actions reachable above or below the keyboard. Account for device safe areas for any
  fixed controls.
- For practice and workshop routes, preserve usable tool controls and readable notation at phone
  widths. Let the sandbox frame and editor panels adapt to available width and viewport height; avoid
  clipping important controls inside fixed-height containers.

### Verification checklist

- Capture every primary route at 320px, 390px, 768px, and 1440px widths; review both short and long
  content, empty and populated lists, and signed-out and signed-in headers.
- Check for horizontal overflow, clipped prompt text, wrapped or overlapping navigation, inaccessible
  actions, and controls hidden behind the mobile keyboard. Confirm the page can scroll naturally and
  nested panels do not trap the user.
- Exercise the flows with touch-sized pointer input and keyboard navigation. Check both light and dark
  themes, and confirm focus remains visible.
- Keep screenshots for the same routes and viewport sizes before and after changes so regressions are
  easy to spot. Repeat the check for built-in tools rendered inside the sandbox, not just the host app.

## Capture details

- The app was served at `http://localhost:5173` using the already-running Vite dev server.
- Playwright used a temporary Node 24 runtime because the system Node executable was older than the
  Vite version in the workspace. No project dependency or product source files were changed for the
  capture.
- Captures show the local signed-out state; authenticated, dark-theme, and narrower device states
  were not reviewed.
