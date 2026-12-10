import { beforeEach, describe, expect, it, vi } from "vitest";

const openUrl = vi.fn();
const openSheet = vi.fn();
vi.mock("@capacitor/app-launcher", () => ({ AppLauncher: { openUrl } }));
vi.mock("@capacitor/browser", () => ({ Browser: { open: openSheet } }));
const { openVideoLink } = await import("./video-link");

const url = "https://www.youtube.com/watch?v=M7lc1UVf-VE";

describe("video links in the app", () => {
  beforeEach(() => vi.resetAllMocks());

  it("hands the link to the system", async () => {
    openUrl.mockResolvedValue({ completed: true });
    await openVideoLink(url);
    expect(openUrl).toHaveBeenCalledWith({ url });
    expect(openSheet).not.toHaveBeenCalled();
  });

  it("uses the browser sheet when the system can't open it", async () => {
    openUrl.mockResolvedValueOnce({ completed: false });
    openUrl.mockRejectedValueOnce(new Error("not available"));
    await openVideoLink(url);
    await openVideoLink(url);
    expect(openSheet).toHaveBeenCalledTimes(2);
    expect(openSheet).toHaveBeenCalledWith({
      url,
      presentationStyle: "popover",
    });
  });
});
