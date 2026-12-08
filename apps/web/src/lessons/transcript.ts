/**
 * Caption files (.vtt, .srt) from Zoom, Meet or a recorder carry a timestamp line per phrase.
 * Strip them so the AI reads only what was said (and fewer tokens are spent).
 */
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
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) {
      skippingNote = false;
      continue;
    }
    if (skippingNote || /^WEBVTT/.test(line)) continue;
    if (/^(NOTE|STYLE|REGION)\b/.test(line)) {
      skippingNote = true;
      continue;
    }
    if (TIMESTAMP.test(line) || /^\d+$/.test(line)) continue;
    // <v Speaker>text</v> → "Speaker: text"; drop other cue tags.
    const voiced = line
      .replace(/^<v(?:\.[^ >]+)?\s+([^>]+)>/, "$1: ")
      .replace(/<[^>]+>/g, "")
      .trim();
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
