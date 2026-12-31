# Plan: "Ask about this page" (a help chat behind the ?)

[Completed work](../../archive/plans/website/page-help-chat.md)

The help chat is deployed behind the `help` flag. Before enabling it:

1. Try the feature with staff accounts on the live site. Check a real answer, its Show me targets, and the admin grid.
2. Measure the cost per question and confirm the credits wording.
3. Get approval for `PAGE_HELP_PRIVACY_DRAFT` in `apps/web/src/legal/messages.ts`, then add the approved sentence to the policy.
4. Turn on the flag from the admin page.
