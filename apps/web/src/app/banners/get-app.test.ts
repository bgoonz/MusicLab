import { describe, expect, it } from "vitest";
import {
  iosDeviceName,
  isIosDevice,
  isSafari,
  wantsGetAppBanner,
} from "./get-app";

const UA = {
  iphoneSafari:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1",
  iphoneChrome:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1",
  iphoneFirefox:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) FxiOS/133.0 Mobile/15E148 Safari/605.1.15",
  iphoneEdge:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 EdgiOS/131.0.2903.68 Mobile/15E148 Safari/605.1.15",
  iphoneInstagram:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 357.0.0.25.101 (iPhone15,2; iOS 18_1; en_US)",
  ipadSafari:
    "Mozilla/5.0 (iPad; CPU OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1",
  // iPadOS asks for desktop sites by default: a Mac user agent, told apart by touch.
  macSafari:
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15",
  macChrome:
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  windowsEdge:
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0",
  android:
    "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
};

describe("isIosDevice", () => {
  it("knows iPhones and iPads, desktop-mode iPads by touch", () => {
    expect(isIosDevice(UA.iphoneSafari)).toBe(true);
    expect(isIosDevice(UA.ipadSafari)).toBe(true);
    expect(isIosDevice(UA.macSafari, 5)).toBe(true);
    expect(isIosDevice(UA.macSafari, 0)).toBe(false);
    expect(isIosDevice(UA.android, 5)).toBe(false);
  });
});

describe("isSafari", () => {
  it("is Safari only without another browser's or app's token", () => {
    expect(isSafari(UA.iphoneSafari)).toBe(true);
    expect(isSafari(UA.ipadSafari)).toBe(true);
    expect(isSafari(UA.iphoneChrome)).toBe(false);
    expect(isSafari(UA.iphoneFirefox)).toBe(false);
    expect(isSafari(UA.iphoneEdge)).toBe(false);
    expect(isSafari(UA.iphoneInstagram)).toBe(false);
  });
});

describe("wantsGetAppBanner", () => {
  it("shows in iPhone and iPad browsers other than Safari", () => {
    expect(wantsGetAppBanner(UA.iphoneChrome, 5)).toBe(true);
    expect(wantsGetAppBanner(UA.iphoneFirefox, 5)).toBe(true);
    expect(wantsGetAppBanner(UA.iphoneEdge, 5)).toBe(true);
    expect(wantsGetAppBanner(UA.iphoneInstagram, 5)).toBe(true);
  });

  it("leaves Safari to Apple's banner, and computers and Android alone", () => {
    expect(wantsGetAppBanner(UA.iphoneSafari, 5)).toBe(false);
    expect(wantsGetAppBanner(UA.ipadSafari, 5)).toBe(false);
    expect(wantsGetAppBanner(UA.macSafari, 5)).toBe(false);
    expect(wantsGetAppBanner(UA.macSafari, 0)).toBe(false);
    expect(wantsGetAppBanner(UA.macChrome, 0)).toBe(false);
    expect(wantsGetAppBanner(UA.windowsEdge, 0)).toBe(false);
    expect(wantsGetAppBanner(UA.android, 5)).toBe(false);
  });
});

describe("iosDeviceName", () => {
  it("names the device in hand", () => {
    expect(iosDeviceName(UA.iphoneChrome)).toBe("iPhone");
    expect(iosDeviceName(UA.ipadSafari)).toBe("iPad");
    expect(iosDeviceName(UA.macSafari, 5)).toBe("iPad");
  });
});
