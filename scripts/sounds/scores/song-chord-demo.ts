/** A short, staggered C–Am–F–G progression for the practice card and file-player test. */
export function songChordDemo() {
  const rate = 22050;
  const chords = [
    [48, 55, 60, 64],
    [45, 52, 57, 60],
    [41, 48, 53, 57],
    [43, 50, 55, 59],
  ];
  const samples = new Int16Array(rate * chords.length * 2);
  chords.forEach((chord, index) => {
    chord.forEach((midi, string) => {
      const start = Math.round((index * 2 + 0.12 + string * 0.035) * rate);
      const omega = 2 * Math.PI * 440 * 2 ** ((midi - 69) / 12);
      for (let i = 0; i < 1.55 * rate; i++) {
        const t = i / rate;
        const envelope =
          Math.min(1, 100 * t, (1.55 - t) * 15) * Math.exp(-1.3 * t);
        samples[start + i]! += Math.round(
          4600 *
            envelope *
            (Math.sin(omega * t) + 0.25 * Math.sin(2 * omega * t)),
        );
      }
    });
  });
  const header = Buffer.alloc(44);
  header.write("RIFF");
  header.writeUInt32LE(36 + samples.byteLength, 4);
  header.write("WAVEfmt ", 8);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(rate, 24);
  header.writeUInt32LE(rate * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write("data", 36);
  header.writeUInt32LE(samples.byteLength, 40);
  return Buffer.concat([header, Buffer.from(samples.buffer)]);
}
