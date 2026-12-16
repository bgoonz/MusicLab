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
 * the link or shortcut the app was started from. Nothing here touches a real device, the network or the
 * speakers.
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
    "SaveFile.begin": () => ({ id: "e2e-file" }),
    "SaveFile.finish": () => ({ completed: true, activityType: "" }),
  };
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
