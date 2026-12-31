import { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { expect, it } from "vitest";
import { FloatingCall } from "./FloatingCall";

type Props = ComponentProps<typeof FloatingCall>;

const NO_ROOM =
  "The last seconds couldn&#x27;t be saved yet. There&#x27;s no room left on this device.";

const shown = (props: Partial<Props>) =>
  renderToStaticMarkup(
    createElement(
      MemoryRouter,
      null,
      createElement(FloatingCall, {
        roomId: "r1",
        title: "Scales",
        other: "Ben",
        role: "host",
        call: { status: "connected" } as Props["call"],
        active: true,
        ended: null,
        volume: 1,
        recording: true,
        recordingError: "",
        otherRecording: null,
        metronome: null,
        echo: null,
        onEnd: () => {},
        onReconnect: null,
        onClose: () => {},
        ...props,
      }),
    ),
  );

it("says in the small window what went wrong with the recording, also once the lesson ended", () => {
  const recordingError = NO_ROOM.replaceAll("&#x27;", "'");
  expect(shown({})).not.toContain('role="alert"');
  expect(shown({ recordingError })).toContain(`role="alert">${NO_ROOM}</p>`);
  expect(shown({ recordingError, ended: "ended" })).toContain(NO_ROOM);
});
