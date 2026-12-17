// SPDX-License-Identifier: GPL-3.0-or-later
// The System pages' reads (docs/design/redesign-system.md 1): read on opening, on Refresh, after a save
// and, while the page holds no unsaved change, on window focus; nothing polls. Administrator-only,
// like every method here: a normal user's page makes none (UI-4).
import {
  useCertificateMgmtGetList,
  useEmailNotificationGet,
  useNotificationGetList,
  usePerfStatsGet,
  usePluginGetList,
  usePowerMgmtEnumerateStandbyModes,
  usePowerMgmtGet,
  usePowerMgmtGetScheduleList,
  useSystemGetCpuGovernors,
  useSystemGetTimeSettings,
  useSystemGetTimeZoneList,
  type GetListRequest,
} from "@atrium-ui/react-api-omv/generated";
import { ALL_PLUGINS } from "../system/pluginsModel.ts";
import { ALL_POWER_JOBS } from "../system/powerModel.ts";

interface ReadOptions {
  /** Read again when the window gets focus (only while nothing on the page is changed). */
  focus?: boolean;
}

const onOpen = ({ focus = false }: ReadOptions) =>
  ({
    refetchOnMount: "always",
    refetchOnWindowFocus: focus ? "always" : false,
    refetchOnReconnect: false,
    staleTime: Number.POSITIVE_INFINITY,
  }) as const;

/** The time zone, the time servers and the NAS's date now (2). */
export const useTimeSettings = (options: ReadOptions = {}) =>
  useSystemGetTimeSettings({ query: onOpen(options) });

/** The time zones OMV accepts (2). They do not change while the NAS runs: read once a session. */
export const useTimeZones = () =>
  useSystemGetTimeZoneList({
    query: { staleTime: Number.POSITIVE_INFINITY, refetchOnWindowFocus: false },
  });

/** Whether performance statistics are collected (3). */
export const usePerfStats = (options: ReadOptions = {}) =>
  usePerfStatsGet({ query: onOpen(options) });

/** The power button, the standby mode and the CPU governor (5). */
export const usePowerSettings = (options: ReadOptions = {}) =>
  usePowerMgmtGet({ query: onOpen(options) });

/** The scheduled restarts, shutdowns and standbys (5), every one of them. */
export const usePowerJobs = (options: ReadOptions = {}) =>
  usePowerMgmtGetScheduleList(ALL_POWER_JOBS, { query: onOpen(options) });

/** The standby modes this NAS can do (5). They do not change while it runs: read once a session. */
export const useStandbyModes = () =>
  usePowerMgmtEnumerateStandbyModes({
    query: { staleTime: Number.POSITIVE_INFINITY, refetchOnWindowFocus: false },
  });

/** The CPU governors this NAS offers (5). Read once a session, like the standby modes. */
export const useCpuGovernors = () =>
  useSystemGetCpuGovernors({
    query: { staleTime: Number.POSITIVE_INFINITY, refetchOnWindowFocus: false },
  });
/** Every TLS certificate, by its description: the choices of the web interface's certificate (4). */
export const ALL_CERTIFICATES: GetListRequest = {
  start: 0,
  limit: null,
  sortfield: "comment",
  sortdir: "asc",
};

/** The TLS certificates the NAS keeps (4), read on opening like the settings beside them. */
export const useSslCertificates = (options: ReadOptions = {}) =>
  useCertificateMgmtGetList(ALL_CERTIFICATES, { query: onOpen(options) });

/** How the NAS sends mail (6): the password only as whether one is stored (the transport, UI-6). */
export const useMailSettings = (options: ReadOptions = {}) =>
  useEmailNotificationGet({ query: onOpen(options) });

/** Every event the NAS can send mail about, and whether it does (6). */
export const useNotificationEvents = (options: ReadOptions = {}) =>
  useNotificationGetList({ query: onOpen(options) });

/**
 * Every plugin on offer, with whether it is installed (9). Before the NAS ever refreshed its package
 * lists OMV refuses the read, so it is not tried again: the page points to Updates.
 */
export const usePluginList = (options: ReadOptions = {}) =>
  usePluginGetList(ALL_PLUGINS, {
    query: { ...onOpen(options), retry: false },
  });
