// The head start: on a first visit to a practice page, start the tool from the page's own HTML and load the app
// once it plays. The app then takes over the running frame (src/sandbox/head-start.ts). A first visit otherwise
// downloads the whole app before the tool's code is even asked for.
//
// prerender-snapshots.ts puts this in each practice page, with the page's facts beside it in #head-start: the
// app's files, the tool's file, and the message the app itself starts this tool with for someone new. It is the
// same in every page and every build, because the site's Content-Security-Policy names it by its hash
// (firebase.json; hosting-csp.test.ts). Plain, small and without imports: it is in the HTML.
//
// Only for a device the app was never opened on (nothing saved to read, no account) and a browser that can move
// a frame without reloading it (Chrome 133, Firefox 144; not Safari yet). Everyone else gets the app at once.
(function () {
  var facts = JSON.parse(document.getElementById("head-start").textContent);
  var started = false;
  function ask(rel, href) {
    var link = document.createElement("link");
    link.rel = rel;
    if (rel === "preload") link.as = "font";
    link.crossOrigin = "";
    link.href = href;
    document.head.appendChild(link);
  }
  /** The page's own fonts, which a first visit leaves until the tool can be played (global.css). */
  function fonts() {
    delete document.documentElement.dataset.headStart;
    facts.fonts.forEach(ask.bind(null, "preload"));
  }
  function run() {
    var script = document.createElement("script");
    script.type = "module";
    script.crossOrigin = "";
    script.src = facts.app;
    document.head.appendChild(script);
  }
  /** Load the app: its entry, and the files this page is known to need beside it. */
  function app() {
    if (started) return;
    started = true;
    // The entry too: its script may wait for the page (below), its download shouldn't.
    [facts.app].concat(facts.scripts).forEach(ask.bind(null, "modulepreload"));
    // The app draws into #root, so it runs once the page is parsed, as the page's own module script would. With its
    // files cached it could otherwise run before a slow page has sent that far, and nothing would start it again.
    if (document.readyState === "loading")
      document.addEventListener("DOMContentLoaded", run);
    else run();
    // Safari can't move a frame yet, but shares what one frame downloaded with the next: fetch the tool's code
    // beside the app's (apps/sandbox/parts-plugin.ts, warm.html). Chrome shares nothing between such frames.
    if (!document.head.moveBefore && !window.__headStart) {
      var warm = document.createElement("iframe");
      warm.setAttribute("sandbox", "allow-scripts");
      warm.hidden = true;
      warm.src = facts.frame.replace("/run", "/warm");
      document.documentElement.appendChild(warm);
      setTimeout(function () {
        warm.remove();
      }, 15000);
    }
  }

  /** Where the app keeps what this tool saves (services/tools/progress.ts). */
  var kept = "practice-lab:progress:" + facts.start.tool.manifest.id;
  var place;
  var known = true;
  try {
    // Or saved by the tool on a visit that ended before the app was there.
    known =
      localStorage.getItem("practice-lab:guest-id") !== null ||
      localStorage.getItem(kept) !== null;
  } catch (e) {
    /* storage blocked: the app decides */
  }
  var query = new URLSearchParams(location.search);
  query.delete("settings");
  query.forEach(function (_value, key) {
    // A named setup, a sign-in code or anything else the app acts on. Where a link was found doesn't matter.
    if (!/^(utm_\w+|gclid|fbclid|ref)$/.test(key)) known = true;
  });
  // An opened device has the fonts already.
  if (known) {
    fonts();
    return app();
  }
  document.documentElement.dataset.headStart = "";
  function played(event) {
    if (event.data && event.data.type === "loaded") done();
  }
  function done() {
    window.removeEventListener("message", played);
    if (document.documentElement.dataset.headStart === "") fonts();
  }
  window.addEventListener("message", played);
  setTimeout(done, 8000);
  if (location.hash || !document.head.moveBefore) return app();

  /** The settings in the address (a shared link), as tool/settings/settings-link.ts reads them; the app checks this. */
  var settings = null;
  try {
    var param = new URLSearchParams(location.search).get("settings");
    if (param) {
      var given = JSON.parse(
        new TextDecoder().decode(
          Uint8Array.from(
            atob(param.replace(/-/g, "+").replace(/_/g, "/")),
            function (c) {
              return c.charCodeAt(0);
            },
          ),
        ),
      );
      settings = {};
      facts.start.tool.manifest.settings.forEach(function (field) {
        var value = given[field.key];
        var fits =
          field.type === "select"
            ? field.options.some(function (o) {
                return (o.value || o) === value;
              })
            : typeof value === (field.type === "text" ? "string" : field.type);
        if (!fits) value = field.default;
        else if (field.type === "number")
          value = Math.min(
            field.max === undefined ? value : field.max,
            Math.max(field.min === undefined ? value : field.min, value),
          );
        settings[field.key] = value;
      });
    }
  } catch (e) {
    return app();
  }

  var outer;
  var frame = document.createElement("iframe");
  var early = (window.__headStart = {
    frame: frame,
    init: null,
    port: null,
    saved: null,
    messages: [],
    loads: 0,
    stop: function () {
      window.removeEventListener("message", hear);
    },
  });
  // As SandboxController makes it.
  frame.setAttribute("sandbox", "allow-scripts");
  frame.setAttribute("allow", "autoplay");
  frame.referrerPolicy = "no-referrer";
  frame.title = facts.start.tool.manifest.title;
  frame.dataset.testid = "tool-iframe";
  frame.style.cssText = "display:block;width:100%;height:100%;border:0";
  frame.addEventListener("load", function () {
    early.loads += 1;
  });

  var tool = import(facts.tool).then(function (file) {
    return file.default;
  });
  tool.catch(app);
  function send(message, ports) {
    frame.contentWindow.postMessage(message, "*", ports || []);
  }
  /** As ToolFrame does: grow at once, shrink once the reports settle, and only then show what is under the tool. */
  var settling;
  function size(height) {
    function apply() {
      outer.style.setProperty("--content-height", height + "px");
      delete outer.dataset.heightPending;
    }
    clearTimeout(settling);
    if (height < place.parentNode.clientHeight)
      settling = setTimeout(apply, 400);
    else apply();
  }
  function hear(event) {
    if (event.source !== frame.contentWindow) return;
    var message = event.data || {};
    if (message.type === "ready" && !early.init) {
      tool.then(function (source) {
        // The app gave up waiting and took the frame away.
        if (!frame.contentWindow) return;
        var init = Object.assign({}, facts.start, {
          tool: {
            manifest: facts.start.tool.manifest,
            html: source
              .replace(
                /<script\s+type=["']application\/lab-manifest["']\s*>([\s\S]*?)<\/script>\s*/i,
                "",
              )
              .trim(),
          },
          theme: document.documentElement.dataset.theme,
          phone: matchMedia(facts.phone).matches,
        });
        if (settings) init.settings = settings;
        // Recording another tab's sound: a computer's Chrome only (tab-audio.ts).
        var device = navigator.userAgentData;
        if (init.mediaLink && (!device || device.mobile)) delete init.mediaLink;
        early.init = init;
        if (navigator.maxTouchPoints > 0) {
          var channel = new MessageChannel();
          early.port = channel.port1;
          send(init, [channel.port2]);
        } else send(init);
      }, app);
      return;
    }
    // Nothing is saved on this device but what the tool saves now. Answered here, or the SDK would hold every
    // later save back until the app is there. Kept at once, as the visitor may leave before that; the app
    // saves the newest again as it takes the tool, and says so if the device has no room (controller.ts).
    if (message.type === "request" && /^storage\./.test(message.method)) {
      if (message.method === "storage.save") {
        early.saved = { data: message.params };
        try {
          localStorage.setItem(
            kept,
            JSON.stringify(
              message.params === undefined ? null : message.params,
            ),
          );
        } catch (e) {
          /* full or blocked: the app tells */
        }
      }
      return send({
        type: "response",
        id: message.id,
        ok: true,
        result:
          message.method === "storage.carried"
            ? {}
            : message.method === "storage.load" && early.saved
              ? early.saved.data
              : null,
      });
    }
    early.messages.push({ data: message, origin: event.origin });
    if (message.type === "size" && outer) size(Math.min(3000, message.height));
    if (message.type === "loaded") {
      place.style.display = "none";
      // After the tool has drawn itself.
      requestAnimationFrame(function () {
        setTimeout(app, 0);
      });
    }
  }
  window.addEventListener("message", hear);
  frame.src = facts.frame;
  // This runs in the head, ahead of the stylesheets, which a script further down would wait for. The place for
  // the tool is a few kilobytes on.
  function begin() {
    place = document.querySelector('[data-testid="tool-placeholder"]');
    if (!place) return false;
    outer = place.closest('[data-testid="tool-frame"]');
    outer.dataset.heightPending = "";
    place.parentNode.appendChild(frame);
    return true;
  }
  var parsing = new MutationObserver(function () {
    if (begin()) parsing.disconnect();
  });
  parsing.observe(document, { childList: true, subtree: true });
  document.addEventListener("DOMContentLoaded", function () {
    parsing.disconnect();
    // The last of the page can arrive with this event ahead of the observer's own turn.
    if (!place && !begin()) app();
  });
  // A slow or missing sandbox never holds the app back for long.
  setTimeout(app, 5000);
})();
