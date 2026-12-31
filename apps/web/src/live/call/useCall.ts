import { useCallback, useEffect, useRef, useState } from "react";
import { IS_NATIVE } from "../../platform";
import type { Firestore } from "firebase/firestore";
import { readInTime } from "../../services/firestore/queued-write";
import { micProblem, micProblemKind } from "../../services/sound/mic-access";
import {
  addSignal,
  clearSignals,
  setAnswer,
  setOffer,
  tuneOpus,
  watchSignals,
  type LiveRoom,
  type Role,
} from "../../services/lessons/live";
import {
  callQuality,
  readStats,
  sameStats,
  type CallStats,
} from "./call-stats";

import {
  audioConstraints,
  micNeedsReopening,
  openMedia,
  openNewest,
  videoConstraints,
} from "../mic-and-camera/open-media";
import type { MediaOn } from "../this-tab";
import { addMedia, senderFor, sendVideo, withTrack } from "./peer-media";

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
/** How long an unanswered call says "Connecting…": the other page may be closed, and only its last visit is known. */
const NO_ANSWER_MS = 12_000;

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

/** Messages the call itself sends on the data channel (the metronome sends its own). */
type CallMessage =
  | { t: "bye" }
  /** The guest has a picture to send now, which takes a new offer from the host. Older pages ignore it. */
  | { t: "offer" }
  /** The host is about to end the lesson: the guest sends its last words, then answers. Older pages ignore it. */
  | { t: "ending" }
  | { t: "ready-to-end" };

/** How long the host waits for the guest's last words before ending the lesson anyway. */
const LAST_WORDS_MS = 1_000;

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
  /** The microphone and camera as the page opens, on or off (default: both on). */
  startWith?: Pick<MediaOn, "mic" | "camera">;
  /** STUN plus any TURN relay servers (see useIceServers). */
  iceServers?: RTCIceServer[];
  /** The host is ending the lesson: send the last words, then resolve. */
  onEnding?: () => Promise<void>;
}

