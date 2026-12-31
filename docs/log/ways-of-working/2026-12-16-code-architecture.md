# Code architecture docs (16 December)

Rewrote [docs/code-architecture](../../code-architecture/README.md) against `main` `38a9f123`. The old chapters described the tree as of early December (a leftover root `app/` directory, 29 templates, no phone app, eleven D1 migrations). Nothing was deployed. Not committed.

**What a reader gets.** [Start here](../../code-architecture/00-start-here.md) follows one template and one AI build. The numbered chapters stay, so existing links keep working, and they now include the Worker routes, the phone shell, the offline sandbox, the five languages, and the current stores. New chapters: [phone app](../../code-architecture/14-phone-app.md), [languages](../../code-architecture/15-languages.md).

**Left alone.** `docs/README.md` (claimed by the agent-coordination session; it already points at this folder). Song Studio and My files, which are on other branches. The admin chat bundles `code-architecture/*.md` by glob, so the new files are included on the next Worker deploy.
