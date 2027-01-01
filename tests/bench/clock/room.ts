/**
 * The latency bench's room (tests/e2e/tool-page/mic-and-sound/listening-latency.spec.ts): the app page's microphone hears what that
 * page plays, `window.__room.setDelay(ms)` later, so the app's automatic sound check
 * (apps/web/src/sandbox/sound-check/sound-check.ts) runs end to end in muted headless Chromium.
 *
 * Unlike sound-check.spec.ts's loopback, which joins two audio contexts through a MediaStream (and so adds
 * a few tens of ms of its own, more than wired headphones' whole delay), the microphone here is a node in the
 * same context as the chirps: what is played at audio time t reaches the microphone's worklet at exactly
 * t + delay. The bench sets delay = L + the input latency the app allows for (the track's `latency`, else
 * 10 ms), which is a listener who hears the sound L late and a microphone that hands it on as late as it says.
 *
 * `output` names the default output in enumerateDevices, as Chrome does once the microphone is allowed;
 * the app reads the kind (speaker, wired, Bluetooth) from it. Runs in the top page only: the tool's frame
 * is another origin and its sound isn't the microphone's to hear.
 */
export function roomScript({ output }: { output: string }) {
  if (window.top !== window) return;
  const connect = AudioNode.prototype.connect;
  const join = (from: AudioNode, to: AudioNode) =>
    connect.call(from, to as never);
  const fake = new WeakSet<MediaStream>();
  const rooms = new Map<BaseAudioContext, DelayNode>();
  let delaySeconds = 0;
  (window as unknown as { __room: unknown }).__room = {
    /** The whole delay from the audio clock to the microphone's input, ms. */
    setDelay(ms: number) {
      delaySeconds = ms / 1000;
      for (const delay of rooms.values()) delay.delayTime.value = delaySeconds;
    },
    /** The input latency the app allows for on this microphone (input.ts), seconds. */
    inputLatency: 0.01,
  };
  const room = (window as unknown as { __room: { inputLatency: number } })
    .__room;
  AudioNode.prototype.connect = function (
    this: AudioNode,
    to: never,
    ...rest: never[]
  ) {
    const delay = rooms.get(this.context);
    // What the page plays is heard; the worklet's silent keep-alive (gain 0) is not.
    if (
      delay &&
      (to as unknown) === this.context.destination &&
      !(this instanceof GainNode && this.gain.value === 0)
    )
      join(this, delay);
    return connect.call(this, to, ...rest) as never;
  } as typeof connect;
  const createSource = AudioContext.prototype.createMediaStreamSource;
  AudioContext.prototype.createMediaStreamSource = function (
    this: AudioContext,
    stream: MediaStream,
  ) {
    if (!fake.has(stream)) return createSource.call(this, stream);
    const delay = this.createDelay(1);
    delay.delayTime.value = delaySeconds;
    const microphone = this.createGain();
    join(delay, microphone);
    rooms.set(this, delay);
    return microphone as unknown as MediaStreamAudioSourceNode;
  };
  navigator.mediaDevices.enumerateDevices = async () => [
    {
      kind: "audiooutput",
      deviceId: "default",
      groupId: "",
      label: output,
      toJSON: () => ({}),
    } as MediaDeviceInfo,
  ];
  // A silent track stands for the microphone (its sound comes from the room above).
  navigator.mediaDevices.getUserMedia = async () => {
    const context = new AudioContext();
    const stream = context.createMediaStreamDestination().stream;
    const latency = (
      stream.getAudioTracks()[0]?.getSettings() as { latency?: number }
    ).latency;
    room.inputLatency = latency ?? 0.01;
    fake.add(stream);
    return stream;
  };
}
