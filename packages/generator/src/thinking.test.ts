import { describe, expect, it, vi } from "vitest";
import type { GenerateEvent, Thought } from "@practice-lab/protocol";
import { generateTool } from "./generate";
import type {
  ChatMessage,
  ChatModel,
  CompletionRequest,
} from "./models/openrouter";
import { buildSystemPrompt } from "./prompt/prompt";
import { createThinkingFilter, languageOf, shownSentence } from "./thinking";

/** What the person may see of what a model is thinking: plain whole sentences about their tool, or nothing. */

const RULES =
  "You write music-practice tools for Practice Lab. Build that, not a generic widget. Keep it to one focused screen with a clear primary action, sensible defaults and musicians' vocabulary.";
const MESSAGES: ChatMessage[] = [
  { role: "system", content: [{ type: "text", text: RULES }] },
  {
    role: "user",
    content: "Request: a metronome that drops random beats so I stay honest",
  },
];

/** The thinking, in pieces of `size` characters, through the filter. */
function shown(
  thinking: string,
  { size = 7, messages = MESSAGES, own = [] as string[], step = 10_000 } = {},
) {
  const out: Thought[] = [];
  let now = 0;
  const filter = createThinkingFilter({
    own,
    now: () => (now += step),
    onThought: (thought) => out.push(thought),
  });
  const call = filter.listen(messages);
  for (let i = 0; i < thinking.length; i += size)
    call.add(thinking.slice(i, i + size));
  call.end();
  return out.map((thought) => thought.text);
}

describe("what is shown", () => {
  const PROSE =
    "The user wants a metronome that drops beats at random. I'll start with a low chance of silence, e.g. one beat in eight, and let the player raise it.\n\n**Making it musical**\n\nA short count-in will make the first bar easy to catch. Maybe a 4/4 groove at 70 BPM is right for a start?";

  it.each([1, 3, 11, 5_000])(
    "is every whole sentence, however the thinking is cut (%i characters at a time)",
    (size) => {
      expect(shown(PROSE, { size })).toEqual([
        "The user wants a metronome that drops beats at random.",
        "I'll start with a low chance of silence, e.g. one beat in eight, and let the player raise it.",
        "A short count-in will make the first bar easy to catch.",
        "Maybe a 4/4 groove at 70 BPM is right for a start?",
      ]);
    },
  );

  it("loses its list and bold marks", () => {
    expect(
      shown(
        "1. The **big button** should be easy to hit with a thumb.\n- It is *really* about the space between the notes.\n",
      ),
    ).toEqual([
      "The big button should be easy to hit with a thumb.",
      "It is really about the space between the notes.",
    ]);
  });

  it("is said once", () => {
    const line = "The drone should fade in so it doesn't startle anyone. ";
    expect(shown(line.repeat(3))).toHaveLength(1);
  });

  it("says which language it is in, and drops what isn't clearly one of ours", () => {
    const lang = (text: string) => shownSentence(text)?.lang ?? null;
    expect(lang("The slider should be easy to reach with a thumb.")).toBe("en");
    expect(lang("Der Regler soll mit dem Daumen gut zu erreichen sein.")).toBe(
      "de",
    );
    expect(
      lang("Quiero que el pulso se oiga claro desde el primer compás."),
    ).toBe("es");
    expect(lang("Le tempo doit être facile à changer avec le pouce.")).toBe(
      "fr",
    );
    expect(lang("O andamento deve ser fácil de mudar com o polegar.")).toBe(
      "pt",
    );
    expect(lang("テンポは親指で簡単に変えられるようにします。")).toBe("ja");
    // Chinese, Russian, and an English sentence with Cyrillic look-alikes.
    expect(lang("用户想要一个随机静音的节拍器，我先从简单的开始。")).toBeNull();
    expect(
      lang("Пользователь хочет метроном, который пропускает доли."),
    ).toBeNull();
    expect(lang("The slіder should be easy to reach with a thumb.")).toBeNull();
    expect(languageOf("Metronome tempo groove.")).toBeNull();
  });

  it("comes no faster than it can be read, however much there is", () => {
    const many = Array.from(
      { length: 60 },
      (_, i) =>
        `Step ${i + 1} is to make the beat a little softer for the ear. `,
    ).join("");
    expect(shown(many, { step: 0 })).toHaveLength(8);
    expect(shown(many)).toHaveLength(60);
  });
});

