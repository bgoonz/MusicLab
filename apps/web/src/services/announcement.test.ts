import { describe, expect, it } from "vitest";
import {
  announcementButton,
  effectivePromotion,
  promotionLive,
  type Announcement,
} from "./announcement";

const base: Announcement = {
  text: "Hi",
  tone: "info",
  until: null,
  updatedAt: 1,
};

describe("announcementButton", () => {
  it("offers a button only with words and a page on this site", () => {
    expect(announcementButton(base)).toBeNull();
    expect(
      announcementButton({
        ...base,
        linkText: "Give feedback",
        link: "/feedback?reward",
      }),
    ).toEqual({ text: "Give feedback", to: "/feedback?reward" });
    expect(
      announcementButton({ ...base, linkText: " ", link: "/feedback" }),
    ).toBeNull();
    expect(
      announcementButton({
        ...base,
        linkText: "Go",
        link: "https://example.com",
      }),
    ).toBeNull();
    expect(
      announcementButton({ ...base, linkText: "Go", link: "//example.com" }),
    ).toBeNull();
    expect(
      announcementButton({ ...base, linkText: "Go", link: "/a b" }),
    ).toBeNull();
  });
});

describe("effectivePromotion", () => {
  it("shows no promotion banner until an admin turns one on", () => {
    expect(promotionLive(effectivePromotion(null))).toBe(false);
    expect(
      promotionLive(
        effectivePromotion({
          text: "Tell us",
          linkText: "Give feedback",
          active: true,
          updatedAt: 5,
        }),
      ),
    ).toBe(true);
  });
});
