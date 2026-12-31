// Apart from messages.ts: a page that only needs a size shouldn't load every message's schema.
/** Size in bytes of a value once JSON-encoded, or Infinity if it cannot be encoded. */
export function jsonByteLength(value: unknown): number {
  try {
    const encoded = JSON.stringify(value);
    return encoded === undefined
      ? Infinity
      : new TextEncoder().encode(encoded).length;
  } catch {
    return Infinity;
  }
}
