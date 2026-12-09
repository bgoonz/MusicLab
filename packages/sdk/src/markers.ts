import {
  MARKERS_MAX,
  MarkerControlSchema,
  MarkerSchema,
  newMarkerId,
  type Marker,
  type MarkerControl,
} from "@practice-lab/protocol";

/** A marker for remove and rename: the marker itself, its id or its name. */
export type MarkerRef = Marker | string;
/** One end of a named loop: a marker, its id or name, or a time in seconds. */
export type LoopPoint = Marker | string | number;
/** A marker to set with `set({ markers })`; the id is made up when left out. */
export type MarkerInput = { id?: string; time: number; name: string };

const TIMES = "Times are seconds from 0 to 86400 and names 1 to 60 characters.";

function refOf(marker: MarkerRef): string {
  const ref = typeof marker === "string" ? marker : marker?.id;
  if (typeof ref !== "string" || !ref.trim())
    throw new TypeError("Pass a marker, its id or its name.");
  return ref;
}

function pointOf(point: LoopPoint): string | number {
  return typeof point === "number" ? point : refOf(point);
}

/** Frozen copies of the host's markers, so a tool can't change the list it was given. */
export function freezeMarkers(
  markers: readonly Marker[] | undefined,
): readonly Marker[] {
  return Object.freeze(
    (markers ?? []).map((m) =>
      Object.freeze({ id: m.id, time: m.time, name: m.name }),
    ),
  );
}

/** Check markers given to `set({ markers })`, making up ids where missing. */
export function readMarkerList(list: readonly MarkerInput[]): Marker[] {
  if (!Array.isArray(list) || list.length > MARKERS_MAX)
    throw new RangeError(`Pass a list of at most ${MARKERS_MAX} markers.`);
  return list.map((item) => {
    const parsed = MarkerSchema.safeParse({
      ...item,
      id: item?.id ?? newMarkerId(),
    });
    if (!parsed.success)
      throw new RangeError(`Each marker needs a time and a name. ${TIMES}`);
    return parsed.data;
  });
}

/**
 * The marker methods lab.media and lab.video share. `send` makes one request; `now` gives the
 * player's latest markers and position.
 */
export function markerMethods(
  check: () => void,
  send: (command: MarkerControl) => Promise<void>,
  now: () => { markers: readonly Marker[]; time: number },
) {
  async function control(command: MarkerControl) {
    check();
    const parsed = MarkerControlSchema.safeParse(command);
    if (!parsed.success) throw new RangeError(TIMES);
    await send(parsed.data);
  }
  return {
    /**
     * Add a marker, at the current position unless a time is given: `addMarker("Verse")`,
     * `addMarker("Solo", 74.5)` or `addMarker({ name, time })`. Saved with the recording.
     */
    async addMarker(
      name?: string | number | { name?: string; time?: number },
      time?: number,
    ): Promise<Marker> {
      check();
      const options =
        typeof name === "object" && name !== null
          ? name
          : typeof name === "number"
            ? { time: name }
            : { name, time };
      const { markers, time: position } = now();
      if (markers.length >= MARKERS_MAX)
        throw new RangeError(
          `A recording can have at most ${MARKERS_MAX} markers.`,
        );
      const marker = {
        id: newMarkerId(),
        time: options.time ?? position,
        name: options.name ?? `Marker ${markers.length + 1}`,
      };
      const parsed = MarkerSchema.safeParse(marker);
      if (!parsed.success) throw new RangeError(TIMES);
      await control({ action: "marker-add", marker: parsed.data });
      return Object.freeze(parsed.data);
    },
    /** Remove a marker (the marker, its id or its name). */
    removeMarker: (marker: MarkerRef) =>
      control({ action: "marker-remove", marker: refOf(marker) }),
    /** Rename a marker (the marker, its id or its name). */
    renameMarker: (marker: MarkerRef, name: string) =>
      control({ action: "marker-rename", marker: refOf(marker), name }),
    /**
     * Loop between two markers (or ids, names or times in seconds), in either order. Leave out the
     * second to loop up to the next marker, or the end. Turns looping on and jumps to the start.
     */
    loopBetween: (from: LoopPoint, to?: LoopPoint | null) =>
      control({
        action: "loop-between",
        from: pointOf(from),
        to: to === undefined || to === null ? null : pointOf(to),
      }),
  };
}
