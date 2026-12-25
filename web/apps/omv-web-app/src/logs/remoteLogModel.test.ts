// SPDX-License-Identifier: GPL-3.0-or-later
import type { SyslogSettings } from "@atrium-ui/react-api-omv/generated";
import { describe, expect, it } from "vitest";
import {
  isLogHost,
  remoteLogChanges,
  remoteLogProblems,
  remoteLogRequest,
  toRemoteLogDraft,
} from "./remoteLogModel.ts";

const OFF: SyslogSettings = {
  enable: false,
  host: "",
  port: 514,
  protocol: "udp",
};

describe("remote logging model", () => {
  it("starts from what is stored and sees no change", () => {
    const draft = toRemoteLogDraft(OFF);
    expect(draft).toEqual({
      enable: false,
      host: "",
      port: "514",
      protocol: "udp",
    });
    expect(remoteLogChanges(OFF, draft)).toEqual([]);
    expect(remoteLogProblems(OFF, draft)).toEqual([]);
  });

  it("lists each change in the page's order", () => {
    expect(
      remoteLogChanges(OFF, {
        enable: true,
        host: " 192.0.2.20 ",
        port: "6514",
        protocol: "tcp",
      }),
    ).toEqual(["enable", "host", "port", "protocol"]);
  });

  it.each([
    ["logs.example.org", true],
    ["loghost", true],
    ["192.0.2.20", true],
    ["2001:db8::20", true],
    ["192.0.2.300", false],
    ["logs example.org", false],
    ["logs.example.org:514", false],
    ["", false],
  ])("knows %j is a host: %s", (host, ok) => {
    expect(isLogHost(host)).toBe(ok);
  });

  it("needs a host and a port when on", () => {
    const draft = { ...toRemoteLogDraft(OFF), enable: true };
    expect(remoteLogProblems(OFF, draft)).toEqual([
      { field: "host", code: "logs.remote.problem.host" },
    ]);
    expect(
      remoteLogProblems(OFF, { ...draft, host: "bad host", port: "70000" }),
    ).toEqual([
      { field: "host", code: "logs.remote.problem.hostBad" },
      { field: "port", code: "logs.remote.problem.port" },
    ]);
  });

  it("does not hold a stored value against a save while off", () => {
    const stored: SyslogSettings = { ...OFF, host: "old host" };
    expect(remoteLogProblems(stored, toRemoteLogDraft(stored))).toEqual([]);
  });

  it("builds the request of either kind, the host trimmed", () => {
    expect(
      remoteLogRequest(OFF, {
        enable: true,
        host: " logs.example.org ",
        port: "514",
        protocol: "tcp",
      }),
    ).toEqual({
      enable: true,
      host: "logs.example.org",
      port: 514,
      protocol: "tcp",
    });
    expect(remoteLogRequest(OFF, toRemoteLogDraft(OFF))).toEqual(OFF);
    expect(
      remoteLogRequest(OFF, { ...toRemoteLogDraft(OFF), enable: true }),
    ).toBeNull();
  });
});
