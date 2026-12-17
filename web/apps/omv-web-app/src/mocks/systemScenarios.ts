// SPDX-License-Identifier: GPL-3.0-or-later
// What the System pages' mock answers remember between calls (docs/design/redesign-system.md), in every
// scenario: the settings as last saved this session, so a page reads back what it wrote. Each write
// marks the modules OMV marks (read from source, OMV 8.x), which System.getInformation then reports.
import { CONTRACT_EXAMPLES } from "@atrium-ui/react-api-omv/examples";
import type {
  SystemSetTimeSettingsRequest,
  WebGuiSetSettingsRequest,
} from "@atrium-ui/react-api-omv/generated";
import type { FixedAnswer } from "@atrium-ui/react-api-omv/mocks";

/** The modules each System write marks pending, with OMV's descriptions of them. */
export const SYSTEM_MODULES = {
  timezone: "Time zone.",
  chrony: "Chrony, an implementation of the Network Time Protocol (NTP).",
  cron: "Cron, the job scheduler.",
  collectd: "Collectd, the collector of performance statistics.",
  rrdcached: "Rrdcached, the cache of the statistics files.",
  monit: "Monit, the process and service monitor.",
  nginx: "Nginx, the web server.",
} as const;

export const SYSTEM_DIRTY = {
  time: ["timezone", "chrony", "cron"],
  perfstats: ["collectd", "rrdcached", "monit"],
  webgui: ["nginx", "monit"],
} as const satisfies Record<string, readonly (keyof typeof SYSTEM_MODULES)[]>;

export interface SystemMockState {
  time: SystemSetTimeSettingsRequest;
  /** Whether performance statistics are collected (PerfStats). */
  perfstats: boolean;
  /** The web interface's settings (WebGui). */
  webgui: WebGuiSetSettingsRequest;
}

/**
 * The System answers' first state. `https`: the web interface as in the httpsOn story (HTTPS on with
 * the one certificate); else the captured plain-HTTP settings, on port 80 like the mock's address.
 */
export function newSystemMockState(
  options: { https?: boolean } = {},
): SystemMockState {
  const { timezone, ntpenable, ntptimeservers, ntpclients } =
    CONTRACT_EXAMPLES.systemGetTimeSettings.defaults.value;
  return {
    time: { timezone, ntpenable, ntptimeservers, ntpclients },
    perfstats: CONTRACT_EXAMPLES.perfStatsGet.enabled.value.enable,
    webgui: {
      ...(options.https === true
        ? CONTRACT_EXAMPLES.webGuiGetSettings.https.value
        : CONTRACT_EXAMPLES.webGuiGetSettings.http.value),
    },
  };
}

/** The NAS's date in OMV's two forms, as getTimeSettings adds it (`%c` and ISO 8601), in UTC. */
function dateNow(now: Date) {
  const iso = `${now.toISOString().slice(0, 19)}+00:00`;
  return {
    local: now.toUTCString().replace(" GMT", ""),
    ISO8601: iso,
  };
}

/** System.getTimeSettings: the stored settings with the date now. */
export const timeSettingsAnswer = (
  state: SystemMockState,
  now: Date = new Date(),
): FixedAnswer => ({
  status: 200,
  value: { date: dateNow(now), ...state.time },
});

/** System.setTimeSettings: OMV refuses a zone it does not list; else stores it, in its stored shape. */
export function setTimeSettingsAnswer(
  state: SystemMockState,
  params: SystemSetTimeSettingsRequest,
): FixedAnswer {
  const zones: readonly string[] =
    CONTRACT_EXAMPLES.systemGetTimeZoneList.some.value;
  if (!zones.includes(params.timezone)) {
    return { status: 500, message: "Invalid time zone." };
  }
  state.time = { ...params };
  return {
    status: 200,
    value: {
      timezone: params.timezone,
      ntp: {
        enable: params.ntpenable,
        timeservers: params.ntptimeservers,
        clients: params.ntpclients,
      },
    },
  };
}

/** PerfStats.get: whether statistics are collected. */
export const perfStatsAnswer = (state: SystemMockState): FixedAnswer => ({
  status: 200,
  value: { enable: state.perfstats },
});

/** PerfStats.set: stores the setting and returns it. */
export function setPerfStatsAnswer(
  state: SystemMockState,
  params: { enable: boolean },
): FixedAnswer {
  state.perfstats = params.enable;
  return { status: 200, value: { enable: params.enable } };
}

/** WebGui.getSettings: the stored settings. */
export const webGuiSettingsAnswer = (state: SystemMockState): FixedAnswer => ({
  status: 200,
  value: { ...state.webgui },
});

/** WebGui.setSettings: stores every field, as OMV replaces the whole object, and returns it. */
export function setWebGuiSettingsAnswer(
  state: SystemMockState,
  params: WebGuiSetSettingsRequest,
): FixedAnswer {
  state.webgui = { ...params };
  return { status: 200, value: { ...params } };
}
