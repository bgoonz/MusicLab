/**
 * Caption files (.vtt, .srt) from Zoom, Meet or a recorder carry a timestamp line per phrase.
 * Strip them so the AI reads only what was said (and fewer tokens are spent).
 */
/** `<v Speaker>text</v>` → `Speaker: text`. Other `<...>` tags go. A bare `<` stays. */
function cueText(line: string): string {
  let text = line;
  if (text.startsWith("<v")) {
    const gt = text.indexOf(">");
    if (gt > 2) {
      let i = 2;
      if (text[i] === ".") {
        i++;
        while (i < gt && text[i] !== " ") i++;
      }
      while (i < gt && text[i] === " ") i++;
      const speaker = text.slice(i, gt).trim();
      if (speaker) text = `${speaker}: ${text.slice(gt + 1)}`;
    }
  }
  let out = "";
  let i = 0;
  while (i < text.length) {
    const lt = text.indexOf("<", i);
    if (lt < 0) return (out + text.slice(i)).trim();
    const end = text.indexOf(">", lt + 1);
    if (end < 0) return (out + text.slice(lt)).trim();
    out += text.slice(i, lt);
    i = end + 1;
  }
  return out.trim();
}

export function tidyTranscript(text: string): string {
  const TIMESTAMP =
    /^\d{1,2}:\d{2}(:\d{2})?([.,]\d{1,3})?\s*-->\s*\d{1,2}:\d{2}(:\d{2})?([.,]\d{1,3})?/;
  if (
    !/^WEBVTT/.test(text.trimStart()) &&
    !text.split(/\r?\n/).some((line) => TIMESTAMP.test(line.trim()))
  )
    return text.trim();
  const out: string[] = [];
  let skippingNote = false;
  const all = text.split(/\r?\n/).map((raw) => raw.trim());
  for (const [i, line] of all.entries()) {
    if (!line) {
      skippingNote = false;
      continue;
    }
    if (skippingNote || /^WEBVTT/.test(line)) continue;
    if (/^(NOTE|STYLE|REGION)\b/.test(line)) {
      skippingNote = true;
      continue;
    }
    // A cue's number stands right above its time; anywhere else a number is what someone said.
    const nextIsTime = TIMESTAMP.test(all[i + 1] ?? "");
    if (TIMESTAMP.test(line) || (/^\d+$/.test(line) && nextIsTime)) continue;
    // A cue's own name (Teams numbers its cues with long ids): the line between a blank one and the time.
    if (!all[i - 1] && nextIsTime) continue;
    // <v Speaker>text</v> → "Speaker: text"; drop other cue tags.
    const voiced = cueText(line);
    // Consecutive lines from the same speaker read better joined.
    const prev = out.at(-1);
    const speaker = /^([^:]{1,40}):\s/.exec(voiced)?.[1];
    const prevSpeaker = prev ? /^([^:]{1,40}):\s/.exec(prev)?.[1] : undefined;
    if (prev && speaker && speaker === prevSpeaker)
      out[out.length - 1] =
        `${prev} ${voiced.slice(speaker.length + 1).trim()}`;
    else if (prev && !speaker && !prevSpeaker)
      out[out.length - 1] = `${prev} ${voiced}`;
    else out.push(voiced);
  }
  return out.join("\n");
}

/**
 * The words in a file someone chose, or null when it isn't text, such as a PDF or a Word document. Windows
 * programs save some text files as UTF-16, which begins with a mark of its own.
 */
export function fileText(bytes: Uint8Array): string | null {
  const [a, b] = bytes;
  const wide =
    a === 0xff && b === 0xfe
      ? "utf-16le"
      : a === 0xfe && b === 0xff
        ? "utf-16be"
        : null;
  const text = new TextDecoder(wide ?? "utf-8").decode(bytes);
  return text.startsWith("%PDF-") || text.includes("\0") ? null : text;
}
