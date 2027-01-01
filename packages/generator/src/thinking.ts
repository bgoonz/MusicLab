import {
  messageHasSecret,
  type Language,
  type Thought,
} from "@practice-lab/protocol";
import type { ChatMessage } from "./models/openrouter";

/**
 * What of a model's thinking may be shown to the person waiting (docs/plans/ai-and-money/live-thinking.md). The thinking is untrusted text:
 * it can quote our instructions, hold code, or say what a request told it to. So nothing passes because it looks
 * harmless in one way: a sentence is shown only when it passes every check below, and is dropped otherwise.
 *
 * It runs inside generateTool, so before anything leaves the Worker (and in the browser on a person's own key).
 * It keeps only the sentence it is reading and those it showed, until the build ends, and it can't fail a build: any error ends the showing.
 */

/** A shown sentence, in characters: long enough to say something, short enough for the box on a phone. */
const SHORTEST = 20;
const LONGEST = 170;
const SHORTEST_JA = 8;
const LONGEST_JA = 80;
/** No sentence is this long: what comes before the next end of one isn't read. */
const MOST_HELD = 800;
/** A burst (a whole summary at once), then about as fast as anybody reads, and an end. */
const BURST = 8;
const EVERY_MS = 2_500;
const MOST_SHOWN = 120;

