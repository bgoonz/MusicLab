// Loaded into the browser suite's Vite dev server through NODE_OPTIONS=--import (playwright.config.ts).
// 20 Dec: the dev server died mid-suite at 6 workers with Node 26's V8 abort "Lazy deopt after a fast API
// call with return value is unsupported" (Buffer.byteLength while sending a 1.7 MB module), and every test
// after it failed. Node refuses the V8 flag itself in NODE_OPTIONS, so this sets it as the process starts.
import { setFlagsFromString } from "node:v8";

setFlagsFromString("--no-turbo-fast-api-calls");
