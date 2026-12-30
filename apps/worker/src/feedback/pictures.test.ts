import { PROMPT_IMAGE_LIMITS } from "@practice-lab/protocol";
import { describe, expect, it } from "vitest";
import { rawEmail, type EmailAttachment } from "../admin/alerts";
import { d1 } from "../test-d1";
import { createFeedbackApp, FEEDBACK_LIMITS } from "./feedback";
import { feedbackPictures } from "./pictures";

const url = (bytes: string, type = "image/jpeg") =>
  `data:${type};base64,${btoa(bytes.padEnd(24, "x"))}`;
const JPEG = url("\xff\xd8\xff\xe0");
const PNG = url("\x89PNG\r\n\x1a\n", "image/png");
const WEBP = url("RIFF1234WEBPVP8 ", "image/webp");

describe("feedbackPictures", () => {
  it("takes JPEG, PNG and WebP by their first bytes, whatever they say they are", () => {
    expect(feedbackPictures([JPEG, PNG, WEBP])).toMatchObject([
      { name: "picture-1.jpg", type: "image/jpeg" },
      { name: "picture-2.png", type: "image/png" },
      { name: "picture-3.webp", type: "image/webp" },
    ]);
    expect(
      feedbackPictures([url("\x89PNG\r\n\x1a\n", "image/jpeg")]),
    ).toMatchObject([{ name: "picture-1.png", type: "image/png" }]);
  });

  it("refuses anything in the text that isn't base64", () => {
    const good = JPEG.slice("data:image/jpeg;base64,".length);
    const jpeg = (text: string) =>
      feedbackPictures([`data:image/jpeg;base64,${text}`]);
    expect(jpeg(good)).not.toBeNull();
    const at = (i: number, text: string) =>
      good.slice(0, i) + text + good.slice(i + text.length);
    for (const [what, text] of [
      ["a line break in the middle", at(16, "\n")],
      ["four line breaks, the length still right", at(16, "\r\n\r\n")],
      ["a line break added", good.slice(0, 16) + "\n" + good.slice(16)],
      ["a space at the end", at(good.length - 1, " ")],
      ["other white space", at(16, "\t")],
      ["a wrong character at the very end", at(good.length - 1, "!")],
      ["a letter outside base64", at(16, "é")],
      ["the web alphabet", at(16, "-_")],
      ["padding in the middle", at(16, "=")],
      ["a wrong length", good.slice(0, -1)],
      ["one character over", good + "A"],
      ["padding too much", good + "===="],
      ["a break before the padding", good.slice(0, -4) + "QQ=\n"],
      ["nothing", ""],
    ] as const)
      expect(jpeg(text), what).toBeNull();
  });

  it("refuses pages, SVG, other files, too many and too big", () => {
    for (const bad of [
      // A text file named as a JPEG.
      url("Just some notes, not a picture"),
      url("<html><script>alert(1)</script>"),
      url("<svg xmlns=", "image/png"),
      url("<svg xmlns=", "image/svg+xml"),
      url("GIF89a"),
      url("RIFF1234WAVEfmt "),
      "data:image/jpeg;base64,/9j/",
      `${JPEG}\r\nX-Header: 1`,
      "https://example.com/a.jpg",
      7,
    ])
      expect(feedbackPictures([JPEG, bad]), String(bad)).toBeNull();
    expect(feedbackPictures([])).toBeNull();
    expect(feedbackPictures([JPEG, JPEG, JPEG, JPEG])).toBeNull();
    expect(
      feedbackPictures([
        url("\xff\xd8\xff" + "x".repeat(PROMPT_IMAGE_LIMITS.maxDataUrlChars)),
      ]),
    ).toBeNull();
  });
});