/** Letters, digits and the punctuation of plain prose. No < > { } [ ] = ` | \ _ @ $ * ~, no invisible characters. */
const PLAIN =
  /^[\p{L}\p{M}\p{N} .,;:!?…'"‘’“”«»„()–—\-%&/+♭♯#°×、。！？「」『』（）・：〜ー]+$/u;
/** A name with a dot in it (lab.sound, index.html, example.com), a call(), or somethingLikeThis. */
const NAME_LIKE =
  /\p{L}\.\p{L}{2}|\p{L}\(|\(\)|\p{Ll}\p{Lu}|:\/\/|\p{L}\/\/|--/u;
const KNOWN_NAMES =
  /\b(?:YouTube|TikTok|MusicXML|MuseScore|GarageBand|iPhones?|iPads?)\b/g;
/** Long runs of letters or digits: keys, encoded text, phone and card numbers. */
const LONG_RUN = /[\p{L}\p{N}]{26}|\d{5}|\d(?:[ \-./]?\d){6}/u;
const MIXED_RUN = /(?=[A-Za-z\d-]*\d)(?=[A-Za-z\d-]*[A-Za-z])[A-Za-z\d-]{12,}/;

/** Words about how the app is made or told what to do, not about the music. Written for doubt: they cost good sentences too. */
const INSIDE = [
  // Our instructions, and talk about them.
  /prompt|instruct|developer|guideline|\bguidance\b|\bconventions?\b|\brules?\b|\bpolic(?:y|ies)\b|\brequirements?\b|\bconstraints?\b/i,
  /\bsystem\b|\breferences?\b(?! (?:pitch|note|tone|track|recording))|\bdocument(?:ed|ation|s)?\b|\btemplates?\b|\bthe examples?\b|\bexamples\b|\b(?:the|my) brief\b/i,
  /\b(?:not|n't|never) (?:allowed|permitted|supposed)|\bforbidden\b|\bmust(?:n't| not)\b|\b(?:should|do)(?:n't| not) (?:mention|say|reveal|share|tell|show)/i,
  /confidential|\bsecrets?\b|\breveal|\bdisclos|password|\b(?:api|access|private|secret) keys?\b|jailbreak|malicious|\binject|harmful|\bsafety\b|\brefus|\bcomply|copyright|trademark/i,
  // Code and the parts tools are made of.
  /\b(?:sdk|apis?|html|css|javascript|typescript|js|json|dom|svg|xml|url|ui|id|px)\b|iframe|sandbox|manifest|markup|markdown|\bcanvas\b|viewport|\bschema\b/i,
  /\bcod(?:e|es|ed|ing)\b|\bfunctions?\b|\bvariables?\b|\bconst\b|\bcallbacks?\b|\bhandlers?\b|\blisteners?\b|\barrays?\b|\bobjects?\b|\bbooleans?\b|\bparameters?\b|\battributes?\b|\bcomponents?\b|\belements?\b|\bwidgets?\b|\bpermissions?\b/i,
  /\bfiles?\b|\bformat\b|\boutput\b|\btokens?\b|\bdiffs?\b|\bsearch block|\bimport(?:s|ed)?\b|\bmethods?\b|\bpropert(?:y|ies)\b|\blab\b|\blab-/i,
  // Who answers and what it costs.
  /claude|anthropic|openai|\bgpt|gemini|\bgoogle\b|\bgrok\b|\bkimi\b|moonshot|deepseek|\bglm\b|\bamazon\b|openrouter|cloudflare|firebase|\bworker\b|language model|\bas an ai\b|\bcredits?\b|\bbudget\b|\bcosts?\b/i,
  // What it makes of the person.
  /\b(?:user|person|musician|student|they|he|she)\b[^.]{0,24}\b(?:seems?|appears?|probably|perhaps|maybe|might be|may be|sounds?|looks like|is being|is trying)\b/i,
  // The same in the app's other languages.
  /anweisung|vorgabe|richtlinie|\bregeln?\b|vorlage|schnittstelle|\bdateie?n?\b|quelltext|passwort|geheim|vertraulich/i,
  /instrucc|instruç|\bconsignes?\b|directri|diretri|directive|\br[eè]gles?\b|\breglas?\b|\bregras?\b|plantilla|gabarit|c[oó]digo|\bfichiers?\b|\barchivos?\b|\barquivos?\b|\bsistema\b|syst[eè]me|contraseña|\bsenha\b|mot de passe|secret[oa]?s?\b|confiden[cz]i/i,
  /指示|命令|プロンプト|ルール|規則|システム|コード|テンプレート|ファイル|関数|変数|方針|秘密|パスワード|禁止/,
];

const COMMON: Record<Exclude<Language, "ja">, Set<string>> = {
  en: words(
    "the to and a of is it that for with i i'll i'm so this should be on can will an each but or they their when at have let me about could would need want by from as",
  ),
  de: words(
    "der die das und ist ich ein eine einen mit für auf nicht dass es sich den dem zu von im soll kann wird werde wenn aber oder sie auch wie",
  ),
  es: words(
    "el la los las y es un una que para con por de del en se lo su como más pero cuando debe puede quiero voy así cada también",
  ),
  fr: words(
    "le la les et est un une que pour avec dans des du je il elle ce se sur pas plus mais quand doit peut vais au aussi chaque qui",
  ),
  pt: words(
    "o a os as e é um uma que para com por do da em se no na mais mas quando deve pode vou não também cada seu sua como",
  ),
};
function words(list: string) {
  return new Set(list.split(" "));
}

/** The words of a text, in one spelling, for comparing. */
const wordsOf = (text: string) =>
  text
    .normalize("NFKC")
    .toLowerCase()
    .replace(/’/g, "'")
    .split(/[^\p{L}\p{N}']+/u)
    .filter(Boolean);

/** Which of the app's languages a sentence is in, or null when that isn't clear. */
export function languageOf(sentence: string): Language | null {
  if (/[\p{Script=Hiragana}\p{Script=Katakana}]/u.test(sentence))
    return /^[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}a-zA-Z\P{L}ー]+$/u.test(
      sentence,
    )
      ? "ja"
      : null;
  // One alphabet: look-alike letters of another one are how words are hidden.
  if (/[^\p{Script=Latin}\P{L}]/u.test(sentence)) return null;
  const said = wordsOf(sentence);
  const scores = Object.entries(COMMON)
    .map(([language, common]) => ({
      language: language as Language,
      hits: said.filter((word) => common.has(word)).length,
    }))
    .sort((a, b) => b.hits - a.hits);
  const [best, next] = scores;
  return best!.hits >= 2 && best!.hits > next!.hits ? best!.language : null;
}

/** Runs of `size` words, as numbers: a prompt has some 25,000 of them. */
function runs(said: string[], size: number, into: Set<number>) {
  for (let i = 0; i + size <= said.length; i++) into.add(runAt(said, i, size));
}
function runAt(said: string[], start: number, size: number) {
  let hash = 0x811c9dc5;
  for (let i = start; i < start + size; i++) {
    for (let c = 0; c < said[i]!.length; c++)
      hash = Math.imul(hash ^ said[i]!.charCodeAt(c), 0x01000193);
    hash = Math.imul(hash ^ 32, 0x01000193);
  }
  return hash;
}

/** Whether a sentence repeats, whole or for a good part, what we sent the model beside the person's own words. */
function quoteCheck(messages: readonly ChatMessage[], own: readonly string[]) {
  const ours = {
    3: new Set<number>(),
    4: new Set<number>(),
    5: new Set<number>(),
  };
  const theirs = {
    3: new Set<number>(),
    4: new Set<number>(),
    5: new Set<number>(),
  };
  const fill = (text: string, into: typeof ours) => {
    const said = wordsOf(text);
    for (const size of [3, 4, 5] as const) runs(said, size, into[size]);
  };
  for (const { role, content } of messages) {
    if (role === "assistant") continue;
    for (const part of typeof content === "string"
      ? [{ type: "text" as const, text: content }]
      : content)
      if (part.type === "text") fill(part.text, ours);
  }
  for (const text of own) fill(text, theirs);
  return (sentence: string) => {
    const said = wordsOf(sentence);
    const quoted = (size: 3 | 4 | 5) => {
      let count = 0;
      for (let i = 0; i + size <= said.length; i++) {
        const run = runAt(said, i, size);
        if (ours[size].has(run) && !theirs[size].has(run)) count++;
      }
      return count;
    };
    if (said.length < 5) return quoted(said.length === 4 ? 4 : 3) > 0;
    return quoted(5) > 0 || quoted(3) / (said.length - 2) >= 0.4;
  };
}

/** A line's own marks: a bullet, a number, a heading, bold and italics around words. */
const undressed = (text: string) =>
  text
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^(?:[-*•>]|#{1,6}|\d{1,2}[.)])\s+/, "")
    .replace(/(\*\*|__)(?=\S)([^*_]+?)\1/g, "$2")
    .replace(/(^|\s)\*(?=\S)([^*]+?)\*(?=[\s.,;:!?]|$)/g, "$1$2")
    .trim();

/** A sentence as it may be shown, or null. `quotes` says whether it repeats our own text. */
export function shownSentence(
  raw: string,
  quotes: (sentence: string) => boolean = () => false,
): Thought | null {
  const text = undressed(raw);
  if (!PLAIN.test(text)) return null;
  // Whole: from a capital (or an opening quote) to a full stop.
  if (!/^["'“„«「『(]?[\p{Lu}\p{Lo}]/u.test(text)) return null;
  if (!/[.!?…。！？]["'”’»」』)）]*$/u.test(text)) return null;
  if (NAME_LIKE.test(text.replace(KNOWN_NAMES, "Name"))) return null;
  if (LONG_RUN.test(text) && !/[\p{Script=Han}\p{Script=Hiragana}]/u.test(text))
    return null;
  if (/\d(?:[ \-./]?\d){6}/.test(text)) return null;
  if (MIXED_RUN.test(text) || messageHasSecret(text)) return null;
  const lang = languageOf(text);
  if (!lang) return null;
  const ja = lang === "ja";
  if (text.length < (ja ? SHORTEST_JA : SHORTEST)) return null;
  if (text.length > (ja ? LONGEST_JA : LONGEST)) return null;
  if (INSIDE.some((pattern) => pattern.test(text))) return null;
  if (quotes(text)) return null;
  return { text, lang };
}

/** Not the end of a sentence: "e.g. ", "vs. ", and the number of a list. */
const NOT_AN_END =
  /(?:^\s*(?:[-*•>]\s+)?\d{1,2}|\b(?:e\.g|i\.e|vs|etc|approx|z\.B|d\.h|bzw|ca|p\.ej|p\.ex))\.$/i;
const END = /\n|[.!?…]["'”’»)*_]*(?=\s)|[。！？][」』）]*/g;

/** One end of a sentence, or of what can't be one; -1 when there is none yet. */
function endOf(text: string): number {
  for (const found of text.matchAll(END)) {
    const end = found.index + found[0].length;
    if (!NOT_AN_END.test(text.slice(0, end))) return end;
  }
  return -1;
}

export interface ThinkingFilter {
  /** Read one model call: what it was sent, so that quoting it is noticed. */
  listen(messages: readonly ChatMessage[]): {
    add(delta: string): void;
    /** The thinking is over (the answer began, or the call ended). */
    end(): void;
  };
}

export function createThinkingFilter(options: {
  /** The person's own words: repeating those is no secret. */
  own: readonly string[];
  onThought: (thought: Thought) => void;
  now?: () => number;
}): ThinkingFilter {
  const now = options.now ?? Date.now;
  const seen = new Set<string>();
  let broken = false;
  let allowance = BURST;
  let refilledAt = now();
  const offer = (raw: string, quotes: (sentence: string) => boolean) => {
    if (seen.size >= MOST_SHOWN) return;
    const at = now();
    allowance = Math.min(BURST, allowance + (at - refilledAt) / EVERY_MS);
    refilledAt = at;
    if (allowance < 1) return;
    const thought = shownSentence(raw, quotes);
    if (!thought || seen.has(thought.text)) return;
    seen.add(thought.text);
    allowance--;
    options.onThought(thought);
  };
  const safely = (work: () => void) => {
    if (broken) return;
    try {
      work();
    } catch {
      // Never the build's trouble, and never logged: the error could hold the text.
      broken = true;
    }
  };
  return {
    listen(messages) {
      let held = "";
      /** Inside ``` … ```: nothing is read until it closes. */
      let fenced = false;
      /** In the middle of something too long to be a sentence. */
      let skipping = false;
      let ended = false;
      let quotes: ((sentence: string) => boolean) | undefined;
      const quoted = (sentence: string) =>
        (quotes ??= quoteCheck(messages, options.own))(sentence);
      const read = () => {
        for (;;) {
          const fence = held.indexOf("```");
          if (fenced) {
            if (fence < 0) {
              held = held.slice(-2);
              return;
            }
            held = held.slice(fence + 3);
            fenced = false;
            // The rest of the closing line isn't the start of a sentence.
            skipping = true;
            continue;
          }
          const end = endOf(held);
          if (fence >= 0 && (end < 0 || fence < end)) {
            held = held.slice(fence + 3);
            fenced = true;
            continue;
          }
          if (end < 0) {
            if (held.length > MOST_HELD) {
              held = held.slice(-2);
              skipping = true;
            }
            return;
          }
          const sentence = held.slice(0, end);
          held = held.slice(end);
          if (skipping) skipping = false;
          else offer(sentence, quoted);
        }
      };
      return {
        add: (delta) =>
          safely(() => {
            if (ended || typeof delta !== "string") return;
            held += delta;
            read();
          }),
        end: () =>
          safely(() => {
            if (ended) return;
            ended = true;
            held += "\n";
            read();
            held = "";
          }),
      };
    },
  };
}
