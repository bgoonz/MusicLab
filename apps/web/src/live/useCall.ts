import { useCallback, useEffect, useRef, useState } from "react";
import type { Firestore } from "firebase/firestore";
import { addSignal, clearSignals, setAnswer, setOffer, tuneOpus, watchSignals, type LiveRoom, type Role } from "../services/live";

/**
 * The video call for one side of a live lesson. Peer to peer: audio and video go straight between
 * the two browsers, so there's no media server to pay for. Public STUN servers find a direct
 * route; networks that block peer-to-peer traffic need a TURN relay, which isn't set up yet.
 */

/** Public STUN servers: enough for most networks. TURN relays (when configured) are added to these. */
export const STUN: RTCIceServer[] = [{ urls: ["stun:stun.cloudflare.com:3478", "stun:stun.l.google.com:19302"] }];

/** Stereo Opus at this rate is transparent for most instruments; speech calls use about 32. */
export const MUSIC_KBPS = 256;

export type CallStatus = "starting" | "waiting" | "connecting" | "connected" | "reconnecting" | "failed" | "ended";

export interface CallStats {
  /** Network round trip, in ms. One-way delay is roughly half of this plus buffering. */
  rttMs: number | null;
  /** How much the other side's audio is held back to smooth out the network, in ms. */
  bufferMs: number | null;
  audioKbps: number | null;
  /** "host" (same network), "srflx" (direct across the internet) or "relay". */
  route: string | null;
}

/**
 * Music mode turns off the browser's speech processing (echo cancellation, noise suppression and
 * automatic gain), which otherwise mutes sustained notes, pumps the volume and dulls the tone.
 * Without echo cancellation both people need headphones.
 */
export function audioConstraints(music: boolean): MediaTrackConstraints {
  return music
    ? { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: { ideal: 2 }, sampleRate: { ideal: 48_000 } }
    : { echoCancellation: true, noiseSuppression: true, autoGainControl: true };
}

const VIDEO: MediaTrackConstraints = { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } };

interface Options {
  db: Firestore;
  room: LiveRoom | null;
  role: Role | null;
  uid: string;
  /** This page's session id, already claimed in the room. */
  session: string;
  music: boolean;
  /** False once the lesson has ended or the page has handed over to another tab. */
  active: boolean;
  /** STUN plus any TURN relay servers (see useIceServers). */
  iceServers?: RTCIceServer[];
}

