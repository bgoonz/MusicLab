/**
 * A small stand-in for the iPhone app's native side, for the app-build browser test
 * (playwright.app.config.ts). Run as a context init script, before the app's code: it tells
 * @capacitor/core that this is iOS (CapacitorCustomPlatform) and that each plugin the app uses has a
 * native half (PluginHeaders), then answers every call itself and records it in `window.__nativeCalls`.
 *
 * App.getInfo answers with `window.__fakeAppInfo` when a test sets it, so a test can pick the running
 * version. `window.__nativeEvent(plugin, eventName, data)` sends a plugin event to the page's listeners,
 * as the native side would (AudioSession's "interruption" and "routeChange", App's "appUrlOpen" for a link
 * or a home-screen shortcut). App.getLaunchUrl answers with `window.__fakeLaunchUrl` when a test sets it,
 * the link or shortcut the app was started from. FileLibrary (My files) keeps its files in
 * `window.__fakeFiles`, in memory, and hands each back as a `data:` address. CloudSync (Google Drive or Dropbox) answers its sign-in with
 * `window.__fakeCloudSignIn` and is on mobile data when `window.__fakeMetered` is set. Nothing here touches a real
 * device, the network or the speakers.
 */
export interface NativeCall {
  plugin: string;
  method: string;
  options: unknown;
}

export const FAKE_APP_INFO = {
  name: "Practice Lab Music",
  id: "com.practicelabmusic.app",
  version: "1.0",
  build: "57",
};

const PLUGINS = [
  "App",
  "AppLauncher",
  "AudioSession",
  "Browser",
  "CloudSync",
  "FileLibrary",
  "Haptics",
  "HomeShortcuts",
  "Keyboard",
  "NativeSignIn",
  "OpenLink",
  "SaveFile",
  "ScreenAwake",
  "SplashScreen",
  "SystemBars",
];

const PROMISE_METHODS = [
  "getInfo",
  "getLaunchUrl",
  "getState",
  "exitApp",
  "minimizeApp",
  "removeListener",
  "removeAllListeners",
  "hide",
  "show",
  "setStyle",
  "setBackgroundColor",
  "impact",
  "notification",
  "vibrate",
  "selectionStart",
  "selectionChanged",
  "selectionEnd",
  "open",
  "close",
  "openUrl",
  "canOpenUrl",
  "share",
  "begin",
  "append",
  "finish",
  "cancel",
  "list",
  "rename",
  "move",
  "remove",
  "url",
  "setAwake",
  "setLastTool",
  "clearLastTool",
  "setCapturing",
  "describe",
  "setAccessoryBarVisible",
  "setResizeMode",
  "setScroll",
  "signInWithApple",
  "signInWithGoogle",
  "signIn",
  "network",
];