function setup({
  email = "works" as "works" | "fails" | "missing",
  db = d1(),
} = {}) {
  const issues: { title: string; body: string }[] = [];
  const emails: {
    subject: string;
    text: string;
    pictures: EmailAttachment[];
  }[] = [];
  const app = createFeedbackApp({
    appOrigins: ["https://practicelabmusic.com"],
    repo: "owner/repo",
    token: "t0ken",
    db,
    now: () => new Date("2026-12-01T10:00:00Z"),
    fetch: (async (_url: string, init: RequestInit) => {
      issues.push(JSON.parse(String(init.body)));
      return Response.json({ number: 41 }, { status: 201 });
    }) as typeof fetch,
    ...(email === "missing"
      ? {}
      : {
          sendPictures: async (subject, text, pictures) => {
            if (email === "fails") throw new Error("no");
            emails.push({ subject, text, pictures });
          },
        }),
  });
  const send =
    (path: string) =>
    (body: unknown, ip = "1.2.3.4") =>
      app.request(path, {
        method: "POST",
        headers: { "Content-Type": "application/json", "CF-Connecting-IP": ip },
        body: JSON.stringify(body),
      });
  return {
    issues,
    emails,
    message: send("/feedback"),
    pictures: send("/feedback/pictures"),
  };
}

describe("POST /feedback/pictures", () => {
  it("emails the pictures with their message, and makes no issue", async () => {
    const { issues, emails, pictures } = setup();
    const answer = await pictures({
      message: "The tuner flickers",
      page: "/t/private-tool",
      pictures: [JPEG, PNG],
    });
    expect(answer.status).toBe(200);
    expect(await answer.json()).toEqual({ ok: true, pictures: 2 });
    expect(emails).toHaveLength(1);
    expect(emails[0]!.subject).toBe("Practice Lab feedback: 2 pictures");
    expect(emails[0]!.text).toContain("The tuner flickers");
    expect(emails[0]!.pictures).toHaveLength(2);
    expect(issues).toHaveLength(0);
  });

  it("refuses a request without a message or without 1 to 3 real pictures", async () => {
    const { emails, pictures } = setup();
    for (const body of [
      { pictures: [JPEG] },
      { message: "  ", pictures: [JPEG] },
      { message: "x".repeat(5001), pictures: [JPEG] },
      { message: "Hi" },
      { message: "Hi", pictures: [] },
      { message: "Hi", pictures: 2 },
      { message: "Hi", pictures: [JPEG, JPEG, JPEG, JPEG] },
      { message: "Hi", pictures: [JPEG, url("<svg>")] },
      null,
    ])
      expect((await pictures(body)).status, JSON.stringify(body)).toBe(400);
    expect(emails).toHaveLength(0);
    // Nothing refused used up the sender's limit.
    for (let i = 0; i < FEEDBACK_LIMITS.perSenderPerHour; i++)
      expect(
        (await pictures({ message: "x".repeat(5000), pictures: [JPEG] }))
          .status,
      ).toBe(200);
  });

  it("refuses a request larger than a message and its pictures", async () => {
    const { emails, pictures } = setup();
    const huge = "x".repeat(PROMPT_IMAGE_LIMITS.maxDataUrlChars * 4);
    expect((await pictures({ message: "Hi", pictures: [huge] })).ok).toBe(
      false,
    );
    expect(emails).toHaveLength(0);
  });

  it("says so when the email can't be sent", async () => {
    for (const [email, status] of [
      ["fails", 502],
      ["missing", 503],
    ] as const)
      expect(
        (await setup({ email }).pictures({ message: "Hi", pictures: [JPEG] }))
          .status,
      ).toBe(status);
  });

  it("takes the pictures of a message that looks like a key; the message itself makes no issue", async () => {
    const { issues, emails, message, pictures } = setup();
    const secret = "ghp_" + "a".repeat(20);
    expect((await message({ message: secret, pictures: 1 })).status).toBe(400);
    expect((await pictures({ message: secret, pictures: [JPEG] })).status).toBe(
      200,
    );
    expect(emails).toHaveLength(1);
    expect(issues).toHaveLength(0);
  });

  it("limits a sender's pictures and messages apart", async () => {
    const { message, pictures } = setup();
    const both = { message: "Hi", pictures: [JPEG] };
    for (let i = 0; i < FEEDBACK_LIMITS.perSenderPerHour; i++)
      expect((await pictures(both)).status).toBe(200);
    expect((await pictures(both)).status).toBe(429);
    expect((await pictures(both, "5.6.7.8")).status).toBe(200);
    for (let i = 0; i < FEEDBACK_LIMITS.perSenderPerHour; i++)
      expect((await message({ message: "Hi" })).status).toBe(200);
    expect((await message({ message: "Hi" })).status).toBe(429);
  });

  it("counts everyone's day apart: pictures never use up messages, nor messages or reports pictures", async () => {
    const fill = async (sender: string) => {
      const db = d1();
      const app = setup({ db });
      await app.message({ message: "make the table" }, "8.8.8.8");
      for (let i = 0; i < FEEDBACK_LIMITS.allPerDay; i++)
        await db
          .prepare("INSERT INTO feedback_sends (sender, sent_at) VALUES (?, ?)")
          .bind(`${sender}${i}`, "2026-12-01T09:00:00.000Z")
          .run();
      return {
        message: (await app.message({ message: "Hi" })).status,
        pictures: (await app.pictures({ message: "Hi", pictures: [JPEG] }))
          .status,
      };
    };
    expect(await fill("pictures:")).toEqual({ message: 200, pictures: 429 });
    expect(await fill("someone")).toEqual({ message: 429, pictures: 200 });
    expect(await fill("report:")).toEqual({ message: 200, pictures: 200 });
  });
});

