import { useCallback, useEffect, useRef, useState } from "react";
import { IS_NATIVE } from "../platform";
import type { Firestore } from "firebase/firestore";
import { micProblem, micProblemKind } from "../services/mic-access";
import { rawAudio } from "../services/raw-mic";
import {
  addSignal,
  clearSignals,
  setAnswer,
  setOffer,
  tuneOpus,
  watchSignals,
  type LiveRoom,
  type Role,
} from "../services/live";
import {
  callQuality,
  readStats,
  sameStats,
  type CallStats,
} from "./call-stats";

export type { CallStats } from "./call-stats";

/**
 * The video call for one side of a live lesson. Peer to peer: audio and video go straight between
 * the two browsers, so there's no media server to pay for. Public STUN servers find a direct
 * route; networks that block peer-to-peer traffic need the paid TURN relay (useIceServers).
 *
 * Audio comes first. It's sent at music quality with the highest priority, the video gives way
 * when the network or the computer can't keep up (a smaller picture first, never the sound), and a
 * dropped connection is repaired in place (an ICE restart) before anyone has to reload.
 */

/** Public STUN servers: enough for most networks. TURN relays (when configured) are added to these. */
export const STUN: RTCIceServer[] = [
  { urls: ["stun:stun.cloudflare.com:3478", "stun:stun.l.google.com:19302"] },
];

/** Stereo Opus at this rate is transparent for most instruments; speech calls use about 32. */
export const MUSIC_KBPS = 256;
/** The camera's ceiling: enough for a sharp 720p picture, leaving room for the audio on a slow uplink. */
const VIDEO_KBPS = 1500;
/** How long a dropped connection may try to recover by itself before it's repaired. */
const DISCONNECT_GRACE_MS = 4000;
/** ICE restarts tried before giving up and saying the connection failed. */
const MAX_RESTARTS = 4;
/** How long a restart waits for the route to come back before trying again. */
const RESTART_WAIT_MS = 15_000;

/**
 * "left": the other person left or closed their page (they said so on the way out), so there's
 * nothing wrong with the network; the call comes back when they do.
 */
export type CallStatus =
  | "starting"
  | "waiting"
  | "connecting"
  | "connected"
  | "reconnecting"
  | "left"
  | "failed"
  | "ended";

/**
 * Music mode turns off the browser's speech processing (echo cancellation, noise suppression and
 * automatic gain), which otherwise mutes sustained notes, pumps the volume and dulls the tone.
 * Without echo cancellation both people need headphones.
 */
export function audioConstraints(
  music: boolean,
  deviceId?: string | null,
): MediaTrackConstraints {
  const device = deviceId ? { deviceId: { exact: deviceId } } : {};
  return music
    ? rawAudio({
        channelCount: { ideal: 2 },
        sampleRate: { ideal: 48_000 },
        ...device,
      })
    : {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
        ...device,
      };
}

export function videoConstraints(
  deviceId?: string | null,
): MediaTrackConstraints {
  return {
    width: { ideal: 1280 },
    height: { ideal: 720 },
    frameRate: { ideal: 30 },
    ...(deviceId ? { deviceId: { exact: deviceId } } : {}),
  };
}

/** Messages the call itself sends on the data channel (the metronome sends its own). */
type CallMessage = { t: "bye" };

export interface Devices {
  audio: MediaDeviceInfo[];
  video: MediaDeviceInfo[];
}

const DEVICE_KEY = {
  audio: "practice-lab:live-mic",
  video: "practice-lab:live-camera",
} as const;
const SMOOTH_KEY = "practice-lab:live-smooth";

/**
 * "Smoother sound" holds the other person's audio and video back a little longer (a bigger jitter
 * buffer), which hides the gaps an uneven network leaves, at the cost of that much extra delay.
 * Browsers already pick the smallest buffer that copes, so this can only add delay: off by default.
 * Chrome, Edge and Firefox have `jitterBufferTarget`; elsewhere the setting isn't shown.
 */
export const SMOOTH_BUFFER_MS = 200;
export const canSmooth = () =>
  typeof RTCRtpReceiver !== "undefined" &&
  "jitterBufferTarget" in RTCRtpReceiver.prototype;

