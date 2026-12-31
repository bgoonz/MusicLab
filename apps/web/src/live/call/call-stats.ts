/**
 * Turning a peer connection's getStats() report into the few figures a musician cares about, and a
 * one-word quality. Pure functions, so they're tested without a browser.
 */

export type Quality = "good" | "fair" | "poor";

export interface CallStats {
  /** Network round trip, in ms. One-way delay is roughly half of this plus buffering. */
  rttMs: number | null;
  /** How much the other side's audio is held back to smooth out the network, in ms. */
  bufferMs: number | null;
  audioKbps: number | null;
  /** "host" (same network), "srflx"/"prflx" (direct across the internet) or "relay". */
  route: string | null;
  /** Audio packets lost on the way here, in the last interval, as a percentage. */
  lossPct: number | null;
  /** This side's audio lost on its way to them, as they report it, as a percentage. Steers the video; not shown. */
  lossOutPct: number | null;
  /** Audio the browser had to make up (heard as glitches), in the last interval, as a percentage. */
  glitchPct: number | null;
  /** The other person's video as it arrives. */
  videoIn: { width: number; height: number; fps: number } | null;
  /** Why this side is sending less video than it would like: "bandwidth", "cpu" or null. */
  limitedBy: "bandwidth" | "cpu" | null;
  quality?: Quality;
}

/** Running totals from the previous report, to turn counters into per-interval rates. */
export interface StatsSample {
  time: number;
  bytes: number;
  received: number;
  lost: number;
  samples: number;
  concealed: number;
}

type Entry = Record<string, unknown>;
const num = (value: unknown) =>
  typeof value === "number" && Number.isFinite(value) ? value : null;

export function readStats(
  report: { forEach(cb: (entry: Entry) => void): void },
  last: StatsSample | null,
): { stats: CallStats; sample: StatsSample | null } {
  const stats: CallStats = {
    rttMs: null,
    bufferMs: null,
    audioKbps: null,
    route: null,
    lossPct: null,
    lossOutPct: null,
    glitchPct: null,
    videoIn: null,
    limitedBy: null,
  };
  const byId = new Map<string, Entry>();
  report.forEach((entry) => byId.set(entry.id as string, entry));
  let selectedPairId: string | null = null;
  report.forEach((entry) => {
    if (
      entry.type === "transport" &&
      typeof entry.selectedCandidatePairId === "string"
    )
      selectedPairId = entry.selectedCandidatePairId;
  });
  let sample: StatsSample | null = null;
  report.forEach((entry) => {
    // The pair in use: the transport names it (Chrome, Safari); Firefox marks it "selected".
    const isPair =
      entry.type === "candidate-pair" &&
      (selectedPairId
        ? entry.id === selectedPairId
        : entry.state === "succeeded" && (entry.selected || entry.nominated));
    if (isPair) {
      const rtt = num(entry.currentRoundTripTime);
      if (rtt !== null) stats.rttMs = Math.round(rtt * 1000);
      const remote = byId.get(entry.remoteCandidateId as string);
      const localCandidate = byId.get(entry.localCandidateId as string);
      // A relay on either end means the call goes through a TURN server.
      if (remote || localCandidate)
        stats.route =
          localCandidate?.candidateType === "relay"
            ? "relay"
            : String(
                remote?.candidateType ?? localCandidate?.candidateType ?? "",
              );
    }
    if (entry.type === "inbound-rtp" && entry.kind === "audio") {
      const now: StatsSample = {
        time: num(entry.timestamp) ?? 0,
        bytes: num(entry.bytesReceived) ?? 0,
        received: num(entry.packetsReceived) ?? 0,
        lost: num(entry.packetsLost) ?? 0,
        samples: num(entry.totalSamplesReceived) ?? 0,
        concealed: num(entry.concealedSamples) ?? 0,
      };
      if (last && now.time > last.time) {
        stats.audioKbps = Math.round(
          ((now.bytes - last.bytes) * 8) / (now.time - last.time),
        );
        const got = now.received - last.received;
        const lost = Math.max(0, now.lost - last.lost);
        if (got + lost > 0) stats.lossPct = round1((lost / (got + lost)) * 100);
        const played = now.samples - last.samples;
        if (played > 0)
          stats.glitchPct = round1(
            (Math.max(0, now.concealed - last.concealed) / played) * 100,
          );
      }
      sample = now;
      const emitted = num(entry.jitterBufferEmittedCount) ?? 0;
      if (emitted > 0)
        stats.bufferMs = Math.round(
          ((num(entry.jitterBufferDelay) ?? 0) / emitted) * 1000,
        );
    }
    if (entry.type === "remote-inbound-rtp" && entry.kind === "audio") {
      const lost = num(entry.fractionLost);
      if (lost !== null) stats.lossOutPct = round1(lost * 100);
    }
    if (entry.type === "inbound-rtp" && entry.kind === "video") {
      const width = num(entry.frameWidth);
      const height = num(entry.frameHeight);
      if (width && height)
        stats.videoIn = {
          width,
          height,
          fps: Math.round(num(entry.framesPerSecond) ?? 0),
        };
    }
    if (entry.type === "outbound-rtp" && entry.kind === "video") {
      const reason = entry.qualityLimitationReason;
      if (reason === "bandwidth" || reason === "cpu") stats.limitedBy = reason;
    }
  });
  return { stats, sample };
}

const round1 = (n: number) => Math.round(n * 10) / 10;

/**
 * One word for how the call is going, judged on what a music lesson needs: audio that arrives whole
 * (loss and made-up audio are heard as glitches) and a delay short enough to talk over. Thresholds
 * follow Jitsi's connection quality (loss above 2 % is noticeable, above 8 % is poor).
 */
export function callQuality(
  stats: Pick<CallStats, "rttMs" | "lossPct" | "glitchPct">,
): Quality {
  const loss = stats.lossPct ?? 0;
  const glitch = stats.glitchPct ?? 0;
  const rtt = stats.rttMs ?? 0;
  if (loss > 8 || glitch > 8 || rtt > 400) return "poor";
  if (loss > 2 || glitch > 2 || rtt > 200) return "fair";
  return "good";
}

export function sameStats(a: CallStats, b: CallStats) {
  return (
    a.rttMs === b.rttMs &&
    a.bufferMs === b.bufferMs &&
    a.audioKbps === b.audioKbps &&
    a.route === b.route &&
    a.lossPct === b.lossPct &&
    a.glitchPct === b.glitchPct &&
    a.limitedBy === b.limitedBy &&
    a.quality === b.quality &&
    a.videoIn?.width === b.videoIn?.width &&
    a.videoIn?.height === b.videoIn?.height &&
    a.videoIn?.fps === b.videoIn?.fps
  );
}
