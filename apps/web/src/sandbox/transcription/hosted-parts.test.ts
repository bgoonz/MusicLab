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
      /** The Worker's answers for a pass (/free/notes/again); the last one stays. */
      passes?: Response[];
      signedIn?: boolean;
      /** What the sign-in gives, ask by ask; an Error is a token that couldn't be renewed. */
      idTokens?: (string | Error)[];
      jobs?: Map<string, string>;
      /** How long the device sleeps during the first wait, in ms. */
      asleep?: number;
    } = {},
  ) {
    const asked: { path: string; body: unknown }[] = [];
    const sent: { url: string; init: RequestInit }[] = [];
    const replies = [
      ...(options.replies ?? [json({ pending: true }, 202), json(answer)]),
    ];
    const passes = [...(options.passes ?? [])];
    let clock = 0;
    const hear = createHostedParts({
      idToken: async () => {
        const next = options.idTokens?.shift();
        if (next instanceof Error) throw next;
        return next ?? (options.signedIn ? "id-token" : null);
      },
      storage: null,
      ticket: (async (path: string, init: { body: unknown }) => {
        asked.push({ path, body: init.body });
        if (path === "/free/notes/again") {
          const pass = passes.length > 1 ? passes.shift()! : passes[0]!;
          if (pass.type === "error") throw new TypeError("Failed to fetch");
          return pass.clone();
        }
        return (
          options.ticket ??
          json({ url: "https://notes.test/transcribe", token: "t.k" })
        );
      }) as never,
      fetch: (async (url: string, init: RequestInit) => {
        sent.push({ url, init });
        if (init.method === "POST") {
          if (options.start?.type === "error")
            throw new TypeError("Failed to fetch");
          return (
            options.start ?? json({ job: "job-0123456789abcdefghij" }, 202)
          );
        }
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
        clock += ms + (options.asleep ?? 0);
        options.asleep = 0;
      },
      now: () => clock,
    });
    return { hear, asked, sent };
  }

  it("sends a piano alone on a ticket for one", async () => {
    const reply = {
      notes: [
        { midi: 60, time: 0.5, duration: 0.4, instrument: "acoustic_piano" },
      ],
      drums: [],
      beats: [],
    };
    const { hear, asked, sent } = setup({
      signedIn: true,
      replies: [json(reply)],
    });
    const heard = await hear(samples, 22_050, {
      from: 0,
      to: 4,
      instruments: ["acoustic_piano"],
      piano: true,
    });
    expect(asked).toEqual([
      { path: "/free/notes/ticket", body: { piano: true } },
    ]);
    expect(sent[0]!.url).toBe(
      "https://notes.test/transcribe?instruments=acoustic_piano&piano=1",
    );
    expect(heard.parts).toMatchObject([
      { instrument: "acoustic_piano", notes: [{ midi: 60, time: 0.5 }] },
    ]);
    expect(heard).toMatchObject({ drums: [], beats: [], meter: null });
  });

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

  describe("when the Worker names the song in its ticket", () => {
    const ticket = () =>
      json({ url: "https://notes.test/transcribe", token: "t.k", song: "s-1" });
    const pass = (token = "p.1") =>
      json({ url: "https://notes.test/transcribe", token, expires: 1 });
    const cutOff = () => new Response('{"notes":[{"midi":4', { status: 200 });
    const gets = (t: ReturnType<typeof setup>) =>
      t.sent
        .filter((one) => one.init.method === "GET")
        .map((one) => [
          one.url.replace("https://notes.test/transcribe", ""),
          (one.init.headers as Record<string, string> | undefined)
            ?.Authorization ?? null,
        ]);
    const job = "/job-0123456789abcdefghij";

    it("asks for no pass when the notes arrive the usual way", async () => {
      const jobs = new Map<string, string>();
      const t = setup({ ticket: ticket(), jobs });
      expect((await t.hear(samples, 22_050, range)).meter).toBe(4);
      expect(t.asked.map((one) => one.path)).toEqual(["/free/notes/ticket"]);
      expect(gets(t)).toEqual([
        [job, null],
        [job, null],
      ]);
      expect(jobs.size).toBe(0);
    });

    it("fetches the notes again when their answer is cut off or its connection drops, with one ticket", async () => {
      for (const lost of [cutOff(), Response.error()]) {
        const t = setup({
          ticket: ticket(),
          passes: [pass()],
          replies: [lost, cutOff(), json(answer)],
        });
        expect((await t.hear(samples, 22_050, range)).meter).toBe(4);
        expect(t.asked).toEqual([
          { path: "/free/notes/ticket", body: { device: expect.any(String) } },
          {
            path: "/free/notes/again",
            body: { song: "s-1", device: expect.any(String) },
          },
        ]);
        expect(gets(t)).toEqual([
          [job, null],
          ["/again", "Bearer p.1"],
          ["/again", "Bearer p.1"],
        ]);
      }
    });

    it("finds the song again when the answer to sending it was lost: it isn't sent twice", async () => {
      for (const start of [
        Response.error(),
        new Response('{"jo', { status: 202 }),
      ]) {
        const t = setup({
          ticket: ticket(),
          start,
          passes: [pass()],
          replies: [json({ pending: true }, 202), json(answer)],
          signedIn: true,
        });
        expect((await t.hear(samples, 22_050, range)).meter).toBe(4);
        expect(t.asked[1]).toEqual({
          path: "/free/notes/again",
          body: { song: "s-1" },
        });
        expect(t.sent.filter((s) => s.init.method === "POST")).toHaveLength(1);
        expect(gets(t).map(([path]) => path)).toEqual(["/again", "/again"]);
      }
    });

    it("comes back to a song a closed page had sent, even while it was still being sent", async () => {
      for (const start of [
        undefined,
        new Promise<Response>(() => {}) as never as Response,
      ]) {
        const jobs = new Map<string, string>();
        const before = setup({
          ticket: ticket(),
          jobs,
          start,
          replies: [new Promise<Response>(() => {}) as never],
        });
        void before.hear(samples, 22_050, range);
        await vi.waitFor(() => expect(before.sent).toHaveLength(start ? 1 : 2));
        const taken = json({ detail: "Already taken." }, 404);
        const after = setup({
          jobs,
          passes: [pass()],
          replies: [...(start ? [] : [taken]), json(answer)],
        });
        expect((await after.hear(samples, 22_050, range)).meter).toBe(4);
        expect(after.asked.map((one) => one.path)).toEqual([
          "/free/notes/again",
        ]);
        expect(after.sent.every((s) => s.init.method === "GET")).toBe(true);
        expect(jobs.size).toBe(0);
      }
    });

    it("gets a new pass when one has run out, and asks again when asking fails in passing", async () => {
      const t = setup({
        ticket: ticket(),
        passes: [
          Response.error(),
          json({ error: "Too many requests" }, 429),
          pass("p.1"),
          pass("p.2"),
        ],
        replies: [
          cutOff(),
          json({ detail: "That pass has run out." }, 401),
          json(answer),
        ],
      });
      expect((await t.hear(samples, 22_050, range)).meter).toBe(4);
      expect(gets(t)).toEqual([
        [job, null],
        ["/again", "Bearer p.1"],
        ["/again", "Bearer p.2"],
      ]);
    });

    it("asks again when the Worker can't confirm the app or the sign-in can't be renewed just then, a few times only", async () => {
      const unconfirmed = () =>
        json({ code: "app_check", error: "Reload the page." }, 403);
      const t = setup({
        ticket: ticket(),
        idTokens: ["id-1", new Error("offline"), "id-2", "id-3"],
        passes: [unconfirmed(), pass()],
        replies: [cutOff(), json(answer)],
      });
      expect((await t.hear(samples, 22_050, range)).meter).toBe(4);
      expect(t.asked.slice(1)).toEqual([
        { path: "/free/notes/again", body: { song: "s-1" } },
        { path: "/free/notes/again", body: { song: "s-1" } },
      ]);
      const never = setup({
        ticket: ticket(),
        passes: [unconfirmed()],
        replies: [cutOff()],
      });
      await expect(never.hear(samples, 22_050, range)).rejects.toThrow(
        "Reload the page.",
      );
      expect(never.asked).toHaveLength(1 + 5);
    });

    it("says why when the notes are gone, and keeps nothing", async () => {
      const jobs = new Map<string, string>();
      const said = async (options: Parameters<typeof setup>[0]) =>
        setup({ ticket: ticket(), jobs, ...options })
          .hear(samples, 22_050, range)
          .then(
            () => "",
            (error: Error) => error.message,
          );
      expect(
        await said({
          replies: [cutOff()],
          passes: [json({ code: "notes_gone", error: "Too long ago." }, 404)],
        }),
      ).toBe("Too long ago.");
      // An older Worker, rolled back to meanwhile.
      expect(
        await said({
          replies: [cutOff()],
          passes: [json({ error: "Not found" }, 404)],
        }),
      ).toContain("connection dropped before they arrived");
      expect(
        await said({
          replies: [cutOff(), json({ detail: "The notes are gone." }, 404)],
          passes: [pass()],
        }),
      ).toBe("The notes are gone.");
      expect(
        await said({
          replies: [cutOff(), json({ detail: "Couldn't be written." }, 500)],
          passes: [pass()],
        }),
      ).toBe("Couldn't be written.");
      expect(jobs.size).toBe(0);
    });

    it("sends nothing after a refusal, and gives up at the deadline", async () => {
      const refused = setup({
        ticket: ticket(),
        start: json({ detail: "The song is too large." }, 413),
      });
      await expect(refused.hear(samples, 22_050, range)).rejects.toThrow(
        "too large",
      );
      expect(refused.asked).toHaveLength(1);
      const offline = setup({
        ticket: ticket(),
        start: Response.error(),
        passes: [Response.error()],
      });
      await expect(offline.hear(samples, 22_050, range)).rejects.toThrow(
        "took too long",
      );
      // A few seconds apart, then ten.
      expect(offline.asked.length).toBeLessThan(NOTES_WAIT_MS / 8000);
    });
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

  it("a device that slept past the deadline still asks for the notes", async () => {
    const t = setup({
      asleep: NOTES_WAIT_MS + 60_000,
      // No network yet as it wakes.
      replies: [Response.error(), json(answer)],
    });
    expect((await t.hear(samples, 22_050, range)).parts[0]!.instrument).toBe(
      "electric_bass",
    );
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
