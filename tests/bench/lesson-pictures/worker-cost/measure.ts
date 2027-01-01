/**
 * What one large picture costs a Worker in processor time, in Cloudflare's local runtime (Linux only, about 20 s):
 *   npx tsx tests/bench/lesson-pictures/worker-cost/measure.ts
 * The time Linux counts for the runtime's process, as docs/features/app/feedback-pictures.md measured it. The runtime's own
 * work is in it, so compare the lines with each other and with the feedback form's, not with Cloudflare's limit.
 */
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import {
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { build } from "vite";
import { rightAnswer } from "../files";

const HERE = import.meta.dirname;
const ROOT = join(HERE, "../../../..");
const REQUESTS = 40;
const STARTS = 3;

/** workerd comes with wrangler, so it is found from there. */
function runtime() {
  const from = (file: string, name: string) =>
    createRequire(file).resolve(`${name}/package.json`);
  const wrangler = from(join(ROOT, "apps/worker/package.json"), "wrangler");
  const workerd = from(from(wrangler, "miniflare"), "workerd");
  return createRequire(workerd).resolve(
    `@cloudflare/workerd-linux-${process.arch === "x64" ? "64" : "arm64"}/bin/workerd`,
  );
}

/** A picture's worth of bytes: only the start has to be a JPEG's. */
const jpeg = (size: number) =>
  Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), randomBytes(size - 3)]);
const dataUrl = (bytes: Buffer) =>
  `data:image/jpeg;base64,${bytes.toString("base64")}`;
const json = (value: unknown) => Buffer.from(JSON.stringify(value));

const small = dataUrl(jpeg(164_900));
const [large, half, tiny] = [900_000, 450_000, 1_000].map(jpeg) as [
  Buffer,
  Buffer,
  Buffer,
];
const WAYS: [string, string, Buffer][] = [
  ["Nothing at all", "/nothing", json({})],
  [
    "Feedback's three pictures, 660,000 characters",
    "/feedback",
    json({ pictures: [small, small, small] }),
  ],
  ["900 KB as JSON, passed on", "/json", json({ picture: dataUrl(large) })],
  ["900 KB as bytes, passed on", "/bytes", large],
  [
    "1 KB as JSON, read and checked",
    "/read-json",
    json({ picture: dataUrl(tiny) }),
  ],
  [
    "900 KB as JSON, read and checked",
    "/read-json",
    json({ picture: dataUrl(large) }),
  ],
  ["900 KB as bytes, read and checked", "/read-bytes", large],
  [
    "450 KB as JSON, read and checked",
    "/read-json",
    json({ picture: dataUrl(half) }),
  ],
  ["450 KB as bytes, read and checked", "/read-bytes", half],
];

// The stand-in for OpenRouter: about 3,000 tokens of answer, streamed four letters at a time.
const blocks = [
  "two-five-one",
  "six-grips",
  "three-licks",
  "two-scales",
].flatMap((name) => rightAnswer(name).reading.blocks);
const answer = JSON.stringify(
  { title: null, lessonDate: null, blocks },
  null,
  1,
);
const events = (answer.match(/[^]{1,4}/g) ?? []).map(
  (content) =>
    `data: ${JSON.stringify({ choices: [{ delta: { content } }] })}\n\n`,
);
events.push(
  `data: ${JSON.stringify({ choices: [{ delta: {}, finish_reason: "stop" }] })}\n\n`,
  "data: [DONE]\n\n",
);
const standIn = createServer((request, response) => {
  request.resume().on("end", () => {
    if (request.url === "/pass-on") return void response.end("ok");
    response.writeHead(200, { "content-type": "text/event-stream" });
    for (let i = 0; i < events.length; i += 25)
      response.write(events.slice(i, i + 25).join(""));
    response.end();
  });
});
await new Promise<void>((done) => standIn.listen(0, "127.0.0.1", done));
const standInPort = (standIn.address() as AddressInfo).port;

const folder = mkdtempSync(join(tmpdir(), "lesson-picture-worker-"));
try {
  await build({
    configFile: false,
    logLevel: "error",
    build: {
      ssr: join(HERE, "worker.ts"),
      outDir: folder,
      minify: false,
      rollupOptions: {
        output: { entryFileNames: "worker.js", codeSplitting: false },
      },
    },
    ssr: { target: "webworker", noExternal: true },
  });

  let port = 20_000 + (process.pid % 20_000);
  const start = async () => {
    port++;
    writeFileSync(
      join(folder, "config.capnp"),
      `using Workerd = import "/workerd/workerd.capnp";
const config :Workerd.Config = (
  services = [
    (name = "main", worker = (modules = [(name = "worker.js", esModule = embed "worker.js")],
      compatibilityDate = "2026-11-01", globalOutbound = "stand-in")),
    (name = "stand-in", external = (address = "127.0.0.1:${standInPort}", http = ())),
  ],
  sockets = [(name = "http", address = "127.0.0.1:${port}", http = (), service = "main")]
);`,
    );
    const child = spawn(runtime(), ["serve", join(folder, "config.capnp")], {
      // It says where it listens on every start.
      stdio: "ignore",
    });
    /** Processor time so far, all threads, in ms. */
    const used = () =>
      readdirSync(`/proc/${child.pid}/task`)
        .map((id) =>
          Number(
            readFileSync(
              `/proc/${child.pid}/task/${id}/schedstat`,
              "utf8",
            ).split(" ")[0],
          ),
        )
        .reduce((a, b) => a + b) / 1e6;
    const post = async (path: string, body: Buffer) => {
      const before = used();
      const response = await fetch(`http://127.0.0.1:${port}${path}`, {
        method: "POST",
        body: new Uint8Array(body),
      });
      const text = await response.text();
      if (!response.ok) throw new Error(`${path}: ${response.status} ${text}`);
      // What it still does after the answer belongs to the request too.
      await new Promise((done) => setTimeout(done, 15));
      return used() - before;
    };
    for (let tries = 0; ; tries++) {
      try {
        // A GET is answered "not found" and runs none of the code below.
        await fetch(`http://127.0.0.1:${port}/`);
        break;
      } catch (error) {
        if (tries > 100) throw error;
        await new Promise((done) => setTimeout(done, 50));
      }
    }
    const stop = () =>
      new Promise<void>((done) => {
        child.once("exit", () => done());
        child.kill();
      });
    return { post, stop };
  };

  const say = (times: number[]) => {
    const sorted = times.toSorted((a, b) => a - b);
    const ms = (n: number) => n.toFixed(1);
    return `${ms(sorted[Math.floor(sorted.length / 2)]!)} ms (${ms(sorted[0]!)}–${ms(sorted.at(-1)!)})`;
  };
  console.log(
    `The stand-in's answer: ${answer.length} letters in ${events.length} events.\n`,
  );
  console.log(
    `way | first request (${STARTS} starts) | later (${REQUESTS} requests)`,
  );
  for (const [name, path, body] of WAYS) {
    const first: number[] = [];
    const later: number[] = [];
    for (let i = 0; i < STARTS; i++) {
      const worker = await start();
      first.push(await worker.post(path, body));
      if (i === STARTS - 1) {
        for (let j = 0; j < 10; j++) await worker.post(path, body);
        for (let j = 0; j < REQUESTS; j++)
          later.push(await worker.post(path, body));
      }
      await worker.stop();
    }
    console.log(`${name} | ${say(first)} | ${say(later)}`);
  }
} finally {
  standIn.close();
  rmSync(folder, { recursive: true, force: true });
}
