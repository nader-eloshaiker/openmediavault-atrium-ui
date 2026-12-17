// SPDX-License-Identifier: GPL-3.0-or-later
// The System pages' reads (docs/design/redesign-system.md 1): read on opening, on Refresh, after a save
// and, while the page holds no unsaved change, on window focus; nothing polls. Administrator-only,
// like every method here: a normal user's page makes none (UI-4).
import {
  usePerfStatsGet,
  usePowerMgmtEnumerateStandbyModes,
  usePowerMgmtGet,
  usePowerMgmtGetScheduleList,
  useSystemGetCpuGovernors,
  useSystemGetTimeSettings,
  useSystemGetTimeZoneList,
} from "@atrium-ui/react-api-omv/generated";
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
