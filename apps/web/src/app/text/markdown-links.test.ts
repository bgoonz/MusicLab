import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import { Answer } from "../../help/Answer";
import { Text } from "./RichText";

// Which links become links, for each caller of the shared Markdown. Page copy and admin chat answers
// (both rendered through Text) may open in-app paths and http(s); page help opens only this site's
// own paths, because a community tool can plant text that ends up in an answer.
const html = (element: ReactElement) =>
  renderToStaticMarkup(createElement(MemoryRouter, null, element));
const pageCopy = (text: string) => html(createElement(Text, null, text));
const help = (text: string, onShow?: (ref: number) => void) =>
  html(createElement(Answer, { text, ...(onShow ? { onShow } : {}) }));

describe("page copy and admin chat links", () => {
  it("opens in-app paths inside the app and web links in a new tab", () => {
    expect(pageCopy("See [Settings](/settings#billing).")).toBe(
      'See <a href="/settings#billing" data-discover="true">Settings</a>.',
    );
    expect(pageCopy("[Docs](https://example.com/a)")).toBe(
      '<a href="https://example.com/a" target="_blank" rel="noreferrer">Docs</a>',
    );
  });

  it("keeps other schemes and protocol-relative links as text", () => {
    for (const href of [
      "javascript:void0",
      "//evil.example",
      "data:text/html,x",
      "mailto:a@b.c",
    ]) {
      const out = pageCopy(`[click](${href})`);
      expect(out, href).toBe("<span>click</span>");
    }
  });
});

describe("page help links", () => {
  it("links this site's own paths", () => {
    expect(help("Open [Settings](/settings).")).toBe(
      '<p>Open <a href="/settings" data-discover="true">Settings</a>.</p>',
    );
  });

  it("never links anywhere else, so planted text can't become a link", () => {
    for (const href of [
      "https://evil.example",
      "http://evil.example",
      "//evil.example",
      "/\\evil.example",
      "javascript:void0",
      "data:text/html,x",
    ]) {
      const out = help(`Go [here](${href}) now`);
      expect(out, href).not.toContain("<a");
      expect(out, href).toContain("here");
    }
  });

  it("draws a Show me button only when the panel can show", () => {
    expect(help("Press it [[show:3]]", () => {})).toContain(
      'data-testid="help-show"',
    );
    expect(help("Press it [[show:3]]")).not.toContain("help-show");
  });
});
