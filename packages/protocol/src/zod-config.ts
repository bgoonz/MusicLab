import { z } from "zod";

// Zod otherwise probes `new Function` to compile faster validators. The sandbox's CSP forbids
// eval, and the probe would show tool authors a false "blocked" warning. Every schema module
// imports this file first, so the setting applies before any schema is built.
z.config({ jitless: true });
