/** A value from Firestore's REST API (https://firebase.google.com/docs/firestore/reference/rest/v1/Value) as plain data. */
export function fromRestValue(value: unknown): unknown {
  if (!value || typeof value !== "object") return undefined;
  const v = value as Record<string, unknown>;
  if ("stringValue" in v) return v.stringValue;
  if ("integerValue" in v) return Number(v.integerValue);
  if ("doubleValue" in v) return Number(v.doubleValue);
  if ("booleanValue" in v) return v.booleanValue;
  if ("nullValue" in v) return null;
  if ("timestampValue" in v) return v.timestampValue;
  if ("arrayValue" in v) {
    const values = (v.arrayValue as { values?: unknown[] } | undefined)?.values;
    return (values ?? []).map(fromRestValue);
  }
  if ("mapValue" in v)
    return fromRestFields(
      (v.mapValue as { fields?: Record<string, unknown> } | undefined)?.fields,
    );
  return undefined;
}

export function fromRestFields(
  fields: Record<string, unknown> | undefined,
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(fields ?? {})) {
    const plain = fromRestValue(value);
    if (plain !== undefined) out[key] = plain;
  }
  return out;
}

/**
 * Where Firestore's REST API is, for reading public community data without the Firestore client (no
 * cache, no queue shared with the rest of the app). The Worker reads pictures the same way
 * (apps/worker/src/community/community-image.ts). `emulatorHost` is the live-lesson tests' emulators.
 */
export interface CommunityRest {
  projectId: string;
  emulatorHost?: string | null;
  fetch?: typeof fetch;
}

export function restBase({ projectId, emulatorHost }: CommunityRest) {
  const origin = emulatorHost
    ? `http://${emulatorHost}:8080`
    : "https://firestore.googleapis.com";
  return `${origin}/v1/projects/${encodeURIComponent(projectId)}/databases/(default)/documents`;
}
