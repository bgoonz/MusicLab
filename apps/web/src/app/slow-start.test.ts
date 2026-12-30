import "fake-indexeddb/auto";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { DeviceCommunity } from "../services/community/community";
import { NoAnalytics } from "../services/analytics/analytics";
import { BrowserSecretStore } from "../services/ai/secrets";
import { heldStart } from "./held-start";
import { ServicesProvider } from "./services";

// While these waits last the app itself isn't there (App.tsx draws the notice's usual place), so the
// "taking longer than it should" notice needs one of its own. tests/e2e/tool-page/b1-load-fail.spec.ts sees it appear.
it.each(["sign-in", "account"])(
  "the wait for %s has a place for the retry notice",
  (hold) => {
    const html = renderToStaticMarkup(
      createElement(ServicesProvider, {
        platform: {
          ...heldStart(hold)!,
          secrets: new BrowserSecretStore(),
          loadDb: null,
          community: new DeviceCommunity(),
          analytics: new NoAnalytics(),
          publicDocs: null,
        },
        children: "the app",
      }),
    );
    expect(html).not.toContain("the app");
    expect(html).toContain('data-testid="page-placeholder"');
    expect(html).toContain('data-testid="retry-host"');
  },
);
