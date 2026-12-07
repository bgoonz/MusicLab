import { describe, expect, it } from "vitest";
import { visitorNetwork } from "./visitor";

describe("visitorNetwork (bug hunt AF)", () => {
  it("keeps an IPv4 address whole", () => {
    expect(visitorNetwork("192.0.2.1")).toBe("192.0.2.1");
    expect(visitorNetwork(" 192.0.2.1 ")).toBe("192.0.2.1");
  });

  it("keys IPv6 by its /64, however the address is written", () => {
    const net = "2001:db8:a:b::/64";
    for (const ip of [
      "2001:db8:a:b::1",
      "2001:0db8:000a:000b:0000:0000:0000:0001",
      "2001:DB8:A:B:ffff:ffff:ffff:ffff",
      "2001:db8:a:b:1::",
      "2001:db8:a:b:1:2:3:4",
      "[2001:db8:a:b::5]",
      "2001:db8:a:b::1%eth0",
    ]) expect(visitorNetwork(ip)).toBe(net);
    expect(visitorNetwork("2001:db8:a:c::1")).toBe("2001:db8:a:c::/64");
    expect(visitorNetwork("::1")).toBe("0:0:0:0::/64");
    expect(visitorNetwork("2001:db8::")).toBe("2001:db8:0:0::/64");
    expect(visitorNetwork("::")).toBe("0:0:0:0::/64");
  });

  it("treats IPv4-mapped IPv6 as the IPv4 address", () => {
    expect(visitorNetwork("::ffff:192.0.2.1")).toBe("192.0.2.1");
    expect(visitorNetwork("::FFFF:c000:0201")).toBe("192.0.2.1");
    expect(visitorNetwork("0:0:0:0:0:ffff:192.0.2.1")).toBe("192.0.2.1");
  });

  it("reads an IPv4 tail in other IPv6 forms (e.g. NAT64)", () => {
    expect(visitorNetwork("64:ff9b::192.0.2.1")).toBe("64:ff9b:0:0::/64");
  });

  it("keeps anything it can't read as it is, lower-cased", () => {
    expect(visitorNetwork("not-an-ip")).toBe("not-an-ip");
    expect(visitorNetwork("1:2:3:4:5:6:7:8:9")).toBe("1:2:3:4:5:6:7:8:9");
    expect(visitorNetwork("1::2::3")).toBe("1::2::3");
  });
});
