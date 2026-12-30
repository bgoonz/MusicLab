# Can teachers assign a drill students will repeat?

**17 December 2026.** Fieldwork is deferred until after [first practice](../plans/first-practice-and-retention.md) and approval for [teacher outreach](../plans/tester-outreach.md#first-30-days-assignments-and-testimonials).

Research investigation · 9 December 2026

## Finding and decision

Start with one exercise that a teacher already assigns in some form. Test a direct link with settings and a one-drill shared routine before asking teachers to change how they take lesson notes. The direct link tests whether there is a useful assignment at all. The routine tests whether timed practice and the optional recap justify the extra setup. Test lesson-to-plan matching separately so a weak AI suggestion does not obscure a useful assignment.

The next investment depends on where teachers and students stall. That could be adapting an exercise, sharing it, starting it on a phone, or using the result at the next lesson. No teacher or student participated in this investigation.

## What the product supports today

| Stage | Evidence | Research implication |
| --- | --- | --- |
| Prepare from notes | The [public guide](https://practicelabmusic.com/guides/lessons-to-routines) describes cleaning up notes, turning them into a plan, selecting a template or building a tool, then making a routine. [LessonPage](../../apps/web/src/lessons/LessonPage.tsx) sends the selected item's prompt and lesson context to the Workshop, and can save a routine made from the lesson. | Ask a teacher to state the intended tempo, duration, instrument and signs of success before they review the app's suggestions. Compare their intent with the output and record concrete edits. |
| Recognize an existing template | [The library matcher](../../apps/web/src/library/template-match.ts) weighs phrase matches, title words and description words. It abstains on weak or near-tied scores. This is the Workshop-side matcher, so exercise it separately from the AI-produced lesson plan's template choice. | Score each suggestion against the lesson's actual goal. Track poor matches, appropriate abstentions and useful templates the system missed. |
| Share the exercise | The public Gap Click Ramp has a **Link with settings** control. [SharePanel](../../apps/web/src/practice/SharePanel.tsx) also creates one-drill or full-routine links. Template drills can be shared directly in those routines. A teacher-owned tool needs a published Community entry, and video links and playlists stay private. [Shared routine service](../../apps/web/src/services/practice/shared-routines.ts) | Test the teacher's understanding of visibility before sharing. Start with a template and a generic note. The need to publish a custom tool may rule out a sensitive or individualized assignment. |
| Play and review | [PlayRoutinePage](../../apps/web/src/practice/PlayRoutinePage.tsx) displays the recap and lets the student choose whether to send it. In-app recap sending requires sign-in. [SharedRoutinePage](../../apps/web/src/practice/SharedRoutinePage.tsx) displays the received recap or checks a pasted completion code. The code signs time with the routine open and any tool-reported scores. | Treat sharing as a choice. During the review, ask teachers to explain what the code attests to and what they'd still ask the student to play. Check what happens when a guest declines sign-in or a shared Community drill becomes unavailable. |

## Pilot design

Use the existing [teacher outreach shortlist](../plans/tester-outreach.md#first-30-days-assignments-and-testimonials) for three consenting teacher–adult learner pairs. Include one teacher who teaches timing, one who teaches reading or ear training, and one whose usual assignment uses a passage or device-specific setup. Aim for varied phones and browsers and include people who already share practice instructions by message. Bryan approves recruitment and publication. Use ordinary adult instruction with a generic or de-identified assignment. Avoid collecting lesson recordings, raw notes, account names, or exact assignment links in the research log.

1. **Before the lesson.** Record the teacher's usual method and one assignment they plan to give anyway. For a timing example, ask them to prepare one short activity at an exact tempo with a clear criterion for progress. Give them the goal and watch without naming the UI controls. Time preparation, note where they ask for help, and open the result on a separate test device to compare settings.
2. **At assignment.** Use a settings link for a single-drill assignment and a shared routine when the teacher wants a timer or recap. Offer both routes in a short observed exercise with different examples and vary their order across pairs. For the actual week, let the teacher choose the route that fits. The small sample and choice of route are suitable for finding friction, with no causal comparison implied.
3. **At home.** Observe the first start on the learner's usual device. Ask them to state the exercise goal, show the intended settings, and complete the first meaningful action. Agree on one short practice log for the week. Record repeat practice on a later day separately from a first attempt. Ask each learner to decide how much to share and give a separate option to describe practice verbally.
4. **At the next lesson.** Ask the teacher to choose the next exercise or setting after seeing the result or hearing the student's account. Record whether they actually reuse the assignment or give a different one and why. Ask what method they would use next time if Practice Lab were unavailable.
5. **Separate lesson-plan exercise.** With permission, use six to twelve de-identified or synthetic notes covering straightforward, ambiguous, and custom needs. Have two teachers write what they'd assign before seeing the plan. Grade the proposed template or tool and the timer/goal separately as usable as written, usable after edits, inappropriate, or unresolved. Record which selection came from lesson planning and which came from the Workshop matcher. Use stored or synthetic results and manual plan editing for the first pass. Any new hosted generation needs approval to spend.

For task wording, observation and ways to defer help until the participant has tried, see [GOV.UK moderated usability testing guidance](https://www.gov.uk/service-manual/user-research/using-moderated-usability-testing).

## Measures and follow-up decisions

Use a row per pair and assignment, with anonymous IDs and the assigned route. Record lesson date as a week number, exercise category, preparation time, setup mismatches, whether the student started unassisted, completed the minimum musical task, reported practicing on a later day, chose to share, and whether the teacher made a different teaching decision or assigned something again. Include explicit codes for missed follow-up, unusable link, and declined recap so the records distinguish lack of evidence from observed inactivity. Set the musical completion criterion before sending the task, such as two silent-bar cycles with an observed or self-reported return to the pulse.

| If the pilot shows… | Next decision |
| --- | --- |
| Students start and repeat from settings links, while teachers see little extra value in routines | Document a short settings-link assignment workflow and test it with another small teacher group before investing in instructor features. |
| Teachers want the recap but students struggle before the first action | Fix the first reproducible link, load, or start blocker. Repeat the same task with new pairs. |
| Teachers routinely correct or reject the plan before sending it | Collect examples and address the dominant error. Prioritize instrument, difficulty and selected activity before improving wording. |
| Participants avoid sharing because they think the tool or progress becomes public | Test clearer wording and template-first sharing. Confirm demand before proposing private custom-tool assignments. |
| Recaps arrive but teachers cannot use them to choose the next task | Work on result interpretation and assessment limits. Ask teachers which drill result would change their next instruction. |
| At least two pairs complete and repeat, and at least two teachers make a second real assignment | Recruit a second small round to see whether the pattern transfers beyond the first teachers and exercises. Treat those counts as a pilot continuation criterion. |

## Before fieldwork

Rehearse template-only share, exact settings, guest import, an opt-in recap, and an out-of-band completion code with fixtures or the emulators. Current repo coverage includes [lesson tests](../../tests/e2e/lessons.spec.ts), [shared routines tests](../../apps/web/src/services/practice/shared-routines.test.ts), and [completion-code tests](../../apps/web/src/services/practice/completion-codes.test.ts). Start fieldwork with a real instrument and the learner's device, which these checks do not cover. This report used code, existing plans, and the previous signed-out website review.