export function useCall({ db, room, role, uid, session, music, active, iceServers = STUN }: Options) {
  const [local, setLocal] = useState<MediaStream | null>(null);
  const [remote, setRemote] = useState<MediaStream | null>(null);
  const [status, setStatus] = useState<CallStatus>("starting");
  const [mediaError, setMediaError] = useState("");
  const [stats, setStats] = useState<CallStats | null>(null);
  const [micOn, setMicOn] = useState(true);
  const [cameraOn, setCameraOn] = useState(true);
  /** A data channel beside the media, for the shared metronome and clock sync. */
  const [channel, setChannel] = useState<RTCDataChannel | null>(null);
  const iceRef = useRef(iceServers);
  iceRef.current = iceServers;

  const peerRef = useRef<RTCPeerConnection | null>(null);
  const keyRef = useRef("");
  const answeredRef = useRef("");
  const pendingRef = useRef<RTCIceCandidateInit[]>([]);
  const stopSignalsRef = useRef<(() => void) | null>(null);
  const localRef = useRef<MediaStream | null>(null);
  const musicRef = useRef(music);

  const closePeer = useCallback(() => {
    stopSignalsRef.current?.();
    stopSignalsRef.current = null;
    peerRef.current?.close();
    peerRef.current = null;
    keyRef.current = "";
    answeredRef.current = "";
    pendingRef.current = [];
    setRemote(null);
    setStats(null);
    setChannel(null);
  }, []);

  const stopMedia = useCallback(() => {
    for (const track of localRef.current?.getTracks() ?? []) track.stop();
    localRef.current = null;
    setLocal(null);
  }, []);

  // Camera and microphone, once per active call.
  useEffect(() => {
    if (!active) return;
    let live = true;
    setMediaError("");
    musicRef.current = music;
    navigator.mediaDevices
      .getUserMedia({ audio: audioConstraints(music), video: VIDEO })
      .catch(() => navigator.mediaDevices.getUserMedia({ audio: audioConstraints(music), video: false }))
      .then((stream) => {
        if (!live) {
          for (const track of stream.getTracks()) track.stop();
          return;
        }
        localRef.current = stream;
        setLocal(stream);
        setCameraOn(stream.getVideoTracks().length > 0);
      })
      .catch((error: unknown) => {
        if (live) setMediaError(`Couldn't open your microphone: ${(error as Error).message}. Allow it in the browser's address bar and reload.`);
      });
    return () => {
      live = false;
      closePeer();
      stopMedia();
    };
    // Music mode changes swap the audio track below instead of restarting the call.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, closePeer, stopMedia]);

  // Switching between music and talk mode: a new microphone track with the other processing.
  useEffect(() => {
    const stream = localRef.current;
    if (!stream || musicRef.current === music) return;
    musicRef.current = music;
    let live = true;
    void navigator.mediaDevices.getUserMedia({ audio: audioConstraints(music) }).then(async (fresh) => {
      const track = fresh.getAudioTracks()[0];
      if (!live || !track) {
        for (const t of fresh.getTracks()) t.stop();
        return;
      }
      track.enabled = micOn;
      const old = stream.getAudioTracks()[0];
      const sender = peerRef.current?.getSenders().find((s) => s.track?.kind === "audio");
      if (sender) await sender.replaceTrack(track);
      if (old) {
        stream.removeTrack(old);
        old.stop();
      }
      stream.addTrack(track);
      setLocal(new MediaStream(stream.getTracks()));
    }).catch((error: unknown) => setMediaError(`Couldn't switch the microphone: ${(error as Error).message}`));
    return () => { live = false; };
  }, [music, micOn]);

  /** A fresh connection for one "hostSession:guestSession" key. */
  const newPeer = useCallback((key: string, stream: MediaStream, myRole: Role) => {
    closePeer();
    keyRef.current = key;
    const peer = new RTCPeerConnection({ iceServers: iceRef.current });
    peerRef.current = peer;
    for (const track of stream.getTracks()) peer.addTrack(track, stream);
    // The host opens the data channel (before the offer, so it's negotiated); the guest receives it.
    const ready = (dc: RTCDataChannel) => {
      dc.onopen = () => peerRef.current === peer && setChannel(dc);
      dc.onclose = () => peerRef.current === peer && setChannel(null);
    };
    if (myRole === "host") ready(peer.createDataChannel("lab", { ordered: true }));
    else peer.ondatachannel = (event) => ready(event.channel);
    peer.onicecandidate = (event) => {
      if (event.candidate && keyRef.current === key) void addSignal(db, room!.id, { key, from: myRole, uid, candidate: event.candidate.toJSON() }).catch(() => {});
    };
    peer.ontrack = (event) => setRemote(event.streams[0] ?? new MediaStream([event.track]));
    peer.onconnectionstatechange = () => {
      if (peerRef.current !== peer) return;
      const state = peer.connectionState;
      if (state === "connected") {
        setStatus("connected");
        void raiseAudioBitrate(peer);
      } else if (state === "disconnected") setStatus("reconnecting");
      else if (state === "failed") setStatus("failed");
      else if (state === "new" || state === "connecting") setStatus("connecting");
    };
    stopSignalsRef.current = watchSignals(db, room!.id, key, myRole === "host" ? "guest" : "host", (candidate) => {
      if (peerRef.current !== peer) return;
      if (peer.remoteDescription) void peer.addIceCandidate(candidate).catch(() => {});
      else pendingRef.current.push(candidate);
    });
    setStatus("connecting");
    return peer;
  }, [closePeer, db, room, uid]);

  const flushCandidates = useCallback(async (peer: RTCPeerConnection) => {
    for (const candidate of pendingRef.current.splice(0)) await peer.addIceCandidate(candidate).catch(() => {});
  }, []);

  const hostSession = room?.hostSession ?? null;
  const guestSession = room?.guestSession ?? null;
  const offerKey = room?.offer?.key ?? "";
  const answerKey = room?.answer?.key ?? "";

  // Host: offer a connection whenever a guest page (new or reloaded) is in the room.
  useEffect(() => {
    if (!active || role !== "host" || !local || !room) return;
    if (hostSession !== session) return;
    if (!guestSession) {
      if (!peerRef.current) setStatus("waiting");
      return;
    }
    const key = `${session}:${guestSession}`;
    if (keyRef.current === key) return;
    const peer = newPeer(key, local, "host");
    // Candidates for earlier connections aren't needed any more.
    void clearSignals(db, room.id, key).catch(() => {});
    void (async () => {
      const offer = await peer.createOffer();
      const sdp = tuneOpus(offer.sdp ?? "", MUSIC_KBPS);
      await peer.setLocalDescription({ type: "offer", sdp });
      if (peerRef.current === peer) await setOffer(db, room.id, { key, sdp });
    })().catch(() => peerRef.current === peer && setStatus("failed"));
  }, [active, role, local, room, hostSession, guestSession, session, newPeer, db]);

  // Host: take the guest's answer for the current connection.
  useEffect(() => {
    const peer = peerRef.current;
    const answer = room?.answer;
    if (role !== "host" || !peer || !answer || answer.key !== keyRef.current || answeredRef.current === answer.key) return;
    answeredRef.current = answer.key;
    void peer.setRemoteDescription({ type: "answer", sdp: answer.sdp }).then(() => flushCandidates(peer)).catch(() => peerRef.current === peer && setStatus("failed"));
  }, [role, room, answerKey, flushCandidates]);

  // Guest: answer the host's offer made for this page.
  useEffect(() => {
    if (!active || role !== "guest" || !local || !room?.offer) return;
    if (guestSession !== session) return;
    const { key, sdp: offerSdp } = room.offer;
    if (key !== `${hostSession}:${session}` || keyRef.current === key) return;
    const peer = newPeer(key, local, "guest");
    void (async () => {
      await peer.setRemoteDescription({ type: "offer", sdp: offerSdp });
      await flushCandidates(peer);
      const answer = await peer.createAnswer();
      const sdp = tuneOpus(answer.sdp ?? "", MUSIC_KBPS);
      await peer.setLocalDescription({ type: "answer", sdp });
      if (peerRef.current === peer) await setAnswer(db, room.id, { key, sdp });
    })().catch(() => peerRef.current === peer && setStatus("failed"));
  }, [active, role, local, room, offerKey, hostSession, guestSession, session, newPeer, flushCandidates, db]);

  // Guest waiting for the host's page.
  useEffect(() => {
    if (active && role === "guest" && local && !peerRef.current) setStatus(hostSession ? "connecting" : "waiting");
  }, [active, role, local, hostSession]);

  useEffect(() => {
    if (!active) {
      closePeer();
      setStatus("ended");
    }
  }, [active, closePeer]);

  // Connection quality, every two seconds.
  useEffect(() => {
    if (status !== "connected" && status !== "reconnecting") return;
    let last: { bytes: number; time: number } | null = null;
    const timer = setInterval(() => {
      const peer = peerRef.current;
      if (!peer) return;
      void peer.getStats().then((report) => {
        const next: CallStats = { rttMs: null, bufferMs: null, audioKbps: null, route: null };
        const byId = new Map<string, Record<string, unknown>>();
        report.forEach((entry: Record<string, unknown>) => byId.set(entry.id as string, entry));
        report.forEach((entry: Record<string, unknown>) => {
          if (entry.type === "candidate-pair" && entry.state === "succeeded" && (entry.nominated || entry.selected)) {
            if (typeof entry.currentRoundTripTime === "number") next.rttMs = Math.round(entry.currentRoundTripTime * 1000);
            const remoteCandidate = byId.get(entry.remoteCandidateId as string);
            if (remoteCandidate) next.route = String(remoteCandidate.candidateType ?? "");
          }
          if (entry.type === "inbound-rtp" && entry.kind === "audio") {
            const bytes = Number(entry.bytesReceived ?? 0);
            const time = Number(entry.timestamp ?? 0);
            if (last && time > last.time) next.audioKbps = Math.round(((bytes - last.bytes) * 8) / (time - last.time));
            last = { bytes, time };
            const emitted = Number(entry.jitterBufferEmittedCount ?? 0);
            if (emitted > 0) next.bufferMs = Math.round((Number(entry.jitterBufferDelay ?? 0) / emitted) * 1000);
          }
        });
        setStats(next);
      });
    }, 2000);
    return () => clearInterval(timer);
  }, [status]);

  const toggleMic = useCallback(() => {
    const next = !micOn;
    for (const track of localRef.current?.getAudioTracks() ?? []) track.enabled = next;
    setMicOn(next);
  }, [micOn]);

  const toggleCamera = useCallback(() => {
    const next = !cameraOn;
    for (const track of localRef.current?.getVideoTracks() ?? []) track.enabled = next;
    setCameraOn(next);
  }, [cameraOn]);

  const hangUp = useCallback(() => {
    closePeer();
    stopMedia();
    setStatus("ended");
  }, [closePeer, stopMedia]);

  return { local, remote, status, stats, mediaError, micOn, cameraOn, toggleMic, toggleCamera, hangUp, channel };
}

/** Browsers send far less than the negotiated maximum unless asked; ask for full music quality. */
async function raiseAudioBitrate(peer: RTCPeerConnection) {
  const sender = peer.getSenders().find((s) => s.track?.kind === "audio");
  if (!sender) return;
  try {
    const params = sender.getParameters();
    if (!params.encodings?.length) params.encodings = [{}];
    params.encodings[0]!.maxBitrate = MUSIC_KBPS * 1000;
    params.encodings[0]!.priority = "high";
    params.encodings[0]!.networkPriority = "high";
    await sender.setParameters(params);
  } catch {
    // Not every browser lets this change; the SDP request still applies.
  }
}
