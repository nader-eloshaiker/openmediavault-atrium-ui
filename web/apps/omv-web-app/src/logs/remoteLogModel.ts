// SPDX-License-Identifier: GPL-3.0-or-later
// Remote logging on the System logs page: the system log also sent to another computer
// (Syslog.getSettings / setSettings, conf.system.syslog.remote). The draft, what changed, what stops
// a save and the request. Pure. While remote logging is off, the host, port and protocol stay as
// stored and are sent back unchanged, so turning it on later finds them again.
import type {
  SyslogSetSettingsRequest,
  SyslogSettings,
} from "@atrium-ui/react-api-omv/generated";
import { isComputerName, parseAddress } from "../network/ip.ts";

export type RemoteLogProtocol = SyslogSettings["protocol"];
export const REMOTE_LOG_PROTOCOLS: readonly RemoteLogProtocol[] = [
  "udp",
  "tcp",
];

export interface RemoteLogDraft {
  enable: boolean;
  host: string;
  /** As typed: checked before it becomes a number. */
  port: string;
  protocol: RemoteLogProtocol;
}

export type RemoteLogField = "enable" | "host" | "port" | "protocol";

export const toRemoteLogDraft = (stored: SyslogSettings): RemoteLogDraft => ({
  enable: stored.enable,
  host: stored.host,
  port: String(stored.port),
  protocol: stored.protocol,
});

/** The fields the draft changes, in the page's order. */
export function remoteLogChanges(
  stored: SyslogSettings,
  draft: RemoteLogDraft,
): RemoteLogField[] {
  const out: RemoteLogField[] = [];
  if (draft.enable !== stored.enable) {
    out.push("enable");
  }
  if (draft.host.trim() !== stored.host) {
    out.push("host");
  }
  if (draft.port.trim() !== String(stored.port)) {
    out.push("port");
  }
  if (draft.protocol !== stored.protocol) {
    out.push("protocol");
  }
  return out;
}

export type RemoteLogProblemCode =
  | "logs.remote.problem.host"
  | "logs.remote.problem.hostBad"
  | "logs.remote.problem.port";

export interface RemoteLogProblem {
  field: "host" | "port";
  code: RemoteLogProblemCode;
}

/** Whether a host is one computer's name or an IPv4 or IPv6 address. */
export const isLogHost = (host: string): boolean =>
  isComputerName(host) || parseAddress(host) !== null;

const portOf = (text: string): number | null => {
  const t = text.trim();
  if (!/^[0-9]{1,5}$/u.test(t)) {
    return null;
  }
  const n = Number(t);
  return n >= 1 && n <= 65535 ? n : null;
};

/**
 * What stops a save. With remote logging on, a host is needed and it must be a name or an address,
 * and the port a number from 1 to 65535. While it is off only what was typed is checked, so a
 * stored value is never a reason not to save.
 */
export function remoteLogProblems(
  stored: SyslogSettings,
  draft: RemoteLogDraft,
): RemoteLogProblem[] {
  const out: RemoteLogProblem[] = [];
  const host = draft.host.trim();
  const hostTyped = host !== stored.host;
  if (draft.enable && host === "") {
    out.push({ field: "host", code: "logs.remote.problem.host" });
  } else if (host !== "" && (draft.enable || hostTyped) && !isLogHost(host)) {
    out.push({ field: "host", code: "logs.remote.problem.hostBad" });
  }
  const portTyped = draft.port.trim() !== String(stored.port);
  if ((draft.enable || portTyped) && portOf(draft.port) === null) {
    out.push({ field: "port", code: "logs.remote.problem.port" });
  }
  return out;
}

/** The request, or null while a problem stands. */
export function remoteLogRequest(
  stored: SyslogSettings,
  draft: RemoteLogDraft,
): SyslogSetSettingsRequest | null {
  if (remoteLogProblems(stored, draft).length > 0) {
    return null;
  }
  const rest = {
    host: draft.host.trim(),
    port: portOf(draft.port) ?? stored.port,
    protocol: draft.protocol,
  };
  return draft.enable ? { enable: true, ...rest } : { enable: false, ...rest };
}
