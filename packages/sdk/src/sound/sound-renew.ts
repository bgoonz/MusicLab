/**
 * How lab.sound tells lab.clock that it is moving to a fresh audio context (sound-recovery.ts).
 * A listener runs just before the move and returns what to do once the new context is in place.
 */
export const SOUND_RENEW = Symbol("lab.sound renew");

export type RenewListener = () => () => void;

/** Follow `sound`'s moves to a fresh context. A plain sound (tests, offline rendering) never moves. */
export function onSoundRenew(sound: unknown, listener: RenewListener) {
  const register = (
    sound as { [SOUND_RENEW]?: (listener: RenewListener) => void } | null
  )?.[SOUND_RENEW];
  register?.(listener);
}
