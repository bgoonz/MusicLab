import { describe, expect, it } from "vitest";
import { callQuality, readStats } from "./call-stats";

const report = (entries: Record<string, unknown>[]) => ({
  forEach: (cb: (e: Record<string, unknown>) => void) => entries.forEach(cb),
});

describe("readStats", () => {
  const base = (
    t: number,
    bytes: number,
    received: number,
    lost: number,
    samples: number,
    concealed: number,
  ) => [
    { id: "T", type: "transport", selectedCandidatePairId: "P2" },
    {
      id: "P1",
      type: "candidate-pair",
      state: "succeeded",
      nominated: true,
      currentRoundTripTime: 0.5,
      remoteCandidateId: "R1",
      localCandidateId: "L1",
    },
    {
      id: "P2",
      type: "candidate-pair",
      state: "succeeded",
      currentRoundTripTime: 0.042,
      remoteCandidateId: "R2",
      localCandidateId: "L2",
    },
    { id: "R2", type: "remote-candidate", candidateType: "srflx" },
    { id: "L2", type: "local-candidate", candidateType: "relay" },
    {
      id: "A",
      type: "inbound-rtp",
      kind: "audio",
      timestamp: t,
      bytesReceived: bytes,
      packetsReceived: received,
      packetsLost: lost,
      totalSamplesReceived: samples,
      concealedSamples: concealed,
      jitterBufferDelay: 4,
      jitterBufferEmittedCount: 100,
    },
    {
      id: "V",
      type: "inbound-rtp",
      kind: "video",
      frameWidth: 1280,
      frameHeight: 720,
      framesPerSecond: 29.6,
    },
    {
      id: "O",
      type: "outbound-rtp",
      kind: "video",
      qualityLimitationReason: "bandwidth",
    },
  ];

  it("uses the transport's selected pair and spots a relay on our side", () => {
    const { stats } = readStats(report(base(1000, 0, 0, 0, 0, 0)), null);
    expect(stats.rttMs).toBe(42);
    expect(stats.route).toBe("relay");
    expect(stats.bufferMs).toBe(40);
    expect(stats.videoIn).toEqual({ width: 1280, height: 720, fps: 30 });
    expect(stats.limitedBy).toBe("bandwidth");
    expect(stats.lossPct).toBeNull();
  });

  it("reads what the other person loses of this side's sound", () => {
    const { stats } = readStats(
      report([
        {
          id: "RA",
          type: "remote-inbound-rtp",
          kind: "audio",
          fractionLost: 0.08,
        },
        {
          id: "RV",
          type: "remote-inbound-rtp",
          kind: "video",
          fractionLost: 0.5,
        },
      ]),
      null,
    );
    expect(stats.lossOutPct).toBe(8);
    expect(stats.lossPct).toBeNull();
  });

  it("turns counters into rates for the last interval", () => {
    const first = readStats(report(base(1000, 0, 0, 0, 0, 0)), null);
    const { stats } = readStats(
      report(base(3000, 64_000, 95, 5, 96_000, 960)),
      first.sample,
    );
    expect(stats.audioKbps).toBe(256);
    expect(stats.lossPct).toBe(5);
    expect(stats.glitchPct).toBe(1);
  });
});

describe("callQuality", () => {
  it("rates a lesson by lost audio and delay", () => {
    expect(callQuality({ rttMs: 40, lossPct: 0, glitchPct: 0.5 })).toBe("good");
    expect(callQuality({ rttMs: 250, lossPct: 0, glitchPct: 0 })).toBe("fair");
    expect(callQuality({ rttMs: 40, lossPct: 3, glitchPct: 0 })).toBe("fair");
    expect(callQuality({ rttMs: 40, lossPct: 0, glitchPct: 12 })).toBe("poor");
  });
});
