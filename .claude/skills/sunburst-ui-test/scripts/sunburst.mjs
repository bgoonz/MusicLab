#!/usr/bin/env node
// Two commands for the sunburst-ui-test skill:
//   shoot  <url> <out.png> [--width 1440] [--height 900] [--full]
//          Screenshots a page with Playwright's Chromium.
//   apply  --image <in.png> --suggestions <suggestions.md> --out <out.png> [--model <id>]
//          Sends the screenshot and the suggestions to an image model on OpenRouter
//          and saves the image it returns.
// The OpenRouter key comes from OPENROUTER_API_KEY, or from .env.local / .env in the
// current folder. The model comes from --model, else SUNBURST_MODEL, else DEFAULT_MODEL.

import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { dirname, extname, resolve } from "node:path";

const DEFAULT_MODEL = "openai/gpt-image-2.5-sunburst";

function parseArgs(argv) {
  const positional = [];
  const flags = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith("--")) {
      const key = a.slice(2);
      const next = argv[i + 1];
      if (next === undefined || next.startsWith("--")) flags[key] = true;
      else { flags[key] = next; i++; }
    } else positional.push(a);
  }
  return { positional, flags };
}

function readEnvFile(path) {
  if (!existsSync(path)) return {};
  const out = {};
  for (const line of readFileSync(path, "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && m[2] !== "") out[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
  return out;
}

function env(name) {
  if (process.env[name]) return process.env[name];
  for (const f of [".env.local", ".env"]) {
    const v = readEnvFile(resolve(f))[name];
    if (v) return v;
  }
  return undefined;
}

function ensureDir(file) {
  mkdirSync(dirname(resolve(file)), { recursive: true });
}

async function shoot({ positional, flags }) {
  const [url, out] = positional;
  if (!url || !out) throw new Error("usage: shoot <url> <out.png> [--width N] [--height N] [--full]");
  const { chromium } = await import("playwright");
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({
      viewport: { width: Number(flags.width ?? 1440), height: Number(flags.height ?? 900) },
      deviceScaleFactor: 1,
    });
    await page.goto(url, { waitUntil: "networkidle", timeout: 45_000 });
    await page.waitForTimeout(Number(flags.settle ?? 800)); // let fonts and transitions finish
    ensureDir(out);
    await page.screenshot({ path: out, fullPage: Boolean(flags.full) });
    console.log(`saved ${resolve(out)}`);
  } finally {
    await browser.close();
  }
}

function buildPrompt(suggestions) {
  return [
    "This is a screenshot of one page of a web app. Redraw the same page with the UI changes listed below applied.",
    "Keep everything the list does not mention as it is: the same content, text, data, layout, brand and overall style.",
    "Keep the same aspect ratio and keep text legible and spelled exactly as in the screenshot, unless a change says otherwise.",
    "Output a single image of the improved page, as a realistic UI screenshot (not a sketch or a device mockup).",
    "",
    "UI changes to apply:",
    suggestions.trim(),
  ].join("\n");
}

function mimeFor(path) {
  const ext = extname(path).toLowerCase();
  return ext === ".jpg" || ext === ".jpeg" ? "image/jpeg" : ext === ".webp" ? "image/webp" : "image/png";
}

async function apply({ flags }) {
  const image = flags.image, suggestionsPath = flags.suggestions, out = flags.out;
  if (!image || !suggestionsPath || !out) {
    throw new Error("usage: apply --image <in.png> --suggestions <file.md> --out <out.png> [--model id]");
  }
  const key = env("OPENROUTER_API_KEY");
  if (!key) throw new Error("No OPENROUTER_API_KEY in the environment, .env.local or .env");
  const model = flags.model || env("SUNBURST_MODEL") || DEFAULT_MODEL;
  // Image-only models (Sunburst) go through /images; chat models that can also draw
  // (Gemini image, GPT-5 Image) go through chat/completions with --endpoint chat.
  const endpoint = flags.endpoint === "chat" ? "chat" : "images";

  const dataUrl = `data:${mimeFor(image)};base64,${readFileSync(image).toString("base64")}`;
  const prompt = buildPrompt(readFileSync(suggestionsPath, "utf8"));
  const imagePart = { type: "image_url", image_url: { url: dataUrl } };

  const request = endpoint === "images"
    ? {
        url: "https://openrouter.ai/api/v1/images",
        body: {
          model,
          prompt,
          input_references: [imagePart],
          aspect_ratio: flags.aspect ?? "auto",
          quality: flags.quality ?? "high",
          output_format: "png",
          n: 1,
        },
      }
    : {
        url: "https://openrouter.ai/api/v1/chat/completions",
        body: {
          model,
          modalities: String(flags.modalities ?? "image,text").split(","),
          messages: [{ role: "user", content: [{ type: "text", text: prompt }, imagePart] }],
        },
      };

  console.log(`model: ${model} (${endpoint} endpoint)`);
  const res = await fetch(request.url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      "X-Title": "sunburst-ui-test",
    },
    body: JSON.stringify(request.body),
  });

  const body = await res.text();
  if (!res.ok) throw new Error(`OpenRouter ${res.status}: ${body.slice(0, 2000)}`);
  const json = JSON.parse(body);

  // Normalise both response shapes to a list of data: or http(s) URLs.
  let urls;
  if (endpoint === "images") {
    urls = (json.data ?? []).map((d) =>
      d.b64_json ? `data:image/png;base64,${d.b64_json}` : d.url ?? "");
    if (json.data?.[0]?.revised_prompt) console.log(`revised prompt: ${json.data[0].revised_prompt}`);
  } else {
    const msg = json.choices?.[0]?.message ?? {};
    if (msg.content) console.log(`model said: ${typeof msg.content === "string" ? msg.content : JSON.stringify(msg.content)}`);
    urls = (msg.images ?? []).map((img) => img.image_url?.url ?? img.url ?? "");
  }
  if (!urls.length) throw new Error(`No image came back. Raw response: ${body.slice(0, 2000)}`);

  ensureDir(out);
  for (const [i, url] of urls.entries()) {
    const target = i === 0 ? out : out.replace(/(\.\w+)?$/, `-${i + 1}$1`);
    const m = url.match(/^data:image\/\w+;base64,(.+)$/s);
    if (m) writeFileSync(target, Buffer.from(m[1], "base64"));
    else if (/^https?:/.test(url)) writeFileSync(target, Buffer.from(await (await fetch(url)).arrayBuffer()));
    else { console.log(`image ${i + 1} has no usable url: ${url.slice(0, 200)}`); continue; }
    console.log(`saved ${resolve(target)}`);
  }
  if (json.usage) console.log(`usage: ${JSON.stringify(json.usage)}`);
}

const [cmd, ...rest] = process.argv.slice(2);
const args = parseArgs(rest);
try {
  if (cmd === "shoot") await shoot(args);
  else if (cmd === "apply") await apply(args);
  else throw new Error("commands: shoot, apply");
} catch (err) {
  console.error(String(err?.message ?? err));
  process.exit(1);
}