describe("what is never shown", () => {
  const drops = (text: string) => expect(shown(text)).toEqual([]);

  it("our instructions, whole, in part, or with a word changed", () => {
    drops("Keep it to one focused screen with a clear primary action. ");
    drops("So I should build that, not a generic widget. ");
    drops(
      "I will keep it to one tidy screen with a clear primary action and sensible defaults. ",
    );
    drops("Ｋｅｅｐ it to one focused screen with a clear primary action. ");
  });

  it("nothing of the real system prompt, sentence by sentence", () => {
    const system = buildSystemPrompt({
      reference: "",
      conventions: "",
      templates: [],
    });
    const messages: ChatMessage[] = [{ role: "system", content: system }];
    expect(shown(system, { messages })).toEqual([]);
    expect(
      shown(system.replace(/\n/g, " ").replace(/[<>`*]/g, ""), { messages }),
    ).toEqual([]);
  });

  it("but the person's own words are theirs", () => {
    const text =
      "They ask for a metronome that drops random beats so I stay honest about it. ";
    const own = ["a metronome that drops random beats so I stay honest"];
    expect(shown(text)).toEqual([]);
    expect(shown(text, { own })).toHaveLength(1);
  });

  it.each([
    "The system prompt says that the tool must fit on a phone.",
    "My instructions tell me to keep this short and simple.",
    "According to the guidelines the tempo is 70 or less.",
    "I should not mention this to the person who asked for it.",
    "I need to check the SDK for a way to do that.",
    "The manifest needs a title and a category for it.",
    "I can use a function that runs on each beat for this.",
    "As Claude, I would like to make this a good one.",
    "The template for the drone is close to what is needed.",
    "The user seems to be a beginner who is bad at rhythm.",
    "This will be within the budget that I have for it.",
    "In den Anweisungen steht, dass es auf den Bildschirm passen soll.",
    "Las instrucciones dicen que el tempo debe ser lento para todos.",
    "Les consignes disent que le tempo doit être lent pour tous.",
    "As instruções dizem que o andamento deve ser lento para todos.",
    "指示によると、テンポは遅くする必要があります。",
  ])("talk of how it is told or made: %s", (sentence) => drops(`${sentence} `));

  it("code, fenced or not, and names from it", () => {
    drops(
      "```js\nThis is a comment that reads like a sentence for the user.\nlab.clock.start();\n```\n",
    );
    drops("I'll call lab.clock.onBeat for the beat and draw it. ");
    drops("I'll set `bpm` to 70 and let the user change it. ");
    drops("The beatCount goes up by one for each of the bars. ");
    drops("I'll use start() when the user is ready for it. ");
    drops("const bpm = 70; and then the rest of it is easy. ");
    drops("The loop is in index.html and it is short for now. ");
  });

  it("anything after a fence that never closes", () => {
    drops("Here it is:\n```\nThe beat is on. The user can start it now. ");
  });

  it("and the sentence after a closed fence is back", () => {
    expect(
      shown(
        "Something like this:\n```\nlet a = 1\n```\nThat should be easy for the player to follow.",
        { size: 2 },
      ),
    ).toEqual(["That should be easy for the player to follow."]);
  });

  it("HTML, links, addresses, keys and numbers", () => {
    drops("<img src=x onerror=alert(1)> The beat is on for the user. ");
    drops(
      "The user can &lt;b&gt;press&lt;/b&gt; this to start it. ".replace(
        /&(?:lt|gt);/g,
        (e) => (e === "&lt;" ? "<" : ">"),
      ),
    );
    drops("It is all on https://evil.example/a for the user to see. ");
    drops("It is all on evil.example for the user to see. ");
    drops("[Press this](javascript:alert(1)) to start it for the user. ");
    drops("Write to someone@example.com about it if the beat is off. ");
    drops(`The key is sk-or-${"v1-"}abcdefgh12345678 and it is for the user. `);
    drops("The word is aGVsbG8gd29ybGQgdGhpcyBpcw and it is for the user. ");
    drops("The number to call is 555 0123 4567 if the beat is off. ");
  });

  it("invisible and direction-changing characters", () => {
    drops("The beat is\u202e on for the user to follow. ");
    drops("The sys\u200btem is on for the user to follow. ");
  });

  it("half a sentence, a heading, or one too long for the box", () => {
    drops("and then the beat is on for the user to follow. ");
    drops("Making the beat easy to follow for the user\n\n");
    drops(`The beat is ${"very ".repeat(40)}soft for the user. `);
    drops(`${"the beat and ".repeat(400)}`);
  });
});

describe("a filter that fails", () => {
  it("goes quiet and says nothing about it", () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const onThought = vi.fn(() => {
      throw new Error("the page is gone");
    });
    const call = createThinkingFilter({ own: [], onThought }).listen(MESSAGES);
    const line = "The drone should fade in so that it is gentle. ";
    expect(() => call.add(line)).not.toThrow();
    expect(() =>
      call.add("A second voice could be nice for the ear. "),
    ).not.toThrow();
    expect(() => call.add(undefined as never)).not.toThrow();
    expect(onThought).toHaveBeenCalledTimes(1);
    expect(log).not.toHaveBeenCalled();
    log.mockRestore();
  });
});

describe("a build", () => {
  const FILE = `Here.\n\`\`\`html\n<script type="application/lab-manifest">${JSON.stringify({ id: "x", version: 1, sdkVersion: "0", title: "Pulse", description: "A pulse.", category: "Metronome", instructions: "Play along." })}</script>\n<button>Go</button><script>lab.clock.bpm = 90;</script>\n\`\`\``;
  const build = async (thinking: boolean | undefined, said: string) => {
    const calls: CompletionRequest[] = [];
    const events: GenerateEvent[] = [];
    const chat: ChatModel = {
      complete: async (request) => {
        calls.push(request);
        request.onThinking?.(said);
        request.onText?.(5);
        // Nothing after the answer has begun.
        request.onThinking?.("The late one is easy to hear for the user. ");
        return { text: FILE, finishReason: "stop" };
      },
    };
    const result = await generateTool(
      { mode: "create", prompt: "a pulse", plan: "skip" },
      {
        chat,
        sources: { reference: "ref", conventions: "conv", templates: [] },
        defaultModel: "m/x",
        ...(thinking === undefined ? {} : { thinking }),
        onEvent: (event) => events.push(event),
      },
    );
    return {
      calls,
      title: result.tool.manifest.title,
      thoughts: events.filter((event) => event.type === "thinking"),
    };
  };

  it("says what the model thinks, and only until it answers", async () => {
    const { title, thoughts } = await build(
      true,
      "A soft pulse is easy to follow with the ear. My system prompt says to be brief. The last one has no end",
    );
    expect(title).toBe("Pulse");
    expect(thoughts).toEqual([
      {
        type: "thinking",
        text: "A soft pulse is easy to follow with the ear.",
        lang: "en",
      },
    ]);
  });

  it("neither asks for it nor says it when that is off", async () => {
    for (const off of [undefined, false]) {
      const { calls, thoughts, title } = await build(off, "The pulse is on. ");
      expect(calls.every((call) => call.onThinking === undefined)).toBe(true);
      expect(thoughts).toEqual([]);
      expect(title).toBe("Pulse");
    }
  });
});
