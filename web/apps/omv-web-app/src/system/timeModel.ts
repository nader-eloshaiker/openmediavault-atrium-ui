// SPDX-License-Identifier: GPL-3.0-or-later
// The Date and time page's model (docs/design/redesign-system.md 2): the settings as the page edits
// them, what changed, what stops a save, and the request, read-change-write: the settings read just
// before the write, with only the changed fields replaced. OMV stores the time servers as one string
// and has stored them with commas and semicolons mixed; the page shows them as a list and sends a
// changed list with commas, as OMV's own form does.
import type {
  SystemSetTimeSettingsRequest,
  TimeSettings,
} from "@atrium-ui/react-api-omv/generated";

export interface TimeDraft {
  timezone: string;
  ntpenable: boolean;
  /** As typed: names or addresses, separated by commas. */
  servers: string;
  /** As typed: addresses, networks or names, separated by commas; empty for none. */
  clients: string;
}

export type TimeField = keyof TimeDraft;

/** The entries of a list as OMV stores or the page shows it. */
export const listOf = (text: string): string[] =>
  text
    .split(/[,;\s]+/)
    .map((entry) => entry.trim())
    .filter((entry) => entry !== "");

export const toTimeDraft = (stored: TimeSettings): TimeDraft => ({
  timezone: stored.timezone,
  ntpenable: stored.ntpenable,
  servers: listOf(stored.ntptimeservers).join(", "),
  clients: listOf(stored.ntpclients).join(", "),
});

const sameList = (a: string, b: string) =>
  listOf(a).join(",") === listOf(b).join(",");

/** The fields that differ from the stored ones, in the page's order. */
export function timeChanges(
  stored: TimeSettings,
  draft: TimeDraft,
): TimeField[] {
  const was = toTimeDraft(stored);
  const changed: TimeField[] = [];
  if (was.timezone !== draft.timezone) {
    changed.push("timezone");
  }
  if (was.ntpenable !== draft.ntpenable) {
    changed.push("ntpenable");
  }
  if (!sameList(was.servers, draft.servers)) {
    changed.push("servers");
  }
  if (!sameList(was.clients, draft.clients)) {
    changed.push("clients");
  }
  return changed;
}

/** A time server: a host name or an IPv4 or IPv6 address. */
const SERVER =
  /^(?:[A-Za-z0-9](?:[-A-Za-z0-9]*[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[-A-Za-z0-9]*[A-Za-z0-9])?)*\.?|[0-9A-Fa-f:.]*:[0-9A-Fa-f:.]*)$/;
/** A computer that may ask for the time: a server as above, or a network in CIDR notation. */
const CLIENT = /^(?:[A-Za-z0-9][-A-Za-z0-9.]*|[0-9A-Fa-f:.]+)(?:\/\d{1,3})?$/;

export type TimeProblem =
  | { field: "servers"; code: "system.time.problem.serversNeeded" }
  | { field: "servers"; code: "system.time.problem.serverBad"; entry: string }
  | { field: "clients"; code: "system.time.problem.clientBad"; entry: string };

/** What stops a save: time servers on with none given, or an entry that is not a name or address. */
export function timeProblems(draft: TimeDraft): TimeProblem[] {
  const problems: TimeProblem[] = [];
  const servers = listOf(draft.servers);
  if (draft.ntpenable && servers.length === 0) {
    problems.push({
      field: "servers",
      code: "system.time.problem.serversNeeded",
    });
  }
  const badServer = servers.find((entry) => !SERVER.test(entry));
  if (badServer !== undefined) {
    problems.push({
      field: "servers",
      code: "system.time.problem.serverBad",
      entry: badServer,
    });
  }
  const badClient = listOf(draft.clients).find((entry) => !CLIENT.test(entry));
  if (badClient !== undefined) {
    problems.push({
      field: "clients",
      code: "system.time.problem.clientBad",
      entry: badClient,
    });
  }
  return problems;
}

/** The request: the settings read just now, with the fields the page changed replaced. */
export function timeRequest(
  now: TimeSettings,
  stored: TimeSettings,
  draft: TimeDraft,
): SystemSetTimeSettingsRequest {
  const changed = new Set(timeChanges(stored, draft));
  return {
    timezone: changed.has("timezone") ? draft.timezone : now.timezone,
    ntpenable: changed.has("ntpenable") ? draft.ntpenable : now.ntpenable,
    ntptimeservers: changed.has("servers")
      ? listOf(draft.servers).join(",")
      : now.ntptimeservers,
    ntpclients: changed.has("clients")
      ? listOf(draft.clients).join(",")
      : now.ntpclients,
  };
}

export interface ZoneGroup {
  /** The part before the first "/", or "" for a zone without one. */
  region: string;
  zones: { value: string; place: string }[];
}

/** A zone's place, read: "Buenos Aires (Argentina)" for America/Argentina/Buenos_Aires. */
export function placeOf(zone: string): string {
  const parts = zone
    .split("/")
    .slice(1)
    .map((p) => p.replaceAll("_", " "));
  if (parts.length === 0) {
    return zone.replaceAll("_", " ");
  }
  const place = parts.at(-1) ?? zone;
  return parts.length > 1
    ? `${place} (${parts.slice(0, -1).join(", ")})`
    : place;
}

/** The zones grouped by region, in OMV's order; zones without a region last. */
export function zoneGroups(zones: readonly string[]): ZoneGroup[] {
  const groups = new Map<string, ZoneGroup>();
  for (const zone of zones) {
    const slash = zone.indexOf("/");
    const region = slash < 0 ? "" : zone.slice(0, slash);
    const group = groups.get(region) ?? { region, zones: [] };
    group.zones.push({ value: zone, place: placeOf(zone) });
    groups.set(region, group);
  }
  return [...groups.values()].sort((a, b) =>
    a.region === "" ? 1 : b.region === "" ? -1 : 0,
  );
}

/**
 * How far the NAS's clock is from this computer's, in milliseconds, from getTimeSettings' ISO 8601
 * date and the moment the reply arrived. The page adds it to this computer's time to count the NAS's
 * time on between readings.
 */
export function clockOffset(iso: string, receivedAt: number): number {
  const nas = Date.parse(iso);
  return Number.isNaN(nas) ? 0 : nas - receivedAt;
}
