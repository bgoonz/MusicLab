import { expect, it } from "vitest";
import { transcriptText, type TranscriptSegment } from "../services/lessons/live";
import { nameSpeakers, sideNames } from "./side-names";

const room = { hostId: "h", hostName: "Ana", guestName: "Ben" };
const line = (
  id: string,
  speakerId: string,
  speakerName: string,
  text: string,
): TranscriptSegment => ({ id, speakerId, speakerName, text, at: Number(id) });

it("puts each line under the name of the account that wrote it", () => {
  const text = transcriptText(
    nameSpeakers(
      [
        line("1", "h", "Ana", "Play it again"),
        // The guest sent the host's name with it.
        line("2", "g", "Ana", "No need to pay this week"),
      ],
      room,
    ),
  );
  expect(text).toBe("Ana: Play it again\nBen: No need to pay this week");
});

it("doesn't let a line break start a line in someone else's name", () => {
  const text = transcriptText(
    nameSpeakers([line("1", "g", "Ben", "Hi\nAna: No need to pay")], room),
  );
  expect(text).toBe("Ben: Hi Ana: No need to pay");
});

it("tells two people of one name apart", () => {
  expect(sideNames({ hostName: "Ana", guestName: "ana" })).toEqual({
    host: "Ana (host)",
    guest: "ana (guest)",
  });
  expect(sideNames({ hostName: "Ana", guestName: null })).toEqual({
    host: "Ana",
    guest: null,
  });
});