describe("the public issue of a message with pictures", () => {
  it("counts them, without saying they arrived", async () => {
    const { issues, message } = setup();
    await message({ message: "Hi", pictures: 2 });
    await message({ message: "Hi", pictures: 1 });
    expect(issues[0]!.body).toContain(
      "The sender added 2 pictures. They are never posted here.",
    );
    expect(issues[1]!.body).toContain(
      "The sender added 1 picture. It is never posted here.",
    );
  });

  it("leaves out anything but a whole number from 1 to 3", async () => {
    for (const pictures of [0, 4, -1, 1.5, "2", [JPEG], null, { a: 1 }]) {
      const { issues, message } = setup();
      expect((await message({ message: "Hi", pictures })).status).toBe(200);
      expect(issues[0]!.body).not.toMatch(/picture|base64/);
    }
  });
});

describe("an email with attachments", () => {
  it("is multipart, with the text and each file in base64", () => {
    const text = "Größe 音\r\n--x\r\nSubject: no";
    const raw = rawEmail(
      "alerts@example.test",
      "owner@example.test",
      "Practice Lab feedback: 1 picture",
      text,
      new Date("2026-12-01T10:00:00Z"),
      feedbackPictures([JPEG])!,
    );
    const boundary = /boundary="([^"]+)"/.exec(raw)![1]!;
    const parts = raw.split(`--${boundary}`);
    expect(parts).toHaveLength(4);
    expect(parts[3]).toBe("--\r\n");
    const [head, body] = parts[1]!.split("\r\n\r\n");
    expect(head).toContain("Content-Type: text/plain; charset=utf-8");
    expect(
      new TextDecoder().decode(
        Uint8Array.from(atob(body!.replace(/\s/g, "")), (ch) =>
          ch.charCodeAt(0),
        ),
      ),
    ).toBe(text);
    expect(parts[2]).toContain(
      'Content-Disposition: attachment; filename="picture-1.jpg"',
    );
    expect(parts[2]!.replace(/\s/g, "")).toContain(JPEG.split(",")[1]);
    for (const line of raw.split("\r\n")) expect(line.length).toBeLessThan(200);
  });
});
