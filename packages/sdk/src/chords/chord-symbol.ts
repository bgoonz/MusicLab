/**
 * A chord symbol in the plain letters the SDK reads: "B♭" → "Bb", "F♯m7♭5" → "F#m7b5", "C−7" → "C-7",
 * "CΔ7" → "Cmaj7", "Cø7" → "Cm7b5", "Cm6/9" → "Cm69". Anything else stays as written.
 */
export function plainSymbol(symbol: string): string {
  return symbol
    .replace(/♯/g, "#")
    .replace(/♭/g, "b")
    .replace(/−/g, "-")
    .replace(/[∆△]/g, "Δ")
    .replace(/Δ(?=\d)/, "maj")
    .replace(/ø7/, "m7b5")
    .replace(/(m|-)6\/9/, (_, minor: string) => `${minor}69`);
}

/**
 * Split a chord symbol into the chord and its slash bass, both in plain letters: "C/E" → ["C", "E"]. Only
 * a note name after the last "/" is a bass, so "C6/9" stays one chord (["C6/9", undefined]) and
 * "Am6/9/G" → ["Am69", "G"].
 */
export function splitSlash(text: string): [string, string | undefined] {
  const symbol = plainSymbol(text);
  const at = symbol.lastIndexOf("/");
  if (at > 0 && /^[A-Ga-g][#b]*$/.test(symbol.slice(at + 1)))
    return [symbol.slice(0, at), symbol.slice(at + 1)];
  return [symbol, undefined];
}