export function useCall({
  db,
  room,
  role,
  uid,
  session,
  music,
  active,
  startWith = { mic: true, camera: true },
  iceServers = STUN,
  onEnding,
}: Options) {
  const onEndingRef = useRef(onEnding);
  onEndingRef.current = onEnding;
  /** Waiting for the guest's "ready-to-end". */
  const guestReadyRef = useRef(() => {});
  const [local, setLocal] = useState<MediaStream | null>(null);
  const [remote, setRemote] = useState<MediaStream | null>(null);
  const [status, setStatus] = useState<CallStatus>("starting");
  const [mediaError, setMediaError] = useState("");
  /** The call has no sound or picture to send: opening them failed. `retryMedia` opens them again. */
  const [mediaFailed, setMediaFailed] = useState(false);
  const [mediaAttempt, setMediaAttempt] = useState(0);
  const retryMedia = useCallback(() => setMediaAttempt((n) => n + 1), []);
  const mediaFailedRef = useRef(mediaFailed);
  mediaFailedRef.current = mediaFailed;
  const [stats, setStats] = useState<CallStats | null>(null);
  const [micOn, setMicOn] = useState(startWith.mic);
  const [cameraOn, setCameraOn] = useState(startWith.camera);
  /** False once they turned the camera off themselves (`cameraOn` is also false when there is no camera). */
  const [cameraWanted, setCameraWanted] = useState(startWith.camera);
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
  /** The stream this side's sound was sent with: a camera that comes later is sent as part of it. */
  const sentRef = useRef<MediaStream | null>(null);
  /** A new offer is wanted (the host makes it, the guest asks for it), as soon as one can be made. */
  const offerAgainRef = useRef(false);
  const stopSignalsRef = useRef<(() => void) | null>(null);
  const localRef = useRef<MediaStream | null>(null);
  const cameraTrackRef = useRef<MediaStreamTrack | null>(null);
  /** The mode the microphone was opened in, and the mode wanted now. */
  const musicRef = useRef(music);
  const wantMusicRef = useRef(music);
  const roleRef = useRef(role);
  roleRef.current = role;
  const roomIdRef = useRef("");
  roomIdRef.current = room?.id ?? "";
  wantMusicRef.current = music;
  const micOnRef = useRef(micOn);
  micOnRef.current = micOn;
  const cameraOnRef = useRef(cameraOn);
  cameraOnRef.current = cameraOn;
  const cameraOffRef = useRef(!cameraWanted);
  const audioInputRef = useRef(audioInput);
  const videoInputRef = useRef(videoInput);
  /** How often a microphone and a camera were asked for: an answer that isn't the newest is dropped (openNewest). */
  const micAsksRef = useRef(0);
  const cameraAsksRef = useRef(0);
  const detailRef = useRef(detail);
  detailRef.current = detail;
  const restartsRef = useRef(0);
  const scaleRef = useRef(1);
  /** The microphones there were at the last look, to notice the chosen one coming back. */
  const micsRef = useRef<string[]>([]);
  const recoveringMicRef = useRef(false);
  /** What was last said about a lost microphone, to take it back once there is one. */
  const micLostRef = useRef("");
  const channelRef = useRef(channel);
  channelRef.current = channel;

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

  /** Before the host ends the lesson: the guest's last words are in, or a second has passed. */
  const askLastWords = useCallback(async () => {
    const dc = peerRef.current ? channelRef.current : null;
    if (dc?.readyState !== "open") return;
    const answer = new Promise<void>((resolve) => {
      guestReadyRef.current = resolve;
    });
    try {
      dc.send(JSON.stringify({ t: "ending" } satisfies CallMessage));
    } catch {
      return;
    }
    await readInTime(answer, LAST_WORDS_MS).answer;
  }, []);

  const closePeer = useCallback(() => {
    stopSignalsRef.current?.();
    stopSignalsRef.current = null;
    peerRef.current?.close();
    peerRef.current = null;
    keyRef.current = "";
    appliedRef.current = "";
    pendingRef.current = [];
    offerAgainRef.current = false;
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

  const refreshDevices = useCallback(async () => {
    await navigator.mediaDevices
      ?.enumerateDevices?.()
      .then((list) => {
        micsRef.current = list
          .filter((d) => d.kind === "audioinput" && d.deviceId)
          .map((d) => d.deviceId);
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
    const peer = peerRef.current;
    if (peer && kind === "audio")
      await senderFor(peer, "audio")?.replaceTrack(track);
    else if (peer && (await sendVideo(peer, sentRef.current ?? stream, track)))
      offerAgain(peer);
    for (const old of kind === "audio"
      ? stream.getAudioTracks()
      : stream.getVideoTracks()) {
      stream.removeTrack(old);
      if (old !== cameraTrackRef.current) old.stop();
    }
    stream.addTrack(track);
    setLocal(new MediaStream(stream.getTracks()));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- offerAgain is defined below and only reaches refs
  }, []);

  /**
   * A new microphone track, for a mode or device change or an unplugged device. Gives true when the chosen
   * microphone couldn't be opened and another one is used.
   */
  const reopenMic = useCallback(async () => {
    const chosen = audioInputRef.current;
    // A saved device that's gone: fall back to the default.
    const opened = await openNewest(
      navigator.mediaDevices,
      micAsksRef,
      { audio: audioConstraints(musicRef.current, chosen) },
      { audio: audioConstraints(musicRef.current) },
    );
    // Another one was asked for meanwhile, which opens by itself.
    if (!opened) return false;
    const fresh = opened.stream;
    const track = fresh.getAudioTracks()[0];
    if (!track || !localRef.current) {
      for (const t of fresh.getTracks()) t.stop();
      return false;
    }
    track.enabled = micOnRef.current;
    hintAudio(track, musicRef.current);
    watchEnded(track);
    await swapTrack(track);
    void refreshDevices();
    return opened.another && Boolean(chosen);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- watchEnded is rebuilt each render and only reaches refs and reopen functions
  }, [swapTrack, refreshDevices]);

  /** The microphone went, or came back: open what there is, and say when it isn't the chosen one. */
  const recoverMic = useCallback(async () => {
    if (recoveringMicRef.current) return;
    recoveringMicRef.current = true;
    const lost = micLostRef.current;
    try {
      micLostRef.current = (await reopenMic())
        ? "Your microphone was disconnected, so the lesson hears another one until you plug it back in."
        : "";
    } catch {
      micLostRef.current =
        "Your microphone was disconnected. Plug it back in or choose another one.";
    } finally {
      recoveringMicRef.current = false;
    }
    const now = micLostRef.current;
    setMediaError((said) => now || (said === lost ? "" : said));
  }, [reopenMic]);

  const reopenCamera = useCallback(async () => {
    const opened = await openNewest(
      navigator.mediaDevices,
      cameraAsksRef,
      { video: videoConstraints(videoInputRef.current) },
      { video: videoConstraints() },
    );
    if (!opened) return;
    const fresh = opened.stream;
    const track = fresh.getVideoTracks()[0];
    if (!track || !localRef.current) {
      for (const t of fresh.getTracks()) t.stop();
      return;
    }
    // On unless they turned it off themselves: it may be the first camera of this call.
    track.enabled = !cameraOffRef.current;
    setCameraOn(track.enabled);
    hintVideo(track, detailRef.current);
    cameraTrackRef.current?.stop();
    cameraTrackRef.current = track;
    watchEnded(track);
    // While sharing the screen, the new camera waits until the sharing stops.
    if (!sharingRef.current) await swapTrack(track);
    void refreshDevices();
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
      if (track.kind === "audio") void recoverMic();
      else void reopenCamera().catch(() => setCameraOn(false));
    });
  };

  /** A new microphone track with the processing of the mode wanted now. */
  const switchMode = useCallback(() => {
    musicRef.current = wantMusicRef.current;
    void reopenMic().catch((error: unknown) =>
      setMediaError(`Couldn't switch the microphone. ${mediaProblem(error)}`),
    );
  }, [reopenMic]);

  /** The microphone, or the camera, chosen in the pickers now. */
  const openChosenMic = useCallback(() => {
    void reopenMic().catch((error: unknown) =>
      setMediaError(`Couldn't open that microphone. ${mediaProblem(error)}`),
    );
  }, [reopenMic]);
  const openChosenCamera = useCallback(() => {
    void reopenCamera().catch((error: unknown) =>
      setMediaError(cameraProblem(error)),
    );
  }, [reopenCamera]);

  // Camera and microphone, once per active call.
  useEffect(() => {
    if (!active) return;
    let live = true;
    setMediaError("");
    setMediaFailed(false);
    musicRef.current = music;
    const mic = audioInputRef.current;
    const webcam = videoInputRef.current;
    // One still opening for the call before this one is too late.
    micAsksRef.current++;
    cameraAsksRef.current++;
    openMedia(navigator.mediaDevices, music, mic, webcam)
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
        void refreshDevices();
        // Music mode was switched while this was opening.
        if (wantMusicRef.current !== musicRef.current) switchMode();
        // Or another microphone or camera was chosen: the pickers show that one.
        else if (audioInputRef.current !== mic) openChosenMic();
        if (videoInputRef.current !== webcam) openChosenCamera();
      })
      .catch((error: unknown) => {
        if (!live) return;
        setMediaError(mediaProblem(error));
        setMediaFailed(true);
      });
    const onDevices = async () => {
      const before = micsRef.current;
      await refreshDevices();
      const mic = localRef.current?.getAudioTracks()[0];
      if (
        live &&
        mic &&
        micNeedsReopening({
          ended: mic.readyState === "ended",
          inUse: mic.getSettings().deviceId,
          chosen: audioInputRef.current,
          before,
          now: micsRef.current,
        })
      )
        await recoverMic();
    };
    navigator.mediaDevices.addEventListener?.("devicechange", onDevices);
    return () => {
      live = false;
      navigator.mediaDevices.removeEventListener?.("devicechange", onDevices);
      // Signing out, opening another lesson and a crash end the call here too, not only Leave.
      sayBye();
      closePeer();
      stopMedia();
    };
    // Music mode and device changes swap a track below instead of restarting the call.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- music and device changes swap a track below instead of restarting the call
  }, [active, mediaAttempt, closePeer, stopMedia]);

  // Switching between music and talk mode: a new microphone track with the other processing.
  useEffect(() => {
    if (localRef.current && musicRef.current !== music) switchMode();
  }, [music, switchMode]);

  const setAudioInput = useCallback(
    (id: string | null) => {
      audioInputRef.current = id;
      setAudioInputState(id);
      saveDevice("audio", id);
      if (mediaFailedRef.current) retryMedia();
      if (!localRef.current) return;
      // What went wrong with the last choice isn't true of this one.
      setMediaError("");
      openChosenMic();
    },
    [openChosenMic, retryMedia],
  );

  const setVideoInput = useCallback(
    (id: string | null) => {
      videoInputRef.current = id;
      setVideoInputState(id);
      saveDevice("video", id);
      if (mediaFailedRef.current) retryMedia();
      if (!localRef.current) return;
      setMediaError("");
      openChosenCamera();
    },
    [openChosenCamera, retryMedia],
  );

  /** Set the video sender's encoding: its ceiling, priority below audio, and what gives way first. */
  const tuneVideo = useCallback(async (peer: RTCPeerConnection) => {
    const sender = senderFor(peer, "video");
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
      sentRef.current = stream;
      addMedia(peer, stream, myRole);
      // The host opens the data channel (before the offer, so it's negotiated); the guest receives it.
      const ready = (dc: RTCDataChannel) => {
        dc.onopen = () => {
          if (peerRef.current !== peer) return;
          channelRef.current = dc;
          setChannel(dc);
          if (offerAgainRef.current) offerAgain(peer);
        };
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
          if (message?.t === "offer" && myRole === "host") offerAgain(peer);
          if (message?.t === "ready-to-end") guestReadyRef.current();
          if (message?.t === "ending" && myRole === "guest")
            void (onEndingRef.current?.() ?? Promise.resolve()).then(() => {
              if (dc.readyState === "open")
                dc.send(
                  JSON.stringify({ t: "ready-to-end" } satisfies CallMessage),
                );
            });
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
      peer.ontrack = (event) => {
        if (peerRef.current === peer) setRemote((now) => withTrack(now, event));
      };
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
            void peer.addIceCandidate(candidate).catch(() => {
              // Maybe a restart's, here before its new description: tried again after that.
              if (peerRef.current === peer) pendingRef.current.push(candidate);
            });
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

  /**
   * A new offer on the same connection, for a camera that wasn't there when it was made. The host's to make,
   * once the offer before it is answered; the guest asks. The sound carries on meanwhile.
   */
  const offerAgain = (peer: RTCPeerConnection) => {
    if (peerRef.current !== peer) return;
    if (roleRef.current === "guest") {
      const dc = channelRef.current;
      offerAgainRef.current = dc?.readyState !== "open";
      if (!offerAgainRef.current)
        dc?.send(JSON.stringify({ t: "offer" } satisfies CallMessage));
      return;
    }
    offerAgainRef.current =
      peer.signalingState !== "stable" || !peer.remoteDescription;
    if (offerAgainRef.current) return;
    const key = keyRef.current;
    void (async () => {
      const offer = await peer.createOffer();
      const sdp = tuneOpus(offer.sdp ?? "", MUSIC_KBPS);
      await peer.setLocalDescription({ type: "offer", sdp });
      if (peerRef.current === peer)
        await setOffer(db, roomIdRef.current, { key, sdp });
      // The call itself goes on as it was.
    })().catch(() => {});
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
      // Leave gives their seat back, so this is known even when their goodbye didn't get through.
      if (peerRef.current) {
        closePeer();
        setStatus("left");
      } else setStatus((s) => (s === "left" ? s : "waiting"));
      return;
    }
    const key = `${session}:${guestSession}`;
    if (keyRef.current === key || goneRef.current === key) return;
    const peer = newPeer(key, local, "host");
    // The guest's page may be long closed: then this side is waiting for them, not connecting.
    setTimeout(() => {
      if (peerRef.current === peer && !peer.remoteDescription)
        setStatus((s) => (s === "connecting" ? "waiting" : s));
    }, NO_ANSWER_MS);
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
    closePeer,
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
      .then(() => {
        if (peer.connectionState === "connected") void tuneVideo(peer);
        if (offerAgainRef.current) offerAgain(peer);
      })
      .catch(() => peerRef.current === peer && setStatus("failed"));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- offerAgain is rebuilt each render and only reaches refs
  }, [role, room, answerSdp, flushCandidates, tuneVideo]);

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
      // A camera that opened after the connection was made goes into this answer.
      const camera = localRef.current?.getVideoTracks()[0];
      if (camera && senderFor(peer, "video")?.track !== camera)
        await sendVideo(peer, sentRef.current ?? local, camera);
      const answer = await peer.createAnswer();
      const sdp = tuneOpus(answer.sdp ?? "", MUSIC_KBPS);
      await peer.setLocalDescription({ type: "answer", sdp });
      if (peer.connectionState === "connected") void tuneVideo(peer);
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
    tuneVideo,
    db,
  ]);

  // Guest waiting for the host's page.
  useEffect(() => {
    if (!active || role !== "guest" || !local || peerRef.current) return;
    setStatus((s) =>
      s === "left" && room?.offer?.key === goneRef.current
        ? s
        : hostSession
          ? "connecting"
          : "waiting",
    );
    // The host's page may be long closed too: then no offer comes, and this side is waiting for them.
    const timer = setTimeout(() => {
      if (!peerRef.current)
        setStatus((s) => (s === "connecting" ? "waiting" : s));
    }, NO_ANSWER_MS);
    return () => clearTimeout(timer);
  }, [active, role, local, hostSession, room?.offer?.key]);

  useEffect(() => {
    if (!active) {
      closePeer();
      setStatus("ended");
    } else {
      // Joining, or back in after Leave: nothing else says so until the microphone is open.
      setStatus((s) => (s === "ended" ? "starting" : s));
    }
  }, [active, closePeer]);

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
            (next.lossOutPct ?? 0) > 5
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
    const camera = cameraTrackRef.current;
    cameraOffRef.current = !next;
    setCameraWanted(next);
    // No camera so far (none, busy in another app, unplugged): open one now.
    if (
      next &&
      localRef.current &&
      (!camera || camera.readyState === "ended")
    ) {
      setMediaError("");
      openChosenCamera();
      return;
    }
    // The camera only: while sharing, the picture the other person sees is the screen.
    if (camera) camera.enabled = next;
    setCameraOn(next);
  }, [openChosenCamera]);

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
      // The call ended, or was left, while the screen was being chosen.
      if (!localRef.current) return track.stop();
      if ("contentHint" in track) track.contentHint = "detail";
      // The browser's own "Stop sharing" button ends the track.
      track.addEventListener("ended", () => {
        if (!sharingRef.current) return;
        setSharing(false);
        if (cameraTrackRef.current) void swapTrack(cameraTrackRef.current);
      });
      setSharing(true);
      setMediaError((said) => (said === NO_SHARE ? "" : said));
      await swapTrack(track);
    } catch (error) {
      if (
        (error as Error).name !== "NotAllowedError" &&
        (error as Error).name !== "AbortError"
      )
        setMediaError(NO_SHARE);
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
    mediaFailed,
    retryMedia,
    micOn,
    cameraOn,
    cameraWanted,
    toggleMic,
    toggleCamera,
    hangUp,
    askLastWords,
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

const NO_SHARE = "Couldn't share the screen. Try again, or share a window.";

/** The same for a camera alone; the sound goes on without it. */
function cameraProblem(error: unknown): string {
  return micProblemKind(error) === "blocked"
    ? mediaProblem(error)
    : "Couldn't open the camera. Check it's plugged in and no other app is using it, then try again.";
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