export const FAKE_CAPACITOR_SCRIPT = `(() => {
  const info = ${JSON.stringify(FAKE_APP_INFO)};
  const calls = (window.__nativeCalls = []);
  const methods = ${JSON.stringify(PROMISE_METHODS)}
    .map((name) => ({ name, rtype: "promise" }))
    .concat([{ name: "addListener", rtype: "callback" }]);
  const answers = {
    "App.getInfo": () => window.__fakeAppInfo || info,
    "App.getLaunchUrl": () =>
      window.__fakeLaunchUrl ? { url: window.__fakeLaunchUrl } : {},
    "App.getState": () => ({ isActive: true }),
    "AppLauncher.openUrl": () => ({ completed: true }),
    "AppLauncher.canOpenUrl": () => ({ value: true }),
    "OpenLink.open": () => ({ opened: "app" }),
    "AudioSession.describe": () => ({}),
    // My files' Allow screen closed at once, on Wi-Fi, unless a test says otherwise.
    "CloudSync.signIn": (o) =>
      window.__fakeCloudSignIn
        ? window.__fakeCloudSignIn(o)
        : Promise.reject(Object.assign(new Error("closed"), { code: "cancelled" })),
    "CloudSync.network": () => ({ metered: !!window.__fakeMetered }),
    "SaveFile.begin": () => ({ id: "e2e-file" }),
    "SaveFile.finish": () => ({ completed: true, activityType: "" }),
    ...fileLibrary(),
  };
  // My files, in memory: { path, name, data (base64), modified }.
  function fileLibrary() {
    const files = (window.__fakeFiles = []);
    const writing = {};
    let clock = Date.now();
    const same = (a, b) => a.length === b.length && a.every((p, i) => p.toLowerCase() === b[i].toLowerCase());
    const size = (f) => Math.floor((f.data.length * 3) / 4);
    const free = (path, name) => {
      const taken = new Set(files.filter((f) => same(f.path, path)).map((f) => f.name.toLowerCase()));
      if (!taken.has(name.toLowerCase())) return name;
      const dot = name.lastIndexOf(".");
      const base = dot > 0 ? name.slice(0, dot) : name;
      const ext = dot > 0 ? name.slice(dot) : "";
      let n = 2;
      while (taken.has((base + " (" + n + ")" + ext).toLowerCase())) n += 1;
      return base + " (" + n + ")" + ext;
    };
    const find = (o) => files.find((f) => same(f.path, o.path || []) && f.name === o.name);
    const out = (f) => ({ name: f.name, path: f.path, folder: false, size: size(f), modified: f.modified });
    return {
      "FileLibrary.begin": (o) => {
        const id = "e2e-lib-" + Object.keys(writing).length;
        writing[id] = { path: o.path || [], name: o.name, parts: [] };
        return { id };
      },
      "FileLibrary.append": (o) => {
        writing[o.id].parts.push(atob(o.data));
        return {};
      },
      "FileLibrary.finish": (o) => {
        const w = writing[o.id];
        delete writing[o.id];
        const file = { path: w.path, name: free(w.path, w.name), data: btoa(w.parts.join("")), modified: (clock += 1000) };
        files.push(file);
        return out(file);
      },
      "FileLibrary.list": (o) => {
        const path = o.path || [];
        if (o.deep) return { entries: files.filter((f) => same(f.path.slice(0, path.length), path)).map(out) };
        const entries = files.filter((f) => same(f.path, path)).map(out);
        const folders = new Set(files.filter((f) => f.path.length > path.length && same(f.path.slice(0, path.length), path)).map((f) => f.path[path.length]));
        for (const name of folders) entries.push({ name, path, folder: true, size: 0, modified: 0 });
        return { entries };
      },
      "FileLibrary.url": (o) => ({ url: "data:application/octet-stream;base64," + find(o).data }),
      "FileLibrary.rename": (o) => {
        const f = find(o);
        f.name = free(f.path, o.to);
        return out(f);
      },
      "FileLibrary.move": (o) => {
        const f = find(o);
        f.name = free(o.to, f.name);
        f.path = o.to;
        return out(f);
      },
      "FileLibrary.remove": (o) => {
        const f = find(o);
        if (f) files.splice(files.indexOf(f), 1);
        return {};
      },
      "FileLibrary.share": () => ({ completed: true }),
    };
  }
  let callbackId = 0;
  const listeners = [];
  window.__nativeEvent = (plugin, eventName, data) => {
    let heard = 0;
    for (const entry of listeners)
      if (entry.plugin === plugin && entry.eventName === eventName) {
        entry.callback(data);
        heard += 1;
      }
    return heard;
  };
  window.CapacitorCustomPlatform = { name: "ios" };
  window.Capacitor = {
    PluginHeaders: ${JSON.stringify(PLUGINS)}.map((name) => ({ name, methods })),
    nativePromise(plugin, method, options) {
      calls.push({ plugin, method, options: options ?? null });
      const answer = answers[plugin + "." + method];
      return Promise.resolve(answer ? answer(options) : {});
    },
    nativeCallback(plugin, method, options, callback) {
      calls.push({ plugin, method, options: options ?? null });
      const id = String(++callbackId);
      if (method === "addListener" && typeof callback === "function")
        listeners.push({ plugin, eventName: options && options.eventName, callback });
      return id;
    },
  };
})();`;

/** iOS's body text size at the default setting (Large), what `-apple-system-body` gives the page on an iPhone. */
export const IPHONE_BODY_TEXT = 17;

/**
 * The phone's text size: the root's font size that `font: -apple-system-body` (global.css, M8) gives on an
 * iPhone, `px` being the body size of the chosen setting: 17 at the default, 23 at the largest standard
 * size, 53 at the largest accessibility size. Headless WebKit on a Mac answers the Mac's 13px, so every
 * app-build page is opened with one. An inline style beats the style sheet's. The app's page only: a
 * tool's frame (the sandbox) doesn't follow the phone's text size, and init scripts run in every frame.
 */
export function textSizeScript(px: number) {
  return `(() => {
  if (window.top !== window) return;
  const pin = () => document.documentElement.style.setProperty("font-size", "${px}px");
  if (document.documentElement) pin();
  else
    new MutationObserver((_, observer) => {
      if (!document.documentElement) return;
      pin();
      observer.disconnect();
    }).observe(document, { childList: true });
})();`;
}
