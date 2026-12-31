import { describe, expect, it, vi } from "vitest";
import { createHostedParts, NOTES_WAIT_MS } from "./hosted-parts";

/** MuScriptor on the app's service (20 December 2026): a ticket, the song as a job, and the job asked after. */
describe("createHostedParts", () => {
  const samples = new Float32Array(22_050 * 4);
  const range = {
    from: 1,
    to: 3,
    instruments: ["electric_bass", "drums", "not_an_instrument"],
  };
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { "Content-Type": "application/json" },
    });
  const answer = {
    notes: [
      { midi: 40, time: 0.5, duration: 0.4, instrument: "electric_bass" },
    ],
    drums: [{ drum: "kick", time: 0.5, strength: 1 }],
    beats: [0.5, 1],
    downbeats: [0.5],
    meter: 4,
  };

  function setup(
    options: {
      ticket?: Response;
      start?: Response;
      replies?: Response[];
      jobs?: Map<string, string>;
    } = {},
  ) {
    const asked: { path: string; body: unknown }[] = [];
    const sent: { url: string; init: RequestInit }[] = [];
    const replies = [
      ...(options.replies ?? [json({ pending: true }, 202), json(answer)]),
    ];
    let clock = 0;
    const hear = createHostedParts({
      idToken: async () => null,
      storage: null,
      ticket: (async (path: string, init: { body: unknown }) => {
        asked.push({ path, body: init.body });
        return (
          options.ticket ??
          json({ url: "https://notes.test/transcribe", token: "t.k" })
        );
      }) as never,
      fetch: (async (url: string, init: RequestInit) => {
        sent.push({ url, init });
        if (init.method === "POST")
          return (
            options.start ?? json({ job: "job-0123456789abcdefghij" }, 202)
          );
        const reply = replies.shift() ?? json({ pending: true }, 202);
        // A dropped connection: fetch rejects.
        if (reply.type === "error") throw new TypeError("Failed to fetch");
        return reply;
      }) as never,
      ...(options.jobs
        ? {
            jobs: {
              get: (asked: string) => options.jobs!.get(asked) ?? null,
              set: (asked: string, job: string | null) =>
                void (job
                  ? options.jobs!.set(asked, job)
                  : options.jobs!.delete(asked)),
            },
          }
        : {}),
      wait: async (ms) => {
        clock += ms;
      },
      now: () => clock,
    });
    return { hear, asked, sent };
  }

  it("asks after a job kept from before a reload, with no new ticket and nothing sent", async () => {
    const jobs = new Map<string, string>();
    const never = new Promise<Response>(() => {});
    const before = setup({ jobs, replies: [never as never] });
    void before.hear(samples, 22_050, range);
    await vi.waitFor(() => expect(jobs.size).toBe(1));
    const after = setup({ jobs, replies: [json(answer)] });
    const heard = await after.hear(samples, 22_050, range);
    expect(heard.parts[0]!.instrument).toBe("electric_bass");
    expect(after.asked).toEqual([]);
    expect(after.sent.map((one) => one.init.method)).toEqual(["GET"]);
    expect(jobs.size).toBe(0);
  });

  it("asks the Worker for a ticket, sends the passage with the instruments named, and waits for the job", async () => {
    const t = setup();
    const heard = await t.hear(samples, 22_050, range);
    expect(t.asked).toEqual([
      { path: "/free/notes/ticket", body: { device: expect.any(String) } },
    ]);
    const [post, first, second] = t.sent;
    expect(post!.url).toBe(
      "https://notes.test/transcribe?instruments=electric_bass%2Cdrums",
    );
    expect(post!.init.headers).toMatchObject({
      Authorization: "Bearer t.k",
      "Content-Type": "audio/wav",
    });
    // Two seconds of mono 16-bit audio, as a WAV.
    expect((post!.init.body as Blob).size).toBe(44 + 2 * 22_050 * 2);
    expect(first!.url).toBe(
      "https://notes.test/transcribe/job-0123456789abcdefghij",
    );
    expect(second!.init.method).toBe("GET");
    // In the file's timeline: the passage started a second in.
    expect(heard.parts).toEqual([
      {
        instrument: "electric_bass",
        notes: [{ midi: 40, time: 1.5, duration: 0.4, velocity: 0.8 }],
      },
    ]);
    expect(heard.drums).toEqual([{ drum: "kick", time: 1.5, strength: 1 }]);
    expect(heard.meter).toBe(4);
  });

  it("sends a separated song as one WAV with a channel per part, and each part's instruments", async () => {
    const t = setup();
    const part = new Float32Array(22_050 * 4);
    await t.hear(samples, 22_050, {
      ...range,
      takes: [
        { samples: part, instruments: ["electric_bass"] },
        { samples: part, instruments: ["electric_piano"] },
        { samples: part, instruments: ["drums"] },
      ],
    });
    const [post] = t.sent;
    expect(post!.url).toBe(
      "https://notes.test/transcribe?instruments=electric_bass%2Cdrums&takes=electric_bass%7Celectric_piano%7Cdrums",
    );
    // Two seconds of three 16-bit channels: still one song, one ticket.
    expect((post!.init.body as Blob).size).toBe(44 + 3 * 2 * 22_050 * 2);
    expect(t.asked).toHaveLength(1);
  });

  it("sends a separated song's six parts as one WAV, for a model for each, and takes the same answer", async () => {
    const t = setup();
    const six = Array.from({ length: 6 }, () => new Float32Array(22_050 * 4));
    const heard = await t.hear(samples, 22_050, { ...range, six });
    const [post] = t.sent;
    expect(post!.url).toBe(
      "https://notes.test/transcribe?instruments=electric_bass%2Cdrums&parts=bass%7Cvocals%7Cguitar%7Cpiano%7Crest%7Cdrums",
    );
    expect((post!.init.body as Blob).size).toBe(44 + 6 * 2 * 22_050 * 2);
    expect(t.asked).toHaveLength(1);
    expect(heard.parts[0]!.notes).toHaveLength(1);
  });

  it("passes on the parts whose model failed, and leaves out a list it can't read", async () => {
    const fellBack = [{ part: "keys", wanted: "Tsumugi" }];
    const told = setup({ replies: [json({ ...answer, fellBack })] });
    expect((await told.hear(samples, 22_050, range)).fellBack).toEqual(
      fellBack,
    );
    for (const odd of [[], "keys", [{ part: "kazoo", wanted: "Tsumugi" }]]) {
      const t = setup({ replies: [json({ ...answer, fellBack: odd })] });
      expect(await t.hear(samples, 22_050, range)).not.toHaveProperty(
        "fellBack",
      );
    }
  });

  it("says why when the Worker gives no ticket (the month's budget spent), and sends nothing", async () => {
    const t = setup({
      ticket: json(
        {
          error:
            "Writing each instrument apart is used up for everyone this month.",
          code: "notes_monthly",
        },
        429,
      ),
    });
    await expect(t.hear(samples, 22_050, range)).rejects.toThrow(
      "used up for everyone this month",
    );
    expect(t.sent).toEqual([]);
  });

  it("says what the service said when it couldn't write the song", async () => {
    const refused = setup({
      start: json({ detail: "The song is too large." }, 413),
    });
    await expect(refused.hear(samples, 22_050, range)).rejects.toThrow(
      "The song is too large.",
    );
    const failed = setup({
      replies: [json({ detail: "That file could not be read as audio." }, 415)],
    });
    await expect(failed.hear(samples, 22_050, range)).rejects.toThrow(
      "could not be read as audio",
    );
  });

  it("keeps asking when one ask is refused in passing: the job goes on", async () => {
    const t = setup({
      replies: [
        new Response("Bad gateway", { status: 502 }),
        json({ error: "Too many requests" }, 429),
        json({ pending: true }, 202),
        new Response("", { status: 503 }),
        json(answer),
      ],
    });
    expect((await t.hear(samples, 22_050, range)).meter).toBe(4);
    expect(t.sent.filter((s) => s.init.method === "GET")).toHaveLength(5);
  });

  it("says the notes were lost on the way, not that none were heard, when the answer is cut off", async () => {
    const taken = () =>
      json({ detail: "That song's notes were already taken." }, 404);
    for (const cutOff of [
      new Response('{"notes":[{"midi":4', { status: 200 }),
      Response.error(),
    ]) {
      const t = setup({
        replies: [json({ pending: true }, 202), cutOff, taken()],
      });
      await expect(t.hear(samples, 22_050, range)).rejects.toThrow(
        "connection dropped before they arrived",
      );
    }
    // Never sent, or taken long ago: the service's own words.
    await expect(
      setup({ replies: [taken()] }).hear(samples, 22_050, range),
    ).rejects.toThrow("already taken");
  });

  it("takes the notes when a cut-off answer comes whole the next time", async () => {
    const t = setup({
      replies: [new Response('{"notes":[', { status: 200 }), json(answer)],
    });
    expect((await t.hear(samples, 22_050, range)).meter).toBe(4);
  });

  it("stops at once when the service says the job failed", async () => {
    const t = setup({
      replies: [json({ detail: "The notes couldn't be written down." }, 500)],
    });
    await expect(t.hear(samples, 22_050, range)).rejects.toThrow(
      "couldn't be written down",
    );
    expect(t.sent.filter((s) => s.init.method === "GET")).toHaveLength(1);
  });

  it("gives up at the deadline when every ask is refused", async () => {
    const t = setup({
      replies: Array.from(
        { length: 500 },
        () => new Response("", { status: 503 }),
      ),
    });
    await expect(t.hear(samples, 22_050, range)).rejects.toThrow(
      "took too long",
    );
  });

  it("gives up after a while on a job that never ends", async () => {
    const t = setup({ replies: [] });
    await expect(t.hear(samples, 22_050, range)).rejects.toThrow(
      "took too long",
    );
    const asks = t.sent.filter((s) => s.init.method === "GET").length;
    expect(asks).toBeGreaterThan(NOTES_WAIT_MS / 4000);
  });
});
