import type { Plugin } from "vite";

/**
 * A visit that lands on a tool's page starts downloading the tool runtime in the page's head, beside the
 * app's own code (src/sandbox/runtime.ts uses the same downloads). Without it the runtime waits until the app
 * has loaded and drawn the frame. Kept small: it is in every page.
 */
export function preloadScript(origin: string): string {
  return `if(/^\\/(practice|templates|community|t)\\/[^/]+\\/?$/.test(location.pathname))(function(o,d){fetch(o+"/runtime.json").then(function(r){return r.json()}).then(function(l){l.files.forEach(function(f){var u=o+f;d[u]=d[u]||fetch(u).then(function(r){return r.ok?r.text():null}).catch(function(){return null})})}).catch(function(){})})(${JSON.stringify(origin).replace(/</g, "\\u003c")},window.__labRuntime={})`;
}

export function runtimePreload(origin: string | undefined): Plugin {
  return {
    name: "practice-lab:runtime-preload",
    apply: "build",
    transformIndexHtml: () =>
      origin
        ? [
            {
              tag: "script",
              children: preloadScript(origin.replace(/\/$/, "")),
              injectTo: "head",
            },
          ]
        : [],
  };
}
