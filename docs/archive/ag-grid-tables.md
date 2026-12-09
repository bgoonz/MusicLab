# Tables on AG Grid Community

Status: done on `main` (from branch `claude/ag-grid-tables-fe8e7a`), 7 December 2026; live in app `e74298b`.

Bryan asked to move every table to AG Grid Community, and to put data that reads better as a table into one,
mostly on the Admin dashboard.

## How

- **Community only:** `ag-grid-community` + `ag-grid-react` (MIT), v36. No Enterprise package, no licence key.
  Only the modules we use are registered (`ui/DataGridImpl.tsx`), not `AllCommunityModule`.
- **Lazy:** pages import `DataGrid` from `ui/DataGrid.tsx`, which is a `React.lazy` wrapper. AG Grid and its
  theme live in their own chunk that loads only when a grid is on screen (Admin, the billing history in
  Settings). Public pages and the first visit don't load it. Build output before/after is under **Bundle**.
- **Theme:** `themeQuartz.withParams` with every colour, font, radius and spacing taken from the design
  system's CSS variables (`--surface`, `--ink`, `--line`, `--accent`, `--mono`, `--radius-sm`, …), so light
  and dark follow `:root[data-theme="dark"]` with no second theme.
- **Phones:** the grid sizes itself to its rows (`domLayout="autoHeight"`) and scrolls sideways inside
  its own box, never the page. Columns can say `hideBelow: <px>`: they hide when the grid is narrower than
  that, and the first column is pinned left below 600 px so a row keeps its name while scrolling.
- **Row details** (Community has no master/detail): a row's Read/Details button opens a panel under the
  grid, as before, with the same buttons and test ids.

## Inventory

| Where                                  | File                                  | Was                                             | Rows × columns   | Now                                                                                                                                             |
| -------------------------------------- | ------------------------------------- | ----------------------------------------------- | ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Admin → Usage → Page help              | `admin/AdminPage.tsx` `PageHelpUsage` | `<table>`                                       | 3 periods × 5    | **Grid**                                                                                                                                        |
| Admin → Analytics → 4 key/value blocks | `admin/AdminPage.tsx` `Analytics`     | 4 small `<table>`s                              | ~20 measures × 2 | **Grid** (one "Last 30 days" grid: group, measure, count, share; filter by group)                                                               |
| Admin → Analytics → by day             | `admin/AdminPage.tsx` `Analytics`     | `<table>`, 14 days × 7                          | 30 days × 11     | **Grid**, all 30 days and every counter, Day pinned                                                                                             |
| Admin → Accounts                       | `admin/AdminPage.tsx` `Users`         | `<table>` + detail row                          | 20 per page × 6  | **Grid** with search; Details opens a panel under it; Load more kept                                                                            |
| Admin → Health                         | `admin/AdminPage.tsx` `Health`        | key/value `<table>`                             | 4 checks × 2     | **Grid** (check, status)                                                                                                                        |
| Admin → Feedback rewards               | `admin/FeedbackRewards.tsx`           | `<table>` + detail row                          | n × 6            | **Grid** with search; status filter buttons kept; Read opens the award panel under it                                                           |
| Admin → Model comparison               | `admin/ModelLab.tsx` `RunView`        | `<table>` prompts × setups, totals in `<tfoot>` | prompts × setups | **Grid** (prompt pinned, a column per setup with Play/Code/score) and a **new totals grid** (one row per setup, sortable by score, cost, speed) |
| Admin → Admins                         | `admin/AdminPage.tsx` `Admins`        | list                                            | 1–5 × 2          | **Grid** (email, role, Remove)                                                                                                                  |
| Admin → Moderation → open reports      | `admin/AdminPage.tsx` `Moderation`    | list                                            | ≤50 × 5          | **Grid** (tool link, publisher, reason, when, reporter, Dismiss/Unpublish)                                                                      |
| Admin → Moderation → published tools   | `admin/AdminPage.tsx` `Moderation`    | list                                            | ≤200 × 4         | **Grid** with search (title link, publisher, version, updated, Warn/Ban/Unpublish)                                                              |
| Admin → Moderation → warned/banned     | `admin/AdminPage.tsx` `Moderation`    | list                                            | n × 5            | **Grid** (name, status, when, by, note, Lift)                                                                                                   |
| Admin → Services                       | `admin/AdminPage.tsx` `Services`      | grouped list + filter box                       | ~30 × 5          | **Grid** (group, service, used for, links, status); its search replaces the filter box                                                          |
| Settings → Billing → Activity          | `app/Credits.tsx`                     | `<table>`                                       | n × 3            | **Grid** (date, what, credits); lazy, so Settings without history never loads it                                                                |

