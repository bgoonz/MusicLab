// A small Standard MIDI File reader for the score library build: notes per track, with the meter,
// key and tempo LilyPond writes. Mutopia's MIDI comes from LilyPond, so every time is exact.

/** @param {Uint8Array} bytes */
export function readMidi(bytes) {
  let p = 0;
  const u32 = () =>
    (bytes[p++] << 24) | (bytes[p++] << 16) | (bytes[p++] << 8) | bytes[p++];
  const u16 = () => (bytes[p++] << 8) | bytes[p++];
  const str = (n) => String.fromCharCode(...bytes.subarray(p, (p += n)));
  if (str(4) !== "MThd") throw new Error("not a MIDI file");
  const headerLength = u32();
  const format = u16();
  const trackCount = u16();
  const division = u16();
  p += headerLength - 6;
  const tracks = [];
  const meta = { timeSigs: [], keySigs: [], tempos: [] };
  for (let t = 0; t < trackCount; t++) {
    if (str(4) !== "MTrk") throw new Error("bad track");
    const end = u32() + p;
    let tick = 0;
    let status = 0;
    const open = new Map();
    const track = { name: "", notes: [] };
    const vlq = () => {
      let v = 0;
      for (;;) {
        const b = bytes[p++];
        v = (v << 7) | (b & 0x7f);
        if (!(b & 0x80)) return v;
      }
    };
    while (p < end) {
      tick += vlq();
      let b = bytes[p];
      if (b & 0x80) {
        status = b;
        p++;
      }
      const type = status & 0xf0;
      if (status === 0xff) {
        const kind = bytes[p++];
        const len = vlq();
        const data = bytes.subarray(p, p + len);
        p += len;
        if (kind === 0x03 && !track.name)
          track.name = new TextDecoder().decode(data);
        if (kind === 0x58)
          meta.timeSigs.push({ tick, num: data[0], den: 2 ** data[1] });
        if (kind === 0x59)
          meta.keySigs.push({
            tick,
            fifths: (data[0] << 24) >> 24,
            minor: data[1] === 1,
          });
        if (kind === 0x51)
          meta.tempos.push({
            tick,
            usPerQuarter: (data[0] << 16) | (data[1] << 8) | data[2],
          });
        if (kind === 0x2f) break;
      } else if (status === 0xf0 || status === 0xf7) {
        p += vlq();
      } else if (type === 0x90 || type === 0x80) {
        const key = bytes[p++];
        const vel = bytes[p++];
        const ch = status & 0x0f;
        const id = ch * 128 + key;
        if (type === 0x90 && vel > 0) {
          if (!open.has(id)) open.set(id, []);
          open.get(id).push({ tick, vel });
        } else {
          const starts = open.get(id);
          const s = starts?.shift();
          if (s)
            track.notes.push({
              start: s.tick,
              end: tick,
              pitch: key,
              channel: ch,
              vel: s.vel,
            });
        }
      } else if (type === 0xc0 || type === 0xd0) p += 1;
      else p += 2;
    }
    p = end;
    track.notes.sort((a, b) => a.start - b.start || a.pitch - b.pitch);
    tracks.push(track);
  }
  return { format, division, tracks, ...meta };
}
