// Ask the OS for two unused loopback ports. Playwright refuses existing servers
// and verifies a per-run identifier after binding, closing the probe/start race.
import { createServer } from "node:net";
import { randomUUID } from "node:crypto";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { rmSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { useReleaseTools } from "../../machine/windows.mjs";

export async function ports(env = process.env) {
  const held = [];
  async function acquire(host, value) {
    const port = value === undefined ? 0 : Number(value);
    if (
      value !== undefined &&
      (!Number.isInteger(port) || port < 1024 || port > 65535)
    )
      throw Error("Invalid test port");
    const server = createServer();
    server.listen({ host, port, exclusive: true });
    await once(server, "listening");
    held.push(server);
    return String(server.address().port);
  }
  try {
    const app = await acquire("localhost", env.E2E_APP_PORT);
    const sandbox = await acquire("127.0.0.1", env.E2E_SANDBOX_PORT);
    return {
      E2E_APP_PORT: app,
      E2E_SANDBOX_PORT: sandbox,
      PL_E2E_ID: randomUUID(),
    };
  } finally {
    await Promise.all(
      held.map((server) => new Promise((resolve) => server.close(resolve))),
    );
  }
}

async function run(args) {
  const root = join(import.meta.dirname, "../../..");
  useReleaseTools(root);
  const pair = await ports();
  console.log(
    "Isolated browser run",
    pair.PL_E2E_ID,
    "ports",
    pair.E2E_APP_PORT,
    pair.E2E_SANDBOX_PORT,
  );
  const child = spawn("pnpm", ["exec", "playwright", "test", ...args], {
    cwd: root,
    stdio: "inherit",
    env: { ...process.env, ...pair },
  });
  for (const sig of ["SIGTERM", "SIGINT"])
    process.once(sig, () => child.kill(sig));
  try {
    const [code] = await once(child, "close");
    return code ?? 1;
  } finally {
    for (const path of [
      join(root, "apps/sandbox", "dist-e2e-" + pair.PL_E2E_ID),
      join(root, "apps/web/node_modules/.vite-e2e-" + pair.PL_E2E_ID),
    ])
      rmSync(path, { recursive: true, force: true });
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  process.exitCode = await run(process.argv.slice(2));
