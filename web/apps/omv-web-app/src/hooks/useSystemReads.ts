// SPDX-License-Identifier: GPL-3.0-or-later
// The System pages' reads (docs/design/redesign-system.md 1): read on opening, on Refresh, after a save
// and, while the page holds no unsaved change, on window focus; nothing polls. Administrator-only,
// like every method here: a normal user's page makes none (UI-4).
import {
  getAptEnumerateUpgradedQueryOptions,
  useAptEnumerateUpgraded,
  useAptGetSoftwareSettings,
  useAptGetUpdatesSettings,
  useCertificateMgmtGetList,
  useCronGet,
  useCronGetList,
  useEmailNotificationGet,
  useFolderBrowserGet,
  useNotificationGetList,
  usePerfStatsGet,
  usePluginGetList,
  usePowerMgmtEnumerateStandbyModes,
  usePowerMgmtGet,
  usePowerMgmtGetScheduleList,
  useSyslogGetSettings,
  useSystemGetCpuGovernors,
  useSystemGetTimeSettings,
  useSystemGetTimeZoneList,
  useUserMgmtEnumerateAllGroups,
  useUserMgmtEnumerateAllUsers,
  type FolderBrowserGetRequest,
  type GetListRequest,
} from "@atrium-ui/react-api-omv/generated";
import { useQuery } from "@tanstack/react-query";
import { ALL_ACCOUNTS, ALL_CRON_JOBS } from "../system/cronModel.ts";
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

/** Remote logging: whether the system log is also sent to another computer, and where. */
export const useRemoteLogging = (options: ReadOptions = {}) =>
  useSyslogGetSettings({ query: onOpen(options) });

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

/**
 * The packages the next upgrade installs or replaces (8). Before the NAS ever refreshed its package
 * lists OMV refuses the read, so it is not tried again: the page says "Not checked yet".
 */
export const useUpgradeList = (options: ReadOptions = {}) =>
  useAptEnumerateUpgraded({ query: { ...onOpen(options), retry: false } });

/** How often the list is read again while the NAS does not answer after an install (8). */
export const UPGRADE_WAIT_MS = 3_000;

/**
 * The wait after an install lost the connection (8): a second observer of the list, enabled only
 * while `active`, as a background read every few seconds until the NAS answers again.
 */
export const useUpgradeListWait = (active: boolean) =>
  useQuery({
    ...getAptEnumerateUpgradedQueryOptions({
      request: { background: true },
    }),
    enabled: active,
    refetchInterval: active ? UPGRADE_WAIT_MS : false,
    refetchIntervalInBackground: true,
    refetchOnMount: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    staleTime: Number.POSITIVE_INFINITY,
    retry: false,
  });

/** Whether security updates install by themselves, and how often the NAS e-mails the list (8). */
export const useUpdatesSettings = (options: ReadOptions = {}) =>
  useAptGetUpdatesSettings({ query: onOpen(options) });

/** Whether pre-release and community-maintained updates are offered (8). */
export const useSoftwareSettings = (options: ReadOptions = {}) =>
  useAptGetSoftwareSettings({ query: onOpen(options) });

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

/** Every scheduled task (10), each as stored. */
export const useCronJobs = (options: ReadOptions = {}) =>
  useCronGetList(ALL_CRON_JOBS, { query: onOpen(options) });

/**
 * One scheduled task (10), by the UUID from the page's address, already checked against the UUID
 * pattern; null makes no call (UI-4). OMV's own refusal of an unknown UUID is not tried again.
 */
export const useCronJob = (uuid: string | null, options: ReadOptions = {}) =>
  useCronGet(
    { uuid: uuid ?? "" },
    { query: { ...onOpen(options), enabled: uuid !== null, retry: false } },
  );

/** Every group on the NAS, system groups included: a plugin page's group picker. Read once a session. */
export const useAllGroups = () =>
  useUserMgmtEnumerateAllGroups({
    query: { staleTime: Number.POSITIVE_INFINITY, refetchOnWindowFocus: false },
  });

/**
 * The folders in one folder of a mount point or shared folder: a plugin page's folder chooser. Read
 * while the chooser is open (`place` null reads nothing); each folder once until the chooser opens
 * again.
 */
export const useFolders = (place: FolderBrowserGetRequest | null) =>
  useFolderBrowserGet(place ?? { uuid: "", type: "mntent", path: "" }, {
    query: {
      enabled: place !== null,
      staleTime: 30_000,
      refetchOnWindowFocus: false,
      retry: false,
    },
  });

/** Every account on the NAS, for "Runs as" (10). Read once a session; accounts change rarely. */
export const useAllAccounts = () =>
  useUserMgmtEnumerateAllUsers(ALL_ACCOUNTS, {
    query: { staleTime: Number.POSITIVE_INFINITY, refetchOnWindowFocus: false },
  });
