// The cloud machine's scripts (scripts/cloud/, docs/cloud-sessions.md), run against stand-in tools: nothing
// is downloaded or installed, and only a temporary folder is written.
import { spawnSync } from "node:child_process";
import {
  chmodSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readlinkSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

const root = join(import.meta.dirname, "..");
const read = (file: string) => readFileSync(join(root, file), "utf8");
const setup = read("scripts/cloud/setup.sh");
const made: string[] = [];
afterEach(() => {
  for (const d of made.splice(0)) rmSync(d, { recursive: true, force: true });
});

/** A folder of stand-in commands put first on PATH; each logs its name and arguments. */
function machine(tools: Record<string, string>) {
  const dir = mkdtempSync(join(tmpdir(), "pl-cloud-"));
  made.push(dir);
  const bin = join(dir, "bin");
  for (const d of [
    bin,
    join(dir, "opt"),
    join(dir, "links"),
    join(dir, "home"),
  ])
    mkdirSync(d);
  for (const [name, body] of Object.entries(tools)) {
    writeFileSync(
      join(bin, name),
      `#!/bin/sh\necho "${name} $*" >> "${dir}/calls"\n${body}\n`,
    );
    chmodSync(join(bin, name), 0o755);
  }
  const run = (script: string, env: Record<string, string> = {}) => {
    const r = spawnSync("bash", [script], {
      encoding: "utf8",
      env: {
        PATH: `${bin}:/usr/bin:/bin`,
        HOME: join(dir, "home"),
        TMPDIR: dir,
        PL_CLOUD_OPT: join(dir, "opt"),
        PL_CLOUD_BIN: join(dir, "links"),
        ...env,
      },
    });
    return { code: r.status, out: r.stdout + r.stderr };
  };
  const calls = () =>
    existsSync(join(dir, "calls"))
      ? readFileSync(join(dir, "calls"), "utf8")
      : "";
  return { dir, bin, run, calls };
}

describe("scripts/cloud/setup.sh", () => {
  const tools = {
    uname: "echo Linux",
    node: "echo v26.0.0",
    npm: "exit 0",
    npx: "exit 0",
    timeout: 'shift; exec "$@"',
    // Reads its input as the real one does: leaving at once breaks the pipe under setup.sh's grep, which then
    // counts as a wrong checksum (nearly every time on GitHub's Linux, never on the Mac).
    sha256sum: "cat > /dev/null",
    // The checksum list first, then the archive: write whatever -o names.
    curl: 'for a in "$@"; do out=$a; done; echo "abc  node-v26.0.0-linux-x64.tar.xz" > "$out"',
    // Unpacks a Node with the tools setup.sh links.
    tar: 'mkdir -p "$4/bin"; for t in node npm npx pnpm; do printf "#!/bin/sh\\necho v26.0.0\\n" > "$4/bin/$t"; chmod +x "$4/bin/$t"; done',
  };

  it("uses the repository's own versions, fits the box, and holds no key", () => {
    expect(setup).toContain(`NODE_MAJOR=${read(".nvmrc").trim()} `);
    expect(`pnpm@${/PNPM_VERSION=(\S+)/.exec(setup)?.[1]}`).toBe(
      JSON.parse(read("package.json")).packageManager,
    );
    expect(read("pnpm-lock.yaml")).toContain(
      `playwright@${/PLAYWRIGHT_VERSION=(\S+)/.exec(setup)?.[1]}:`,
    );
    expect(Buffer.byteLength(setup)).toBeLessThan(64 * 1024);
    expect(setup).not.toMatch(/(API_KEY|TOKEN|SECRET)=/);
  });

  it("installs Node, pnpm, the notes and the browsers", () => {
    const m = machine(tools);
    const r = m.run(join(root, "scripts/cloud/setup.sh"));
    expect(r.code, r.out).toBe(0);
    const links = join(m.dir, "links");
    expect(readlinkSync(join(links, "node"))).toBe(
      join(m.dir, "opt/node26/bin/node"),
    );
    expect(readlinkSync(join(links, "pnpm"))).toBe(
      join(m.dir, "opt/node26/bin/pnpm"),
    );
    // The machine's older node is replaced where it was found, too.
    expect(readlinkSync(join(m.bin, "node"))).toBe(
      join(m.dir, "opt/node26/bin/node"),
    );
    expect(
      readFileSync(join(m.dir, "home/.claude/CLAUDE.md"), "utf8"),
    ).toContain("scripts/cloud/ready.sh");
  });

  it("stops clearly when Node can't be fetched or its checksum is wrong", () => {
    for (const broken of [{ curl: "exit 22" }, { sha256sum: "exit 1" }]) {
      const r = machine({ ...tools, ...broken }).run(
        join(root, "scripts/cloud/setup.sh"),
      );
      expect(r.code).toBe(1);
      expect(r.out).toContain("FAILED: could not install Node 26");
    }
  });

  it("only warns, naming the domains, when the browsers can't be fetched", () => {
    const r = machine({ ...tools, timeout: "exit 1" }).run(
      join(root, "scripts/cloud/setup.sh"),
    );
    expect(r.code, r.out).toBe(0);
    expect(r.out).toContain("WARNING: no test browsers");
    expect(r.out).toContain("cdn.playwright.dev");
  });

  it("runs a second time without breaking the Node it installed", () => {
    const m = machine(tools);
    const node26 = join(m.dir, "opt/node26/bin");
    const again = { PATH: `${node26}:${m.bin}:/usr/bin:/bin` };
    m.run(join(root, "scripts/cloud/setup.sh"));
    const r = m.run(join(root, "scripts/cloud/setup.sh"), again);
    expect(r.code, r.out).toBe(0);
    expect(lstatSync(join(node26, "node")).isSymbolicLink()).toBe(false);
  });

  it("refuses to run on the Mac", () => {
    const m = machine({ ...tools, uname: "echo Darwin" });
    expect(m.run(join(root, "scripts/cloud/setup.sh")).code).toBe(1);
    expect(m.calls()).not.toContain("curl");
  });
});

describe("scripts/cloud/ready.sh", () => {
  const tools = {
    node: "echo 26",
    pnpm: "exit 0",
    git: "echo false",
    java: "exit 0",
  };
  const ready = join(root, "scripts/cloud/ready.sh");

  it("does nothing outside the cloud", () => {
    const m = machine(tools);
    expect(m.run(ready).code).toBe(0);
    expect(m.calls()).toBe("");
  });

  it("installs the packages and turns the git guards on", () => {
    const m = machine(tools);
    const r = m.run(ready, {
      CLAUDE_CODE_REMOTE: "true",
      PRACTICE_LAB_HEAVY_HELD: "1",
    });
    expect(r.code, r.out).toBe(0);
    expect(m.calls()).toContain("pnpm install --frozen-lockfile");
    expect(m.calls()).toContain("git config core.hooksPath .githooks");
    expect(r.out).toContain("no env files here, on purpose");
  });

  it("fails on the wrong Node, before installing anything", () => {
    const m = machine({ ...tools, node: "echo 22" });
    const r = m.run(ready, { CLAUDE_CODE_REMOTE: "true" });
    expect(r.code).toBe(1);
    expect(r.out).toContain("Node is 22, this repository uses 26");
    expect(m.calls()).not.toContain("pnpm");
  });

  it("says what is missing and carries on", () => {
    const m = machine({
      ...tools,
      pnpm: 'case "$1" in exec) exit 1 ;; esac',
      java: "exit 1",
    });
    const r = m.run(ready, { CLAUDE_CODE_REMOTE: "true" });
    expect(r.code, r.out).toBe(0);
    for (const s of [
      "no test browsers",
      "no Java",
      "PRACTICE_LAB_HEAVY_HELD=1",
    ])
      expect(r.out).toContain(s);
  });
});

describe(".githooks/pre-push", () => {
  const push = (ref: string, env: Record<string, string>) =>
    spawnSync("sh", [join(root, ".githooks/pre-push")], {
      input: `refs/heads/x abc ${ref} def\n`,
      encoding: "utf8",
      env: { PATH: "/usr/bin:/bin", ...env },
    }).status;

  it("lets a cloud session push only claude/ branches, and leaves other computers alone", () => {
    const cloud = { CLAUDE_CODE_REMOTE: "true" };
    expect(push("refs/heads/claude/tuner", cloud)).toBe(0);
    for (const ref of ["refs/heads/main", "refs/heads/claude/", "refs/tags/v1"])
      expect(push(ref, cloud), ref).toBe(1);
    expect(push("refs/heads/main", {})).toBe(0);
  });
});
