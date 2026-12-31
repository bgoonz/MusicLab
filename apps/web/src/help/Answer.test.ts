import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { expect, it } from "vitest";
import { Answer } from "./Answer";

it("has a Show me button only for a control that's still on the page", () => {
  const html = renderToStaticMarkup(
    createElement(
      MemoryRouter,
      null,
      createElement(Answer, {
        text: "Press **Start** [[show:1]], then **Stop** [[show:2]].",
        onShow: () => {},
        canShow: (ref: number) => ref === 2,
      }),
    ),
  );
  expect(html.match(/Show me/g)).toHaveLength(1);
  expect(html).not.toContain("[[show");
});
