/** Text as a search compares it: lower case, and without accents, which many people leave out on a phone. */
export const searchable = (text: string) =>
  text
    .normalize("NFD")
    // The accents of Latin letters only: か and が stay two different sounds.
    .replace(/[\u0300-\u036f]/g, "")
    .normalize("NFC")
    .toLowerCase();

/** Whether every word appears in one of the texts, "changes" also as "change". */
export function matchesQuery(
  query: string,
  ...texts: (string | undefined)[]
): boolean {
  const haystack = searchable(texts.join(" "));
  return searchable(query)
    .split(/\s+/)
    .filter(Boolean)
    .every(
      (word) =>
        haystack.includes(word) ||
        (/..[^s]s$/.test(word) && haystack.includes(word.slice(0, -1))),
    );
}