### Staying as they are

| Where                                                         | File                                   | Why                                                                                                                                                                                                                                                                    |
| ------------------------------------------------------------- | -------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Admin → Usage stat tiles                                      | `AdminPage.tsx` `Usage`                | 14 headline counts, each its own Firestore count; tiles read at a glance and there's nothing to sort                                                                                                                                                                   |
| Admin → Change log                                            | `admin/Changelog.tsx`                  | A reading feed grouped by day with expandable commit bodies and New badges; a grid would flatten it                                                                                                                                                                    |
| Admin → Feature flags                                         | `AdminPage.tsx` `FlagsSection`         | A form of on/off switches with long explanations, not data                                                                                                                                                                                                             |
| Admin → Announcement, Feedback banner, Ask AI, New comparison | various                                | Forms and chat                                                                                                                                                                                                                                                         |
| Admin → Advertising                                           | `admin/AdvertisingPanel.tsx`           | A hand-written snapshot (three tiles and prose issues), not rows                                                                                                                                                                                                       |
| Workshop → model guide effort list                            | `workshop/ModelGuide.tsx` `<dl>`       | Three definitions in a pop-up                                                                                                                                                                                                                                          |
| Intonation Long Tones note map                                | `templates/intonation-long-tones.html` | A 4-column live readout of a few notes inside a sandboxed single-file tool. Loading a ~300 kB library into the tool frame (the sandbox CSP and the one-file template model) for a handful of rows isn't sensible. No other template or SDK component has a data table. |

## Tests

- `ui/data-grid.test.ts` (vitest): which columns hide at a width, the phone pin, theme params use only
  design tokens.
- `admin/admin-grids.test.ts` (vitest): the row builders (analytics totals and shares, by-day rows,
  bench totals, reward filters).
- `tests/e2e/admin-grids.spec.ts`: the dev-only `/dev/grids` page renders each admin grid with fixture data
  (Admin needs a staff sign-in the e2e suite doesn't have): sorting, links, action buttons, the Read panel,
  no sideways page scroll at 375 px, dark theme. `models.spec.ts` updated for the bench grid.

## Bundle (`vite build`, before → after)

| Chunk                               | Before                  | After                                                              |
| ----------------------------------- | ----------------------- | ------------------------------------------------------------------ |
| `index` (first visit, public pages) | 657.05 kB (206.10 gzip) | 657.11 kB (206.11 gzip): only the tiny `DataGrid` loader reference |
| `index.css`                         | 50.14 kB                | 50.87 kB (the `.data-grid` frame)                                  |
| `AdminPage`                         | 85.99 kB                | 88.09 kB                                                           |
| `Credits` (billing panel)           | 13.04 kB                | 13.03 kB                                                           |
| `DataGrid` (lazy loader)            | –                       | 0.69 kB                                                            |
| `DataGridImpl` (AG Grid + theme)    | –                       | 856 kB (240 gzip), loaded only when a grid is on screen            |

AG Grid's core is most of that chunk even with only ten modules registered; it's the price of the library,
paid only by Admin and by Settings when there is billing history.

## Checked

- vitest (whole suite) and the Worker tests pass; typecheck clean.
- `tests/e2e/admin-grids.spec.ts` at 375 px and 1280 px, light and dark: no sideways page scroll, grid
  background = `--surface`, hidden columns and pinned first column on phones; screenshots looked at.
- Not checked: the real Admin page signed in (needs a staff account), the billing history with real
  ledger rows, a real phone.
