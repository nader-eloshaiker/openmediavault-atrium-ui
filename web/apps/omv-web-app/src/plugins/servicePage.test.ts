// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from "vitest";
import { servicePageAddress } from "./servicePage.ts";

const tls = {
  type: "servicePage",
  port: "port",
  httpsWhen: "sslcertificateref",
} as const;
const plain = { type: "servicePage", port: "port", https: false } as const;

describe("servicePageAddress", () => {
  it("builds the address from this page's host and the stored port", () => {
    expect(servicePageAddress(plain, { port: 3689 }, "nas.example.org")).toBe(
      "http://nas.example.org:3689/",
    );
    expect(servicePageAddress(plain, { port: "8080" }, "192.0.2.10")).toBe(
      "http://192.0.2.10:8080/",
    );
  });

  it("uses https when the stored field holds a value", () => {
    const uuid = "6c5a1f2e-7d3b-4c8a-9e10-2b3c4d5e6f70";
    expect(
      servicePageAddress(
        tls,
        { port: 3670, sslcertificateref: uuid },
        "nas.example.org",
      ),
    ).toBe("https://nas.example.org:3670/");
    expect(
      servicePageAddress(
        tls,
        { port: 3670, sslcertificateref: "" },
        "nas.example.org",
      ),
    ).toBe("http://nas.example.org:3670/");
  });

  it("keeps an IPv6 host in brackets", () => {
    expect(servicePageAddress(plain, { port: 3000 }, "[2001:db8::1]")).toBe(
      "http://[2001:db8::1]:3000/",
    );
  });

  it("gives nothing for a value that is not a port", () => {
    for (const port of [0, 65536, 1.5, -1, "", "80a", "1e3", null, undefined]) {
      expect(servicePageAddress(plain, { port }, "nas.example.org")).toBeNull();
    }
  });

  it("gives nothing for a host that is not a plain host name", () => {
    for (const host of [
      "",
      "evil.example/x",
      "a@nas.example.org",
      "nas.example.org?x",
      "nas example",
    ]) {
      expect(servicePageAddress(plain, { port: 80 }, host)).toBeNull();
    }
  });
});
