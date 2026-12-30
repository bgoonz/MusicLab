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

  it("refuses pages, SVG, other files, too many and too big", () => {
    for (const bad of [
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
  github = 201,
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
    db: d1(),
    now: () => new Date("2026-12-01T10:00:00Z"),
    fetch: (async (_url: string, init: RequestInit) => {
      issues.push(JSON.parse(String(init.body)));
      return Response.json({ number: 41 }, { status: github });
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
  const post = async (body: unknown) => {
    const response = await app.request("/feedback", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    return { status: response.status, body: await response.json() };
  };
  return { issues, emails, post };
}

describe("feedback with pictures", () => {
  it("emails them to the owner; the public issue only counts them", async () => {
    const { issues, emails, post } = setup();
    const answer = await post({
      message: "The tuner flickers",
      page: "/t/private-tool",
      pictures: [JPEG, PNG],
    });
    expect(answer).toEqual({
      status: 200,
      body: { ok: true, issue: 41, pictures: 2 },
    });
    expect(emails).toHaveLength(1);
    expect(emails[0]!.subject).toBe("Practice Lab feedback: 2 pictures");
    expect(emails[0]!.text).toContain("The tuner flickers");
    expect(emails[0]!.pictures).toHaveLength(2);
    expect(issues[0]!.body).toContain("2 pictures, sent privately.");
    const issue = JSON.stringify(issues[0]);
    for (const picture of emails[0]!.pictures)
      expect(issue).not.toContain(picture.base64);
    expect(issue).not.toMatch(/data:|base64|picture-1/);
  });

  it("files the message, and says no picture went, when they can't be sent", async () => {
    for (const [options, pictures] of [
      [{ email: "fails" }, [JPEG]],
      [{ email: "missing" }, [JPEG]],
      [{}, [url("<svg>")]],
      [{}, [JPEG, JPEG, JPEG, JPEG]],
    ] as const) {
      const { issues, emails, post } = setup(options);
      expect((await post({ message: "Hello", pictures })).body).toEqual({
        ok: true,
        issue: 41,
        pictures: 0,
      });
      expect(emails).toHaveLength(0);
      expect(issues[0]!.body).not.toContain("picture");
    }
  });

  it("makes no issue of a message with a key, or one marked private", async () => {
    const { issues, emails, post } = setup();
    const answer = { ok: true, issue: null, pictures: 1 };
    expect(
      (await post({ message: "ghp_" + "a".repeat(20), pictures: [JPEG] })).body,
    ).toEqual(answer);
    expect(
      (await post({ message: "Hi", private: true, pictures: [JPEG] })).body,
    ).toEqual(answer);
    expect(emails).toHaveLength(2);
    expect(issues).toHaveLength(0);
  });

  it("says the pictures went even when GitHub refuses the issue", async () => {
    const { post } = setup({ github: 500 });
    expect(await post({ message: "Hi", pictures: [JPEG] })).toEqual({
      status: 502,
      body: { error: "Couldn't file the issue.", pictures: 1 },
    });
  });

  it("keeps to the same sending limits", async () => {
    const { emails, post } = setup();
    for (let i = 0; i < FEEDBACK_LIMITS.perSenderPerHour; i++)
      await post({ message: `idea ${i}`, pictures: [JPEG] });
    expect((await post({ message: "more", pictures: [JPEG] })).status).toBe(
      429,
    );
    expect(emails).toHaveLength(FEEDBACK_LIMITS.perSenderPerHour);
  });

  it("refuses a request larger than a message and its pictures", async () => {
    const { emails, issues, post } = setup();
    const huge = "x".repeat(PROMPT_IMAGE_LIMITS.maxDataUrlChars * 4);
    await post({ message: "Hi", pictures: [huge] }).catch(() => {});
    expect(emails).toHaveLength(0);
    expect(issues).toHaveLength(0);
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
