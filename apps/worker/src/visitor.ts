/**
 * The network a signed-out visitor's trial build is keyed by (bug hunt AF). An IPv4 address is one
 * network; an IPv6 address is keyed by its /64, the block one home or phone normally gets, so a
 * script can't take a new trial from every address in it. IPv4-mapped IPv6 (::ffff:a.b.c.d) is the
 * IPv4 address. Anything that isn't a readable address is kept as it is (lower-cased).
 */
export function visitorNetwork(ip: string): string {
  const raw = ip.trim().toLowerCase();
  const address = raw.replace(/^\[(.*)\]$/, "$1").replace(/%.*$/, "");
  if (ipv4(address)) return address;
  const groups = ipv6Groups(address);
  if (!groups) return raw;
  if (groups.slice(0, 5).every((g) => g === 0) && groups[5] === 0xffff) {
    return [groups[6]! >> 8, groups[6]! & 0xff, groups[7]! >> 8, groups[7]! & 0xff].join(".");
  }
  return `${groups.slice(0, 4).map((g) => g.toString(16)).join(":")}::/64`;
}

function ipv4(text: string): number[] | null {
  const parts = text.split(".");
  if (parts.length !== 4 || !parts.every((p) => /^\d{1,3}$/.test(p) && Number(p) <= 255)) return null;
  return parts.map(Number);
}

/** The eight 16-bit groups of an IPv6 address ("::" expanded, a dotted IPv4 tail read), or null. */
function ipv6Groups(text: string): number[] | null {
  if (!text.includes(":")) return null;
  // A dotted IPv4 tail ("::ffff:192.0.2.1") is the last two groups.
  const lastColon = text.lastIndexOf(":");
  const last = text.slice(lastColon + 1);
  if (last.includes(".")) {
    const v4 = ipv4(last);
    if (!v4) return null;
    text = `${text.slice(0, lastColon + 1)}${((v4[0]! << 8) | v4[1]!).toString(16)}:${((v4[2]! << 8) | v4[3]!).toString(16)}`;
  }
  const halves = text.split("::");
  if (halves.length > 2) return null;
  const parse = (part: string) => (part ? part.split(":") : []);
  const head = parse(halves[0]!);
  const rest = halves.length === 2 ? parse(halves[1]!) : [];
  if (![...head, ...rest].every((g) => /^[0-9a-f]{1,4}$/.test(g))) return null;
  const known = head.length + rest.length;
  // Without "::" all eight groups are written; with it, it stands for at least one zero group.
  if (halves.length === 1 ? known !== 8 : known > 7) return null;
  const zeros = Array<string>(8 - known).fill("0");
  return [...head, ...zeros, ...rest].map((g) => parseInt(g, 16));
}
