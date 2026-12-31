# Routine editor cleanup and lesson context in routine mode

Planned 6 December 2026. Not started.

## 1. Clean up the routine editor (`apps/web/src/practice/RoutinePage.tsx`, `SharePanel.tsx`, `SettingsForm.tsx`)

**Header**

- Show the title as a heading you click to edit, not a large text box that is always open.
- Keep **Start** as the main button. Move **Delete** into a "⋯" menu, where it asks before deleting.
- Add "From lesson: <lesson title>" as a link under the title when the routine has a `lessonId`.

**Share panel**

- Cut the long paragraph to one line: "Students get a copy with each drill's settings, minutes and goal. Your
  videos stay private." Put the details about completion codes and community tools behind "How sharing works".
- Stack the fields: **Share** (the dropdown) on its own row, then **Note for your student** as a full-width
  text box with its label above it. Today the label sits beside the dropdown and the box is tiny.
- Put **Create a link** and **Close** together at the bottom. Show the panel as a lighter panel or a popup,
  not the heavy blue box.

**Drill cards**

- Give each card a subtitle: the lesson item's title or the start of its goal. Two cards both called
  "Chord Play-Along" look identical today.
- Make **Goal** a text box that grows with the text. Goals are cut off now.
- Replace the grey "Open with these settings" box with one line: "Settings: last used · Change".
- Make the controls quieter:
  - minutes as a smaller field
  - ↑ ↓ grouped together, with the arrow that does nothing at the end of the list hidden instead of greyed out
  - Remove as a small icon or a "⋯" menu item instead of a red outlined button
- Check at 375 px wide.

## 2. Show the lesson in routine mode

**Today:** a routine keeps `lessonId`, but a drill doesn't remember which lesson plan item it came from.
`routineFromLesson` (`services/practice/routines/routines.ts`) makes the goal from the item's title and details, cut to 300
characters. The play page (`PlayRoutinePage.tsx`) shows only that goal.

**Change**

1. **Remember the source.** Add `lessonItemId?: string` to `Drill`, set from `item.id` in `routineFromLesson`.
2. **Find the matching part of the notes.** The AI cleanup (`packages/generator/src/assistants/lesson.ts`, schema in
   `packages/protocol/src/ai/lesson.ts`) also returns a short passage from the cleaned-up notes for each plan
   item, up to about 400 characters (`PlanItem.notesExcerpt`). Lessons cleaned up before this change have no
   passage. For those, show the item's full details and a link to the lesson notes at the closest heading.
3. **Show it in the play page.** Add a "From your lesson" panel above or beside the tool, open by default and
   collapsible. It shows:
   - the lesson title and date
   - the item's title and full details (not the cut-off goal)
   - the notes passage
   - "Open full lesson"

   Load the lesson by `routine.lessonId` when the page opens. In full screen, add a "Lesson" button to the
   tool bar (`sandbox/tool-view/tool-bar.tsx`) that opens the panel.

4. **If the lesson is gone:** keep a copy of the item's title, details and passage on the drill when the
   routine is made, and show that copy if the lesson was deleted.
5. **Keep it private when sharing:** shared copies leave the lesson context out unless the teacher ticks
   "Include lesson notes" in the share panel.

**Tests**

- Unit test: `routineFromLesson` keeps `lessonItemId` and the copy.
- Unit test: the lesson schema accepts `notesExcerpt`.
- Browser test: play a routine made from a lesson and check that the panel shows that item's passage. Check
  it in full screen too.
