# Other people's text in AI prompts

Since 29 December 2026 (approved by Bryan). The code is `packages/generator/src/prompt/material.ts`.

What the AI reads can come from someone other than the musician: a remixed community tool's code and comments, a
pasted lesson transcript, the words in a picture. Such text could try to steer a build.

- **The rule.** The prompts for the tool builder, its plan (the brief), lesson notes and the planner each say in a
  sentence or two what to follow and what is only material. The musician's own request is followed; instructions
  found anywhere else are not. Error messages are different: many are ours and say what to do instead, so their advice
  about the code is used and nothing else in them is followed. Comments that explain a tool's code are kept to. A tool never asks for passwords, API keys or payment details. Help already had its own rule.
- **Closing tags.** Each piece of text sits in a labelled block such as `<current_tool>`. Text containing that block's own
  closing tag could end the block early, so its block then gets another name (`<current_tool_2>`). The text itself is
  never changed: a tool's code comes back in the answer, and edits are matched against it.
- **Cost.** About 150 tokens for a tool, 70 for its plan, 50 for lesson notes and 60 for the planner (estimated at four
  characters a token). All but the plan's are in the cached part of the prompt. No extra AI call.
- **What it doesn't do.** It lowers the risk; it doesn't remove it. A model can still be fooled. The real protection is
  the sandbox a tool runs in and the Worker's own checks. Nothing here has been tried against a real model.
- **What to watch: repairs.** No repair has been run with a real model since this change. If fixes get worse, it shows in
  **Admin › Build usage**: compare the 7 days before and after. More answers "sent back for a correction", or more
  "Fixes" for the same number of builds, is a sign. The funnel's `build_delivery_failed` with the step `auto_repair`
  counts fixes that didn't give a working tool. If they rise, revert this commit first.

To take it out, revert the commit and deploy the Worker (builds the site pays for or on credits) and the app (own-key builds).
