# Workshop and AI generation

> **11 December 2026.** New tools starting easy, and "Add to my calendar", shipped (`165a495`). Still open: named build stages with Cancel, and Try another take.


Proposals for building and changing tools with AI, and the AI features around practice. Shipped so
far: the Workshop with validation and repair, versions, model and effort choice (medium by default),
your own OpenRouter key or hosted free and paid AI, build history at `/history` with retry, builds that
keep running across pages, AI lesson cleanup, the calendar planner, an AI publish-time check, and
No AI mode.

Sources: [roadmap](../../archive/records/roadmap.md) (R), [custom tool ideas](../../archive/ideation/custom-tool-ideas.md) (C),
[Apple design report](../../archive/ideation/reports/Apple%20intuitive%20design%20principles.md) (A),
[practice tools survey](../../archive/ideation/reports/Music%20practice%20tools%20survey.md) (S),
[admin and settings](../../archive/ideation/admin-and-settings.md) (AS). Status: **Open** unless marked.

## Before a build

- **Send prompts that match a template to the template** (A, fix 2): **shipped 3 December**
  (`library/templates/template-match.ts`). A local keyword match (no AI
  cost) against template names and descriptions while the musician types, with "Gap Click Ramp already
  does this. Open it" above Build and "Build my own anyway" beside it. Protects the free allowance.
- **Sign-in as the way in for building** (A, fix 1): **shipped 3 December** (`app/account/SignInCard.tsx`). Signed out, Build opens a short "Build your first
  tool" card with one Sign in button; "Use my own OpenRouter key" becomes a small link. Escape, ✕ and a
  click outside close it.
- **Musicians' words for AI choices** (A, fix 4): **shipped 3 December** (`ai.quality`). "Quality: Standard / Best (uses more credits)" in the
  Workshop; model names and effort only in Settings › AI for people with their own key.

## During and after a build

- **Named stages with Cancel** (A, bet 6): "Writing the tool", "Testing it", "Ready", and a "Your tool
  is ready" pill while browsing.
- **Restore a failed draft's partial output** (R backlog): needs the generator to stream partial text.
- **Try another take** (A, bet 5): rebuild one alternative version and keep whichever the musician
  prefers. Charged as a normal build, one at a time.

## What the generator makes

- **A safe start in every generated tool** (A, bet 2): the prompt-only slice (playable on the first press,
  a slow default, a guided-to-free setting) is item 1 of the [easy leftovers plan](../../archive/plans/code/easy-wins.md).
  Main knobs stay in [tool data and the bridge](../sdk/sdk-tool-data-and-host-bridge.md).
- **Teach the generator each new SDK capability:** every proposal in the SDK docs needs a line in the
  SDK reference's "What the SDK gives you" table and an example, since the reference is what the
  models read.
- **Generative music and coaching** (S; Suno, Hookpad's suggestions, Singing Carrots' coach chat): tools
  have no network, so any AI inside a tool would be a host-provided call (`lab.ai.ask`) charged to the
  musician's allowance. Not planned; note it if a tool idea needs it.

## Settings

- **Creation default at medium effort** (C): **shipped**.
- **Generation instructions and preferred instrument** (AS): **shipped** in Settings › AI.
