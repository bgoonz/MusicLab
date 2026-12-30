/**
 * Split a chord symbol into the chord and its slash bass: "C/E" → ["C", "E"]. Only a note name after the
 * last "/" is a bass, so "C6/9" stays one chord (["C6/9", undefined]) and "Am6/9/G" → ["Am6/9", "G"].
 */
export function splitSlash(symbol: string): [string, string | undefined] {
  const at = symbol.lastIndexOf("/");
  if (at > 0 && /^[A-Ga-g][#b]*$/.test(symbol.slice(at + 1)))
    return [symbol.slice(0, at), symbol.slice(at + 1)];
  return [symbol, undefined];
}
