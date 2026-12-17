// SPDX-License-Identifier: GPL-3.0-or-later
// The System pages' reads (docs/design/redesign-system.md 1): read on opening, on Refresh, after a save
// and, while the page holds no unsaved change, on window focus; nothing polls. Administrator-only,
// like every method here: a normal user's page makes none (UI-4).
import {
  usePerfStatsGet,
  useSystemGetTimeSettings,
  useSystemGetTimeZoneList,
} from "@atrium-ui/react-api-omv/generated";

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