function applySmooth(peer: RTCPeerConnection | null, on: boolean) {
  for (const receiver of peer?.getReceivers() ?? []) {
    try {
      (
        receiver as RTCRtpReceiver & { jitterBufferTarget: number | null }
      ).jitterBufferTarget = on ? SMOOTH_BUFFER_MS : null;
    } catch {
      // Out of range or unsupported: the browser keeps its own choice.
    }
  }
}
function savedDevice(kind: "audio" | "video") {
  try {
    return localStorage.getItem(DEVICE_KEY[kind]);
  } catch {
    return null;
  }
}
function saveDevice(kind: "audio" | "video", id: string | null) {
  try {
    if (id) localStorage.setItem(DEVICE_KEY[kind], id);
    else localStorage.removeItem(DEVICE_KEY[kind]);
  } catch {
    // Without storage the choice lasts for this page.
  }
}

/** Speech filters mute sustained notes; `music` tells the browser's encoder what it's carrying. */
function hintAudio(track: MediaStreamTrack | undefined, music: boolean) {
  if (track && "contentHint" in track)
    track.contentHint = music ? "music" : "speech";
}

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

export function useCall({
  db,
  room,
  role,
  uid,
  session,
  music,
  active,
  iceServers = STUN,
}: Options) {
  const [local, setLocal] = useState<MediaStream | null>(null);
  const [remote, setRemote] = useState<MediaStream | null>(null);
  const [status, setStatus] = useState<CallStatus>("starting");
  const [mediaError, setMediaError] = useState("");
  const [stats, setStats] = useState<CallStats | null>(null);
  const [micOn, setMicOn] = useState(true);
  const [cameraOn, setCameraOn] = useState(true);
  const [everConnected, setEverConnected] = useState(false);
  const [devices, setDevices] = useState<Devices>({ audio: [], video: [] });
  const [audioInput, setAudioInputState] = useState<string | null>(() =>
    savedDevice("audio"),
  );
  const [videoInput, setVideoInputState] = useState<string | null>(() =>
    savedDevice("video"),
  );
  /** "Show detail": keep the picture sharp (sheet music, fingering) and let the frame rate give way. */
  const [detail, setDetail] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [smooth, setSmoothState] = useState(() => {
    try {
      return localStorage.getItem(SMOOTH_KEY) === "on";
    } catch {
      return false;
    }
  });
  const smoothRef = useRef(smooth);
  smoothRef.current = smooth;
  /** Set while the video is sent smaller because the network or the computer can't keep up. */
  const [videoReduced, setVideoReduced] = useState(false);
  /** A data channel beside the media, for the shared metronome, clock sync and saying goodbye. */
  const [channel, setChannel] = useState<RTCDataChannel | null>(null);
  const iceRef = useRef(iceServers);
  iceRef.current = iceServers;

  const peerRef = useRef<RTCPeerConnection | null>(null);
  const keyRef = useRef("");
  /** The last offer (guest) or answer (host) applied, so a restart's new description is noticed. */
  const appliedRef = useRef("");
  /** A connection the other person closed on purpose: not offered or answered again. */
  const goneRef = useRef("");
  const pendingRef = useRef<RTCIceCandidateInit[]>([]);
  const stopSignalsRef = useRef<(() => void) | null>(null);
  const localRef = useRef<MediaStream | null>(null);
  const cameraTrackRef = useRef<MediaStreamTrack | null>(null);
  const musicRef = useRef(music);
  const micOnRef = useRef(micOn);
  micOnRef.current = micOn;
  const cameraOnRef = useRef(cameraOn);
  cameraOnRef.current = cameraOn;
  /** They turned the camera off themselves (`cameraOn` is also false when there is no camera). */
  const cameraOffRef = useRef(false);
  const audioInputRef = useRef(audioInput);
  const videoInputRef = useRef(videoInput);
  const detailRef = useRef(detail);
  detailRef.current = detail;
  const restartsRef = useRef(0);
  const scaleRef = useRef(1);

  const closePeer = useCallback(() => {
    stopSignalsRef.current?.();
    stopSignalsRef.current = null;
    peerRef.current?.close();
    peerRef.current = null;
    keyRef.current = "";
    appliedRef.current = "";
    pendingRef.current = [];
    restartsRef.current = 0;
    scaleRef.current = 1;
    setVideoReduced(false);
    setRemote(null);
    setStats(null);
    setChannel(null);
  }, []);

  const stopMedia = useCallback(() => {
    for (const track of localRef.current?.getTracks() ?? []) track.stop();
    cameraTrackRef.current?.stop();
    cameraTrackRef.current = null;
    localRef.current = null;
    setLocal(null);
    setSharing(false);
  }, []);

  const refreshDevices = useCallback(() => {
    void navigator.mediaDevices
      ?.enumerateDevices?.()
      .then((list) => {
        // Labels are empty until the page has been allowed a device; those lists aren't worth showing.
        const audio = list.filter((d) => d.kind === "audioinput" && d.label);
        const video = list.filter((d) => d.kind === "videoinput" && d.label);
        setDevices((prev) =>
          sameDevices(prev.audio, audio) && sameDevices(prev.video, video)
            ? prev
            : { audio, video },
        );
      })
      .catch(() => {});
  }, []);

  /** Put `track` in place of the current track of its kind: in the stream, and on the wire without renegotiating. */
  const swapTrack = useCallback(async (track: MediaStreamTrack) => {
    const stream = localRef.current;
    if (!stream) {
      track.stop();
      return;
    }
    const kind = track.kind as "audio" | "video";
    const sender = peerRef.current
      ?.getSenders()
      .find((s) => s.track?.kind === kind);
    if (sender) await sender.replaceTrack(track);
    for (const old of kind === "audio"
      ? stream.getAudioTracks()
      : stream.getVideoTracks()) {
      stream.removeTrack(old);
      if (old !== cameraTrackRef.current) old.stop();
    }
    stream.addTrack(track);
    setLocal(new MediaStream(stream.getTracks()));
  }, []);

  /** A new microphone track, for a mode or device change or an unplugged device. */
  const reopenMic = useCallback(async () => {
    const fresh = await navigator.mediaDevices
      .getUserMedia({
        audio: audioConstraints(musicRef.current, audioInputRef.current),
      })
      // A saved device that's gone: fall back to the default.
      .catch(() =>
        navigator.mediaDevices.getUserMedia({
          audio: audioConstraints(musicRef.current),
        }),
      );
    const track = fresh.getAudioTracks()[0];
    if (!track || !localRef.current) {
      for (const t of fresh.getTracks()) t.stop();
      return;
    }
    track.enabled = micOnRef.current;
    hintAudio(track, musicRef.current);
    watchEnded(track);
    await swapTrack(track);
    refreshDevices();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- watchEnded is rebuilt each render and only reaches refs and reopen functions
  }, [swapTrack, refreshDevices]);

  const reopenCamera = useCallback(async () => {
    const fresh = await navigator.mediaDevices
      .getUserMedia({ video: videoConstraints(videoInputRef.current) })
      .catch(() =>
        navigator.mediaDevices.getUserMedia({ video: videoConstraints() }),
      );
    const track = fresh.getVideoTracks()[0];
    if (!track || !localRef.current) {
      for (const t of fresh.getTracks()) t.stop();
      return;
    }
    track.enabled = cameraOnRef.current;
    hintVideo(track, detailRef.current);
    cameraTrackRef.current?.stop();
    cameraTrackRef.current = track;
    watchEnded(track);
    // While sharing the screen, the new camera waits until the sharing stops.
    if (!sharingRef.current) await swapTrack(track);
    refreshDevices();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- watchEnded is rebuilt each render and only reaches refs and reopen functions
  }, [swapTrack, refreshDevices]);

  const sharingRef = useRef(false);
  sharingRef.current = sharing;

  /** An unplugged headset or camera ends its track; carry on with whatever is plugged in. */
  const watchEnded = (track: MediaStreamTrack) => {
    track.addEventListener("ended", () => {
      if (
        !localRef.current?.getTracks().includes(track) &&
        track !== cameraTrackRef.current
      )
        return;
      if (track.kind === "audio")
        void reopenMic().catch(() =>
          setMediaError(
            "Your microphone was disconnected. Plug it back in or choose another one.",
          ),
        );
      else void reopenCamera().catch(() => setCameraOn(false));
    });
  };

  // Camera and microphone, once per active call.
  useEffect(() => {
    if (!active) return;
    let live = true;
    setMediaError("");
    musicRef.current = music;
    const audio = audioConstraints(music, audioInputRef.current);
    const video = videoConstraints(videoInputRef.current);
    const devices = navigator.mediaDevices;
    devices
      .getUserMedia({ audio, video })
      // A saved device that's been unplugged, then no camera at all.
      .catch(() =>
        devices.getUserMedia({
          audio: audioConstraints(music),
          video: videoConstraints(),
        }),
      )
      .catch(() =>
        devices.getUserMedia({ audio: audioConstraints(music), video: false }),
      )
      .then((stream) => {
        if (!live) {
          for (const track of stream.getTracks()) track.stop();
          return;
        }
        hintAudio(stream.getAudioTracks()[0], music);
        const camera = stream.getVideoTracks()[0] ?? null;
        hintVideo(camera, detailRef.current);
        cameraTrackRef.current = camera;
        for (const track of stream.getTracks()) watchEnded(track);
        // Muted or camera off while this was opening, or before a rejoin: the new tracks stay off.
        for (const track of stream.getAudioTracks())
          track.enabled = micOnRef.current;
        if (camera) camera.enabled = !cameraOffRef.current;
        localRef.current = stream;
        setLocal(stream);
        setCameraOn(Boolean(camera?.enabled));
        refreshDevices();
      })
      .catch((error: unknown) => {
        if (live) setMediaError(mediaProblem(error));
      });
    navigator.mediaDevices.addEventListener?.("devicechange", refreshDevices);
    return () => {
      live = false;
      navigator.mediaDevices.removeEventListener?.(
        "devicechange",
        refreshDevices,
      );
      closePeer();
      stopMedia();
    };
    // Music mode and device changes swap a track below instead of restarting the call.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- music and device changes swap a track below instead of restarting the call
  }, [active, closePeer, stopMedia]);

  // Switching between music and talk mode: a new microphone track with the other processing.
  useEffect(() => {
    if (!localRef.current || musicRef.current === music) return;
    musicRef.current = music;
    void reopenMic().catch((error: unknown) =>
      setMediaError(
        `Couldn't switch the microphone: ${(error as Error).message}`,
      ),
    );
  }, [music, reopenMic]);

  const setAudioInput = useCallback(
    (id: string | null) => {
      audioInputRef.current = id;
      setAudioInputState(id);
      saveDevice("audio", id);
      if (!localRef.current) return;
      // What went wrong with the last choice isn't true of this one.
      setMediaError("");
      void reopenMic().catch((error: unknown) =>
        setMediaError(
          `Couldn't open that microphone: ${(error as Error).message}`,
        ),
      );
    },
    [reopenMic],
  );

  const setVideoInput = useCallback(
    (id: string | null) => {
      videoInputRef.current = id;
      setVideoInputState(id);
      saveDevice("video", id);
      if (!localRef.current) return;
      setMediaError("");
      void reopenCamera().catch((error: unknown) =>
        setMediaError(`Couldn't open that camera: ${(error as Error).message}`),
      );
    },
    [reopenCamera],
  );

  /** Set the video sender's encoding: its ceiling, priority below audio, and what gives way first. */
  const tuneVideo = useCallback(async (peer: RTCPeerConnection) => {
    const sender = peer.getSenders().find((s) => s.track?.kind === "video");
    if (!sender) return;
    try {
      const params = sender.getParameters();
      if (!params.encodings?.length) params.encodings = [{}];
      const encoding = params.encodings[0]!;
      const sharp = detailRef.current || sharingRef.current;
      encoding.maxBitrate = VIDEO_KBPS * 1000;
      encoding.priority = "low";
      encoding.networkPriority = "low";
      encoding.scaleResolutionDownBy = scaleRef.current;
      (
        params as RTCRtpSendParameters & { degradationPreference?: string }
      ).degradationPreference = sharp ? "maintain-resolution" : "balanced";
      await sender.setParameters(params);
    } catch {
      // Older browsers refuse some of these; the defaults still work.
    }
  }, []);

  /** A fresh connection for one "hostSession:guestSession" key. */
  const newPeer = useCallback(
    (key: string, stream: MediaStream, myRole: Role) => {
      closePeer();
      keyRef.current = key;
      const peer = new RTCPeerConnection({
        iceServers: iceRef.current,
        bundlePolicy: "max-bundle",
      });
      peerRef.current = peer;
      for (const track of stream.getTracks()) peer.addTrack(track, stream);
      // The host opens the data channel (before the offer, so it's negotiated); the guest receives it.
      const ready = (dc: RTCDataChannel) => {
        dc.onopen = () => peerRef.current === peer && setChannel(dc);
        dc.onclose = () => peerRef.current === peer && setChannel(null);
        dc.addEventListener("message", (event) => {
          let message: CallMessage | null = null;
          try {
            message = JSON.parse(String(event.data)) as CallMessage;
          } catch {
            return;
          }
          // The other person left on purpose: wait for them, without blaming the network.
          if (message?.t === "bye" && peerRef.current === peer) {
            goneRef.current = key;
            closePeer();
            setStatus("left");
          }
        });
      };
      if (myRole === "host")
        ready(peer.createDataChannel("lab", { ordered: true }));
      else peer.ondatachannel = (event) => ready(event.channel);
      peer.onicecandidate = (event) => {
        if (event.candidate && keyRef.current === key)
          void addSignal(db, room!.id, {
            key,
            from: myRole,
            uid,
            candidate: event.candidate.toJSON(),
          }).catch(() => {});
      };
      peer.ontrack = (event) =>
        setRemote(event.streams[0] ?? new MediaStream([event.track]));
      let graceTimer: ReturnType<typeof setTimeout> | undefined;
      peer.onconnectionstatechange = () => {
        if (peerRef.current !== peer) return;
        const state = peer.connectionState;
        clearTimeout(graceTimer);
        if (state === "connected") {
          restartsRef.current = 0;
          setStatus("connected");
          setEverConnected(true);
          void raiseAudioBitrate(peer);
          void tuneVideo(peer);
          applySmooth(peer, smoothRef.current);
        } else if (state === "disconnected") {
          setStatus("reconnecting");
          // Often a blip that heals by itself; if not, the host repairs the route.
          if (myRole === "host")
            graceTimer = setTimeout(
              () => restartIce(peer, key),
              DISCONNECT_GRACE_MS,
            );
        } else if (state === "failed") {
          if (myRole === "host" && restartsRef.current < MAX_RESTARTS) {
            setStatus("reconnecting");
            restartIce(peer, key);
          } else if (myRole === "guest" && restartsRef.current < MAX_RESTARTS) {
            // The host repairs it; the guest answers the new offer. Give up only after several tries.
            restartsRef.current++;
            setStatus("reconnecting");
            graceTimer = setTimeout(
              () =>
                peerRef.current === peer &&
                peer.connectionState === "failed" &&
                setStatus("failed"),
              20_000,
            );
          } else setStatus("failed");
        } else if (state === "new" || state === "connecting")
          setStatus((s) => (s === "reconnecting" ? s : "connecting"));
      };
      stopSignalsRef.current = watchSignals(
        db,
        room!.id,
        key,
        myRole === "host" ? "guest" : "host",
        (candidate) => {
          if (peerRef.current !== peer) return;
          if (peer.remoteDescription)
            void peer.addIceCandidate(candidate).catch(() => {});
          else pendingRef.current.push(candidate);
        },
      );
      setStatus("connecting");
      return peer;
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- restartIce is defined below and only reads refs
    [closePeer, db, room, uid, tuneVideo],
  );

  /**
   * Repair the route without dropping the call (the host's job): a new offer with fresh network
   * candidates goes through the room as usual and the guest answers it. Audio and video carry on as
   * soon as a route works again, with no new camera prompt and no reload.
   */
  const restartIce = (peer: RTCPeerConnection, key: string) => {
    if (peerRef.current !== peer || keyRef.current !== key) return;
    if (peer.connectionState === "connected") return;
    if (restartsRef.current >= MAX_RESTARTS) {
      setStatus("failed");
      return;
    }
    restartsRef.current++;
    // No answer in time (the other side is offline too): try again, and give up after the last try.
    setTimeout(() => {
      if (peerRef.current === peer && peer.connectionState !== "connected")
        restartIce(peer, key);
    }, RESTART_WAIT_MS);
    void (async () => {
      // An earlier restart's offer that was never answered is withdrawn first.
      if (peer.signalingState === "have-local-offer")
        await peer.setLocalDescription({ type: "rollback" });
      const offer = await peer.createOffer({ iceRestart: true });
      const sdp = tuneOpus(offer.sdp ?? "", MUSIC_KBPS);
      await peer.setLocalDescription({ type: "offer", sdp });
      if (peerRef.current === peer) await setOffer(db, room!.id, { key, sdp });
    })().catch(() => peerRef.current === peer && setStatus("failed"));
  };

  const flushCandidates = useCallback(async (peer: RTCPeerConnection) => {
    for (const candidate of pendingRef.current.splice(0))
      await peer.addIceCandidate(candidate).catch(() => {});
  }, []);

  const hostSession = room?.hostSession ?? null;
  const guestSession = room?.guestSession ?? null;
  const offerSdp = room?.offer?.sdp ?? "";
  const answerSdp = room?.answer?.sdp ?? "";

  // Host: offer a connection whenever a guest page (new or reloaded) is in the room.
  useEffect(() => {
    if (!active || role !== "host" || !local || !room) return;
    if (hostSession !== session) return;
    if (!guestSession) {
      if (!peerRef.current) setStatus("waiting");
      return;
    }
    const key = `${session}:${guestSession}`;
    if (keyRef.current === key || goneRef.current === key) return;
    const peer = newPeer(key, local, "host");
    // Candidates for earlier connections aren't needed any more.
    void clearSignals(db, room.id, key).catch(() => {});
    void (async () => {
      const offer = await peer.createOffer();
      const sdp = tuneOpus(offer.sdp ?? "", MUSIC_KBPS);
      await peer.setLocalDescription({ type: "offer", sdp });
      if (peerRef.current === peer) await setOffer(db, room.id, { key, sdp });
    })().catch(() => peerRef.current === peer && setStatus("failed"));
  }, [
    active,
    role,
    local,
    room,
    hostSession,
    guestSession,
    session,
    newPeer,
    db,
  ]);

  // Host: take the guest's answer for the current connection (the first one, or one to a restart).
  useEffect(() => {
    const peer = peerRef.current;
    const answer = room?.answer;
    if (
      role !== "host" ||
      !peer ||
      !answer ||
      answer.key !== keyRef.current ||
      appliedRef.current === answer.sdp
    )
      return;
    if (peer.signalingState !== "have-local-offer") return;
    appliedRef.current = answer.sdp;
    void peer
      .setRemoteDescription({ type: "answer", sdp: answer.sdp })
      .then(() => flushCandidates(peer))
      .catch(() => peerRef.current === peer && setStatus("failed"));
  }, [role, room, answerSdp, flushCandidates]);

  // Guest: answer the host's offer made for this page, and any restart of it.
  useEffect(() => {
    if (!active || role !== "guest" || !local || !room?.offer) return;
    if (guestSession !== session) return;
    const { key, sdp: offer } = room.offer;
    if (
      key !== `${hostSession}:${session}` ||
      goneRef.current === key ||
      appliedRef.current === offer
    )
      return;
    const existing = keyRef.current === key ? peerRef.current : null;
    if (existing && existing.signalingState !== "stable") return;
    const peer = existing ?? newPeer(key, local, "guest");
    appliedRef.current = offer;
    void (async () => {
      await peer.setRemoteDescription({ type: "offer", sdp: offer });
      await flushCandidates(peer);
      const answer = await peer.createAnswer();
      const sdp = tuneOpus(answer.sdp ?? "", MUSIC_KBPS);
      await peer.setLocalDescription({ type: "answer", sdp });
      if (peerRef.current === peer) await setAnswer(db, room.id, { key, sdp });
    })().catch(() => peerRef.current === peer && setStatus("failed"));
  }, [
    active,
    role,
    local,
    room,
    offerSdp,
    hostSession,
    guestSession,
    session,
    newPeer,
    flushCandidates,
    db,
  ]);

  // Guest waiting for the host's page.
  useEffect(() => {
    if (active && role === "guest" && local && !peerRef.current) {
      setStatus((s) =>
        s === "left" && room?.offer?.key === goneRef.current
          ? s
          : hostSession
            ? "connecting"
            : "waiting",
      );
    }
  }, [active, role, local, hostSession, room?.offer?.key]);

  useEffect(() => {
    if (!active) {
      closePeer();
      setStatus("ended");
    }
  }, [active, closePeer]);

  /** Tell the other side this page is going, so they wait for us instead of reporting a network fault. */
  const sayBye = useCallback(() => {
    const dc = peerRef.current ? channelRef.current : null;
    if (dc?.readyState === "open") {
      try {
        dc.send(JSON.stringify({ t: "bye" } satisfies CallMessage));
      } catch {
        /* closing anyway */
      }
    }
  }, []);
  const channelRef = useRef(channel);
  channelRef.current = channel;

  useEffect(() => {
    if (!active) return;
    window.addEventListener("pagehide", sayBye);
    return () => window.removeEventListener("pagehide", sayBye);
  }, [active, sayBye]);

  // Connection quality, every two seconds while the page is visible. Video gives way first: when the
  // network or the computer is the limit for a while, it's sent at half size (then a quarter); it
  // comes back once things are calm again. The status line only re-renders when a figure changes.
  useEffect(() => {
    if (status !== "connected" && status !== "reconnecting") return;
    let last: Parameters<typeof readStats>[1] = null;
    let strained = 0;
    let calm = 0;
    const timer = setInterval(() => {
      const peer = peerRef.current;
      if (!peer || document.visibilityState === "hidden") return;
      void peer
        .getStats()
        .then((report) => {
          if (peerRef.current !== peer) return;
          const { stats: next, sample } = readStats(report, last);
          last = sample;
          const withQuality = { ...next, quality: callQuality(next) };
          setStats((prev) =>
            prev && sameStats(prev, withQuality) ? prev : withQuality,
          );
          // Keep the sound whole: shrink the picture when sending video is what's straining.
          if (
            next.limitedBy === "bandwidth" ||
            next.limitedBy === "cpu" ||
            (next.lossPct ?? 0) > 5
          ) {
            calm = 0;
            if (++strained >= 3 && scaleRef.current < 4) {
              strained = 0;
              scaleRef.current *= 2;
              setVideoReduced(true);
              void tuneVideo(peer);
            }
          } else {
            strained = 0;
            if (scaleRef.current > 1 && ++calm >= 15) {
              calm = 0;
              scaleRef.current /= 2;
              setVideoReduced(scaleRef.current > 1);
              void tuneVideo(peer);
            }
          }
        })
        .catch(() => {});
    }, 2000);
    return () => clearInterval(timer);
  }, [status, tuneVideo]);

  // Detail mode and screen sharing change what the video keeps when it has to give way.
  useEffect(() => {
    hintVideo(cameraTrackRef.current, detail);
    if (peerRef.current) void tuneVideo(peerRef.current);
  }, [detail, sharing, tuneVideo]);

  useEffect(() => applySmooth(peerRef.current, smooth), [smooth]);
  const setSmooth = useCallback((on: boolean) => {
    setSmoothState(on);
    try {
      localStorage.setItem(SMOOTH_KEY, on ? "on" : "off");
    } catch {
      /* lasts for this page */
    }
  }, []);

  const toggleMic = useCallback(() => {
    const next = !micOnRef.current;
    for (const track of localRef.current?.getAudioTracks() ?? [])
      track.enabled = next;
    setMicOn(next);
  }, []);

  const toggleCamera = useCallback(() => {
    const next = !cameraOnRef.current;
    for (const track of localRef.current?.getVideoTracks() ?? [])
      track.enabled = next;
    if (cameraTrackRef.current) cameraTrackRef.current.enabled = next;
    cameraOffRef.current = !next;
    setCameraOn(next);
  }, []);

  /** Share the screen (sheet music, a score, a DAW) in place of the camera, and back. */
  const toggleShare = useCallback(async () => {
    if (sharingRef.current) {
      const camera = cameraTrackRef.current;
      setSharing(false);
      if (camera) await swapTrack(camera);
      return;
    }
    const display = (
      navigator.mediaDevices as MediaDevices & {
        getDisplayMedia?: MediaDevices["getDisplayMedia"];
      }
    ).getDisplayMedia;
    if (!display || !cameraTrackRef.current) return;
    try {
      const screen = await display.call(navigator.mediaDevices, {
        video: { frameRate: { ideal: 15 } },
        audio: false,
      });
      const track = screen.getVideoTracks()[0];
      if (!track) return;
      if ("contentHint" in track) track.contentHint = "detail";
      // The browser's own "Stop sharing" button ends the track.
      track.addEventListener("ended", () => {
        if (!sharingRef.current) return;
        setSharing(false);
        if (cameraTrackRef.current) void swapTrack(cameraTrackRef.current);
      });
      setSharing(true);
      await swapTrack(track);
    } catch (error) {
      if (
        (error as Error).name !== "NotAllowedError" &&
        (error as Error).name !== "AbortError"
      )
        setMediaError(`Couldn't share the screen: ${(error as Error).message}`);
    }
  }, [swapTrack]);

  const hangUp = useCallback(() => {
    sayBye();
    closePeer();
    stopMedia();
    setStatus("ended");
  }, [closePeer, stopMedia, sayBye]);

  return {
    local,
    remote,
    status,
    stats,
    mediaError,
    micOn,
    cameraOn,
    toggleMic,
    toggleCamera,
    hangUp,
    channel,
    everConnected,
    devices,
    audioInput,
    setAudioInput,
    videoInput,
    setVideoInput,
    detail,
    setDetail,
    sharing,
    toggleShare,
    canShare:
      typeof (
        navigator.mediaDevices as { getDisplayMedia?: unknown } | undefined
      )?.getDisplayMedia === "function",
    videoReduced,
    smooth,
    setSmooth,
    canSmooth: canSmooth(),
  };
}

function hintVideo(
  track: MediaStreamTrack | null | undefined,
  detail: boolean,
) {
  if (track && "contentHint" in track)
    track.contentHint = detail ? "detail" : "motion";
}

const sameDevices = (a: MediaDeviceInfo[], b: MediaDeviceInfo[]) =>
  a.length === b.length &&
  a.every((d, i) => d.deviceId === b[i]!.deviceId && d.label === b[i]!.label);

/** What went wrong opening the camera and microphone, in words that say what to do. */
export function mediaProblem(error: unknown, native = IS_NATIVE): string {
  const kind = micProblemKind(error);
  if (kind === "blocked")
    return native
      ? "Practice Lab doesn't have permission to use the microphone or camera. Turn them on in Settings › Practice Lab, then try again."
      : "The microphone or camera was blocked. Allow both in the site settings (the icon left of the address), then reload.";
  if (kind === "busy")
    return native
      ? "The microphone or camera is in use by another app or a call. Finish it, then try again."
      : "Your microphone is busy in another app (a DAW, Zoom or another tab). Close it there, then reload.";
  if (kind === "missing" || kind === "unavailable")
    return native
      ? "No microphone was found. Connect one, then try again."
      : "No microphone was found. Plug one in, then reload.";
  // The rest (no getUserMedia, the page's sound set for playback, anything unexpected) as for tools.
  return micProblem(error, native).text;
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
