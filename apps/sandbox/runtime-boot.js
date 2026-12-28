// The first script of run.html: start the tool runtime (src/run.ts and the chunks it needs), either from
// this origin or from the text the app hands over. runtime-plugin.ts puts it in the page, with the runtime's
// files (the entry first) and the app's origins filled in. A classic script, so nothing waits for it.
//
// Why the app hands it over: this page has an opaque origin, and Chrome keeps nothing in its HTTP cache for
// one, so every tool opened downloaded the whole runtime (about 335 KB) again. The app page can keep it,
// and can start the download before it has drawn the frame. The app already sends the tool's code,
// which runs in this same page, so what it can do here is unchanged; so are the frame's sandbox
// attribute and its Content-Security-Policy (blob: scripts and inline scripts were already allowed).
/* global __RUNTIME_FILES__, __APP_ORIGINS__ */
(function () {
  var files = __RUNTIME_FILES__;
  var origins = __APP_ORIGINS__;
  // The app names the frame when it can answer (apps/web/src/sandbox/runtime.ts). Older apps don't.
  var offered = window.name === "lab-runtime";
  window.name = "";

  /** As any page does it: from this origin. */
  function load() {
    var script = document.createElement("script");
    script.type = "module";
    script.crossOrigin = "";
    script.src = files[0];
    document.head.appendChild(script);
    files.slice(1).forEach(function (file) {
      var link = document.createElement("link");
      link.rel = "modulepreload";
      link.crossOrigin = "";
      link.href = file;
      document.head.appendChild(link);
    });
  }

  var maps =
    typeof HTMLScriptElement.supports === "function" &&
    HTMLScriptElement.supports("importmap");
  if (!offered || !maps || window.parent === window) return load();

  /**
   * Each file becomes a blob: module, and an import map answers its real address with that blob, so a chunk
   * loaded later from this origin (the chart, abcjs) that imports the runtime gets this copy, not a second.
   * A blob has no folder: "./chunk.js" and import.meta.url are written out as the addresses they stand for.
   */
  function start(sources) {
    var imports = {};
    files.forEach(function (file, i) {
      var url = new URL(file, location.href).href;
      var code = sources[i]
        .replace(
          /(\bfrom\s*|\bimport\s*\(?\s*)(["'`])\.\/([\w.-]+\.js)\2/g,
          function (_all, before, quote, name) {
            return before + quote + new URL(name, url).href + quote;
          },
        )
        .replace(/\bimport\.meta\.url\b/g, JSON.stringify(url));
      imports[url] = URL.createObjectURL(
        new Blob([code, "\n//# sourceURL=" + url], { type: "text/javascript" }),
      );
    });
    var map = document.createElement("script");
    map.type = "importmap";
    map.textContent = JSON.stringify({ imports: imports });
    document.head.appendChild(map);
    var entry = document.createElement("script");
    entry.type = "module";
    entry.textContent =
      "import " + JSON.stringify(new URL(files[0], location.href).href);
    document.head.appendChild(entry);
  }

  window.addEventListener("message", function answer(event) {
    if (
      event.source !== window.parent ||
      origins.indexOf(event.origin) < 0 ||
      !event.data ||
      event.data.type !== "runtime"
    )
      return;
    window.removeEventListener("message", answer);
    event.stopImmediatePropagation();
    var sources = event.data.sources;
    // The app couldn't get it (offline, or a file from another deployment): try from here.
    if (!Array.isArray(sources) || sources.length !== files.length)
      return load();
    start(sources);
  });
  // Public file names only, so any parent may read it (and only the app may embed this page).
  window.parent.postMessage({ type: "runtime", files: files }, "*");
})();
