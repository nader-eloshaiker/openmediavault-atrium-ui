// SPDX-License-Identifier: GPL-3.0-or-later
// The Web interface page's model (docs/design/redesign-system.md 4): the settings as the page edits
// them, what changed, what stops a save, the request (read-change-write: the settings read just before
// the write, with only the changed fields replaced), and whether the change moves this page.
//
// Moves this page: the page's own scheme and port are served now and will not be after the change (the
// port changed, HTTPS turned off while on it, HTTPS only while on plain HTTP). The new address is built
// from this page's host name and the scheme and port the change leaves to it, and "/ui/"; nothing from
// a reply or a URL (journal Q7). Through a tunnel (the page opened at localhost) the browser's port is
// the tunnel's, so the NAS's own port for the page's scheme stands for it, as the network pages do.
// Pure.
import type {
  WebGuiSetSettingsRequest,
  WebGuiSettings,
} from "@atrium-ui/react-api-omv/generated";
import {
  pageUrl,
  parsePageHost,
  type PageLocation,
  type Scheme,
} from "../network/connection.ts";

/** The idle sign-out times OMV's own form offers, in minutes: Off, 1 to 60 minutes, and 1 day. */
export const TIMEOUTS = [0, 1, 2, 3, 4, 5, 10, 15, 30, 60, 1440] as const;

/** One day in minutes, the longest idle time OMV offers. */
export const ONE_DAY = 1440;

/** The choices of the idle sign-out: OMV's list, with a stored time it does not list kept in its place. */
export function timeoutChoices(stored: number): number[] {
  const all: number[] = [...TIMEOUTS];
  if (!all.includes(stored)) {
    all.push(stored);
  }
  return all.sort((a, b) => a - b);
}

export interface WebDraft {
  /** As typed. */
  port: string;
  enablessl: boolean;
  /** As typed. */
  sslport: string;
  forcesslonly: boolean;
  /** The certificate's UUID, or "" for none. */
  sslcertificateref: string;
  /** Minutes. */
  timeout: number;
}

export type WebField = keyof WebDraft;

export const toWebDraft = (stored: WebGuiSettings): WebDraft => ({
  port: String(stored.port),
  enablessl: stored.enablessl,
  sslport: String(stored.sslport),
  forcesslonly: stored.forcesslonly,
  sslcertificateref: stored.sslcertificateref,
  timeout: stored.timeout,
});

/** The fields that differ from the stored ones, in the page's order. */
export function webChanges(
  stored: WebGuiSettings,
  draft: WebDraft,
): WebField[] {
  const was = toWebDraft(stored);
  const order: WebField[] = [
    "port",
    "enablessl",
    "sslport",
    "sslcertificateref",
    "forcesslonly",
    "timeout",
  ];
  return order.filter((field) =>
    field === "port" || field === "sslport"
      ? portNumber(draft[field]) !== Number(was[field])
      : was[field] !== draft[field],
  );
}

/** A typed port as a number, or null when it is not a whole number from 1 to 65535. */
export function portNumber(text: string): number | null {
  const trimmed = text.trim();
  if (!/^[0-9]+$/u.test(trimmed)) {
    return null;
  }
  const n = Number(trimmed);
  return Number.isInteger(n) && n >= 1 && n <= 65535 ? n : null;
}

export type WebProblem =
  | { field: "port" | "sslport"; code: "system.web.problem.portRequired" }
  | { field: "port" | "sslport"; code: "system.web.problem.portRange" }
  | { field: "sslport"; code: "system.web.problem.samePorts" }
  | { field: "sslcertificateref"; code: "system.web.problem.noCertificate" }
  | { field: "forcesslonly"; code: "system.web.problem.httpsOnlyOff" };

/**
 * What stops a save (4, Refusals), each on its row: a port that is not a port, the two ports the same
 * while HTTPS is on (OMV's own form refuses it), HTTPS on with no certificate, HTTPS only with HTTPS
 * off. The HTTPS port is checked only while HTTPS is on, when it is used.
 */
export function webProblems(draft: WebDraft): WebProblem[] {
  const problems: WebProblem[] = [];
  const portCheck = (field: "port" | "sslport") => {
    if (draft[field].trim() === "") {
      problems.push({ field, code: "system.web.problem.portRequired" });
    } else if (portNumber(draft[field]) === null) {
      problems.push({ field, code: "system.web.problem.portRange" });
    }
  };
  portCheck("port");
  if (draft.enablessl) {
    portCheck("sslport");
    const http = portNumber(draft.port);
    if (http !== null && http === portNumber(draft.sslport)) {
      problems.push({ field: "sslport", code: "system.web.problem.samePorts" });
    }
    if (draft.sslcertificateref === "") {
      problems.push({
        field: "sslcertificateref",
        code: "system.web.problem.noCertificate",
      });
    }
  }
  if (draft.forcesslonly && !draft.enablessl) {
    problems.push({
      field: "forcesslonly",
      code: "system.web.problem.httpsOnlyOff",
    });
  }
  return problems;
}

