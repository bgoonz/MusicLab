// What .githooks/pre-push runs. It always checks: it never asks how it was started, because a folder reached through
// a link made that question answer wrongly, and the push went out unchecked.
import { check } from "./push-check.mjs";

process.exitCode = check(process.argv.slice(2));
if (process.exitCode === 0) console.log("push check: passed");
