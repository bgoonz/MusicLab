import { type Tool } from "@practice-lab/protocol";
import { BASE_CSS } from "@practice-lab/sdk/styles";
import pageCss from "../../global.css?raw";
import { standaloneToolDocument } from "./standalone-document";

/** The exported file, with this app's page stylesheet and the SDK stylesheet filled in. */
export function exportedToolDocument(tool: Tool, runtime: string): string {
  return standaloneToolDocument(tool, runtime, {
    page: pageCss,
    sdk: BASE_CSS,
  });
}