/** The settings as OMV takes them. Call only when webProblems found nothing. */
export function fromWebDraft(draft: WebDraft): WebGuiSetSettingsRequest {
  return {
    port: portNumber(draft.port) ?? 0,
    enablessl: draft.enablessl,
    sslport: portNumber(draft.sslport) ?? 0,
    forcesslonly: draft.forcesslonly,
    sslcertificateref: draft.sslcertificateref,
    timeout: draft.timeout,
  };
}

/**
 * The request, read-change-write: every field as read just before (`now`), with the fields changed on
 * the page (against what it showed, `shown`) replaced. OMV replaces the whole object, so every field
 * is sent.
 */
export function webRequest(
  now: WebGuiSettings,
  shown: WebGuiSettings,
  draft: WebDraft,
): WebGuiSetSettingsRequest {
  const changed = new Set(webChanges(shown, draft));
  const wanted = fromWebDraft(draft);
  const pick = <K extends keyof WebGuiSetSettingsRequest>(key: K) =>
    changed.has(key) ? wanted[key] : now[key];
  return {
    port: pick("port"),
    enablessl: pick("enablessl"),
    sslport: pick("sslport"),
    forcesslonly: pick("forcesslonly"),
    sslcertificateref: pick("sslcertificateref"),
    timeout: pick("timeout"),
  };
}

type Served = Pick<
  WebGuiSetSettingsRequest,
  "port" | "enablessl" | "sslport" | "forcesslonly"
>;

/** Whether the settings serve this interface at `scheme` and `port` (plain HTTP not sent on to HTTPS). */
export function serves(
  settings: Served,
  scheme: Scheme,
  port: number,
): boolean {
  return scheme === "https"
    ? settings.enablessl && settings.sslport === port
    : settings.port === port && !(settings.enablessl && settings.forcesslonly);
}

/** Where this page is: its scheme and port, the NAS's own port through a tunnel. */
export function pagePlace(
  location: PageLocation,
  stored: Served,
): { scheme: Scheme; port: number } {
  const scheme: Scheme =
    location.protocol.replace(/:$/u, "").toLowerCase() === "https"
      ? "https"
      : "http";
  const fromLocation =
    location.port === ""
      ? scheme === "https"
        ? 443
        : 80
      : Number(location.port);
  if (parsePageHost(location.hostname)?.kind !== "loopback") {
    return { scheme, port: fromLocation };
  }
  if (scheme === "https") {
    return {
      scheme,
      port: stored.enablessl ? stored.sslport : fromLocation,
    };
  }
  return { scheme, port: stored.port };
}

export interface PageMove {
  scheme: Scheme;
  port: number;
  /** This page at its new address: this page's host name, the new scheme and port, and /ui/. */
  url: string;
}

/**
 * Whether the change moves this page, and where to: null when the page is still served where it is,
 * or was not served by these settings to begin with (a proxy in front, say), so nothing is claimed.
 */
export function pageMove(
  location: PageLocation,
  stored: Served,
  after: Served,
): PageMove | null {
  const here = pagePlace(location, stored);
  if (!serves(stored, here.scheme, here.port)) {
    return null;
  }
  if (serves(after, here.scheme, here.port)) {
    return null;
  }
  // The same scheme where it is still served, else the other one.
  const keepsScheme =
    here.scheme === "https"
      ? after.enablessl
      : !(after.enablessl && after.forcesslonly);
  const other: Scheme = here.scheme === "https" ? "http" : "https";
  const scheme: Scheme = keepsScheme ? here.scheme : other;
  const port = scheme === "https" ? after.sslport : after.port;
  const standard = scheme === "https" ? 443 : 80;
  const url = pageUrl(
    {
      protocol: `${scheme}:`,
      hostname: location.hostname,
      port: port === standard ? "" : String(port),
    },
    location.hostname,
  );
  return { scheme, port, url };
}

/** Whether the change gives browsers on HTTPS a new certificate (it may warn once). */
export const newCertificateHere = (
  location: PageLocation,
  stored: WebGuiSettings,
  after: WebGuiSetSettingsRequest,
): boolean =>
  pagePlace(location, stored).scheme === "https" &&
  after.enablessl &&
  stored.enablessl &&
  after.sslcertificateref !== stored.sslcertificateref;
