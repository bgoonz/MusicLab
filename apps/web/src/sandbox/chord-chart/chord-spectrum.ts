/** Estimate simultaneous notes from a Blackman-windowed Web Audio spectrum.
 * Find actual peaks between FFT bins, then discount the partials of lower strings before
 * accepting another fundamental. Octave doublings are immaterial to the chord checker.
 */
export function chordPitches(db: Float32Array, binHz: number): number[] {
  const peaks: { hz: number; amplitude: number }[] = [];
  let loudest = 0;
  for (
    let i = Math.max(1, Math.floor(45 / binHz));
    i < db.length - 1 && i * binHz < 3500;
    i++
  ) {
    const [left, mid, right] = [db[i - 1]!, db[i]!, db[i + 1]!];
    if (mid < -76 || mid <= left || mid < right) continue;
    const offset = (0.5 * (left - right)) / (left - 2 * mid + right);
    const hz = (i + (Number.isFinite(offset) ? offset : 0)) * binHz;
    const amplitude = 10 ** (mid / 20);
    peaks.push({ hz, amplitude });
    loudest = Math.max(loudest, amplitude);
  }
  const fundamentals: typeof peaks = [];
  for (const peak of peaks) {
    if (peak.amplitude < Math.max(0.0008, loudest * 0.075)) continue;
    let residual = peak.amplitude;
    for (const lower of fundamentals) {
      const ratio = peak.hz / lower.hz;
      const harmonic = Math.round(ratio);
      if (
        harmonic >= 2 &&
        harmonic <= 12 &&
        Math.abs(1200 * Math.log2(ratio / harmonic)) < 40
      ) {
        residual -= (lower.amplitude * 1.5) / harmonic;
      }
    }
    if (residual >= loudest * 0.075) fundamentals.push(peak);
  }
  return fundamentals
    .map(({ hz }) => 69 + 12 * Math.log2(hz / 440))
    .filter((pitch) => Math.abs(pitch - Math.round(pitch)) <= 0.45)
    .map(Math.round)
    .slice(0, 12);
}
