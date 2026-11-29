import { parseToolFile, type Tool } from "@practice-lab/protocol";

export interface Example {
  file: string;
  source: string;
  tool: Tool | null;
}

const files = import.meta.glob<string>("./examples/*.html", { query: "?raw", import: "default", eager: true });
const ORDER = ["gap-click-ramp", "interval-ear", "note-reader", "groove-pads", "fretboard-finder"];

export const EXAMPLES: Example[] = Object.entries(files)
  .map(([path, source]) => {
    const file = path.replace(/^.*\/|\.html$/g, "");
    let tool: Tool | null = null;
    try {
      tool = parseToolFile(source);
    } catch (error) {
      console.error(`Example ${file} is invalid:`, error);
    }
    return { file, source, tool };
  })
  .sort((a, b) => (ORDER.indexOf(a.file) + 1 || 99) - (ORDER.indexOf(b.file) + 1 || 99));
