import { describe, expect, it } from "vitest";
import {
  copyItem,
  currentIndex,
  currentWord,
  formatTime,
  itemEnd,
  moveItem,
  readLanes,
  timeNow,
} from "./lanes-layout";

const chords = [
  { time: 0, text: "G" },
  { time: 2, text: "C" },
  { time: 4, end: 5, text: "D" },
];

describe("lanes", () => {
  it("reads lanes, keeping good items in time order", () => {
    expect(
      readLanes([
        {
          name: "Chords",
          items: [
            { time: 2, text: "C" },
            { time: 0, text: "G" },
            { time: -1, text: "x" },
            { time: 3 },
            { time: 1, end: 0.5, text: "Am" },
          ],
        },
        {},
      ]),
    ).toEqual([
      {
        name: "Chords",
        items: [
          { time: 0, text: "G" },
          { time: 1, text: "Am" },
          { time: 2, text: "C" },
        ],
      },
      { name: "Lane 2", items: [] },
    ]);
  });

  it("knows which item is sounding", () => {
    expect(itemEnd(chords, 0)).toBe(2);
    expect(itemEnd(chords, 2)).toBe(5);
    expect(itemEnd([{ time: 3, text: "last" }], 0)).toBe(7);
    expect([0, 1.9, 2, 4.5, 5, 6].map((t) => currentIndex(chords, t))).toEqual([
      0, 0, 1, 2, -1, -1,
    ]);
    expect(currentIndex(chords, -1)).toBe(-1);
  });

  it("moves the player's time on between its updates", () => {
    expect(timeNow({ time: 10, playing: true, rate: 0.5 }, 1000, 3000)).toBe(
      11,
    );
    expect(timeNow({ time: 10, playing: false }, 1000, 3000)).toBe(10);
  });

  it("writes times the way people read them", () => {
    expect(formatTime(65.24)).toBe("1:05");
    expect(formatTime(65.24, true)).toBe("1:05.2");
    expect(formatTime(3)).toBe("0:03");
    expect(formatTime(59.96, true)).toBe("1:00.0");
    expect(formatTime(59.96)).toBe("0:59");
  });
});

describe("word-by-word lyrics", () => {
  const line = {
    time: 2,
    text: "Hello there world",
    words: [
      { time: 2.8, text: "there" },
      { time: 2, text: "Hello" },
      { time: 3.5, text: "world" },
    ],
  };

  it("reads per-word times in order, and keeps lines without them as they were", () => {
    const [lane] = readLanes([
      { name: "Lyrics", items: [line, { time: 0, text: "Intro" }] },
    ]);
    expect(lane!.items).toEqual([
      { time: 0, text: "Intro" },
      {
        time: 2,
        text: "Hello there world",
        words: [
          { time: 2, text: "Hello" },
          { time: 2.8, text: "there" },
          { time: 3.5, text: "world" },
        ],
      },
    ]);
  });

  it("drops bad words, and reads a line given only as words", () => {
    const [lane] = readLanes([
      {
        items: [
          {
            time: 1,
            words: [
              { time: 1, text: " La " },
              { time: -1, text: "x" },
              { time: 2, text: "" },
              { time: 1.5, text: "la" },
            ],
          },
          { time: 4, text: "No words", words: [{ time: 4 }] },
          { time: 6 },
        ],
      },
    ]);
    expect(lane!.items).toEqual([
      {
        time: 1,
        text: "La la",
        words: [
          { time: 1, text: "La" },
          { time: 1.5, text: "la" },
        ],
      },
      { time: 4, text: "No words" },
    ]);
  });

  it("knows the word being sung", () => {
    const words = readLanes([{ items: [line] }])[0]!.items[0]!.words;
    expect([1.9, 2, 2.79, 2.8, 3.6].map((t) => currentWord(words, t))).toEqual([
      -1, 0, 0, 1, 2,
    ]);
    expect(currentWord(undefined, 3)).toBe(-1);
  });

  it("moves a line's words with it, and copies them apart", () => {
    const item = readLanes([{ items: [line] }])[0]!.items[0]!;
    const copy = copyItem(item);
    moveItem(item, 1.9);
    expect(item.time).toBe(1.9);
    expect(item.words!.map((w) => w.time)).toEqual([1.9, 2.7, 3.4]);
    expect(copy.words!.map((w) => w.time)).toEqual([2, 2.8, 3.5]);
  });
});
