/**
 * A small stand-in for the iPhone app's native side, for the app-build browser test
 * (playwright.app.config.ts). Run as a context init script, before the app's code: it tells
 * @capacitor/core that this is iOS (CapacitorCustomPlatform) and that each plugin the app uses has a
 * native half (PluginHeaders), then answers every call itself and records it in `window.__nativeCalls`.
 *
 * App.getInfo answers with `window.__fakeAppInfo` when a test sets it, so a test can pick the running
 * version. Nothing here touches a real device, the network or the speakers.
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
  "Keyboard",
  "KeepAwake",
  "NativeSignIn",
  "OpenLink",
  "SaveFile",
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
  "set",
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
    "App.getLaunchUrl": () => ({}),
    "App.getState": () => ({ isActive: true }),
    "AppLauncher.openUrl": () => ({ completed: true }),
    "AppLauncher.canOpenUrl": () => ({ value: true }),
    "OpenLink.open": () => ({ opened: "app" }),
    "KeepAwake.set": (options) => ({ on: Boolean(options && options.on) }),
    "AudioSession.describe": () => ({}),
  };
  let callbackId = 0;
  window.CapacitorCustomPlatform = { name: "ios" };
  window.Capacitor = {
    PluginHeaders: ${JSON.stringify(PLUGINS)}.map((name) => ({ name, methods })),
    nativePromise(plugin, method, options) {
      calls.push({ plugin, method, options: options ?? null });
      const answer = answers[plugin + "." + method];
      return Promise.resolve(answer ? answer(options) : {});
    },
    nativeCallback(plugin, method, options) {
      calls.push({ plugin, method, options: options ?? null });
      return String(++callbackId);
    },
  };
})();`;
