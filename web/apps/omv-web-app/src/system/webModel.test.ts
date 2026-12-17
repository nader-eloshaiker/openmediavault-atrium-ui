// SPDX-License-Identifier: GPL-3.0-or-later
import type { WebGuiSettings } from "@atrium-ui/react-api-omv/generated";
import { describe, expect, it } from "vitest";
import {
  pageMove,
  pagePlace,
  timeoutChoices,
  toWebDraft,
  webChanges,
  webProblems,
  webRequest,
  type WebDraft,
} from "./webModel.ts";

const CERT = "00000000-0000-4000-8000-000000000001";

const HTTP: WebGuiSettings = {
  port: 80,
  enablessl: false,
  sslport: 443,
  forcesslonly: false,
  sslcertificateref: "",
  timeout: 5,
};
const BOTH: WebGuiSettings = {
  ...HTTP,
  enablessl: true,
  sslcertificateref: CERT,
};
const FORCED: WebGuiSettings = { ...BOTH, forcesslonly: true };

const draftOf = (s: WebGuiSettings, change: Partial<WebDraft> = {}) => ({
  ...toWebDraft(s),
  ...change,
});

const at = (protocol: string, hostname: string, port = "") => ({
  protocol,
  hostname,
  port,
});

describe("timeoutChoices", () => {
  it("offers OMV's times, with a stored time it does not list kept in its place", () => {
    expect(timeoutChoices(5)).toEqual([0, 1, 2, 3, 4, 5, 10, 15, 30, 60, 1440]);
    expect(timeoutChoices(6)).toEqual([
      0, 1, 2, 3, 4, 5, 6, 10, 15, 30, 60, 1440,
    ]);
  });
});

describe("webChanges", () => {
  it("names the changed fields in the page's order; a port typed with spaces is the same port", () => {
    expect(webChanges(HTTP, draftOf(HTTP, { port: " 80 " }))).toEqual([]);
    expect(
      webChanges(HTTP, draftOf(HTTP, { timeout: 10, port: "8080" })),
    ).toEqual(["port", "timeout"]);
  });
});

describe("webProblems", () => {
  it.each([
    ["an empty port", draftOf(HTTP, { port: "" }), "portRequired"],
    ["a port out of range", draftOf(HTTP, { port: "70000" }), "portRange"],
    ["a port that is not a number", draftOf(HTTP, { port: "8o" }), "portRange"],
    ["the two ports the same", draftOf(BOTH, { sslport: "80" }), "samePorts"],
    [
      "HTTPS with no certificate",
      draftOf(HTTP, { enablessl: true }),
      "noCertificate",
    ],
    [
      "HTTPS only with HTTPS off",
      draftOf(FORCED, { enablessl: false }),
      "httpsOnlyOff",
    ],
  ])("refuses %s", (_, draft, code) => {
    expect(webProblems(draft).map((p) => p.code)).toEqual([
      `system.web.problem.${code}`,
    ]);
  });

  it("does not check the HTTPS port while HTTPS is off", () => {
    expect(webProblems(draftOf(HTTP, { sslport: "80" }))).toEqual([]);
  });
});

describe("webRequest", () => {
  it("replaces only the changed fields of the settings read just before", () => {
    const now = { ...HTTP, port: 8000 };
    expect(webRequest(now, HTTP, draftOf(HTTP, { timeout: 15 }))).toEqual({
      ...now,
      timeout: 15,
    });
  });
});

describe("pagePlace", () => {
  it("reads the page's scheme and port, the scheme's default when none is given", () => {
    expect(pagePlace(at("https:", "nas.example.org"), BOTH)).toEqual({
      scheme: "https",
      port: 443,
    });
    expect(pagePlace(at("http:", "192.0.2.10", "8080"), HTTP)).toEqual({
      scheme: "http",
      port: 8080,
    });
  });

  it("takes the NAS's own port through a tunnel", () => {
    expect(pagePlace(at("http:", "localhost", "5197"), HTTP)).toEqual({
      scheme: "http",
      port: 80,
    });
  });
});

describe("pageMove", () => {
  const nas = at("http:", "nas.example.org");
  const secure = at("https:", "nas.example.org");

  it("moves the page when its port changes, to the same scheme on the new port", () => {
    expect(pageMove(nas, HTTP, { ...HTTP, port: 8080 })).toEqual({
      scheme: "http",
      port: 8080,
      url: "http://nas.example.org:8080/ui/",
    });
  });

  it("moves the page to HTTPS when HTTPS only turns on while on plain HTTP", () => {
    expect(pageMove(nas, BOTH, { ...BOTH, forcesslonly: true })).toEqual({
      scheme: "https",
      port: 443,
      url: "https://nas.example.org/ui/",
    });
  });

  it("moves the page to plain HTTP when HTTPS turns off while on it", () => {
    expect(pageMove(secure, BOTH, { ...BOTH, enablessl: false })).toEqual({
      scheme: "http",
      port: 80,
      url: "http://nas.example.org/ui/",
    });
  });

  it("keeps an IPv6 host in brackets", () => {
    expect(
      pageMove(at("https:", "[2001:db8::10]"), BOTH, { ...BOTH, sslport: 8443 })
        ?.url,
    ).toBe("https://[2001:db8::10]:8443/ui/");
  });

  it("does not move the page for a change to the other scheme, or none to its own", () => {
    expect(pageMove(nas, BOTH, { ...BOTH, sslport: 8443 })).toBeNull();
    expect(pageMove(nas, HTTP, HTTP)).toBeNull();
    expect(pageMove(nas, HTTP, BOTH)).toBeNull();
  });

  it("claims nothing for a page these settings did not serve (a proxy in front)", () => {
    expect(
      pageMove(at("http:", "nas.example.org", "8081"), HTTP, {
        ...HTTP,
        port: 8080,
      }),
    ).toBeNull();
  });
});
