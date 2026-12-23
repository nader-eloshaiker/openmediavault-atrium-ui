// SPDX-License-Identifier: GPL-3.0-or-later
// The dashboard as the person chose it (dashboard/boardModel.ts): read from OMV's per-user store
// with the disk kinds (one read of the store per session, the same query), against the plugins'
// items on offer in the checked plugin index. A write is the whole value, made only when the person
// saves the chooser or dismisses the notice of new items (UI-4); the session's copy is set first, so
// the disk kinds learned meanwhile keep. A failed write puts the session's copy back and is shown.
import {
  getWebGuiGetLocalStorageItemsQueryKey,
  useWebGuiGetLocalStorageItems,
  webGuiSetLocalStorageItem,
} from "@atrium-ui/react-api-omv/generated";
import { usePluginIndex } from "@atrium-ui/react-api-omv/plugins";
import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useMemo } from "react";
import {
  BOARD_KEY,
  boardOf,
  boardValue,
  offersOf,
  type Board,
} from "../dashboard/boardModel.ts";
import { STORE_DEVICE_TYPE } from "../disks/driveKindStore.ts";

const STORE = { devicetype: STORE_DEVICE_TYPE } as const;

const ONCE = {
  staleTime: Number.POSITIVE_INFINITY,
  gcTime: Number.POSITIVE_INFINITY,
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
  retry: false,
} as const;

export interface DashboardBoard {
  /** "loading" until the store and the index answer; "failed" when the store could not be read. */
  status: "loading" | "failed" | "ready";
  board: Board;
  error: unknown;
  /** Read the store again (the chooser's "Try again"). */
  retry: () => void;
  /** Store the board; rejects when the write failed, with the session's copy put back. */
  save: (board: Board) => Promise<void>;
}

/** `enabled` false reads nothing (a normal user). */
export function useDashboardBoard(enabled = true): DashboardBoard {
  const queryClient = useQueryClient();
  const store = useWebGuiGetLocalStorageItems(STORE, {
    query: { enabled, ...ONCE },
  });
  const index = usePluginIndex(enabled);
  const offers = useMemo(() => offersOf(index.data, "admin"), [index.data]);
  const items: unknown = store.isSuccess ? store.data : undefined;
  const board = useMemo(() => boardOf(items, offers), [items, offers]);

  const save = useCallback(
    async (next: Board) => {
      const key = getWebGuiGetLocalStorageItemsQueryKey(STORE);
      const before: unknown = queryClient.getQueryData(key);
      const value = boardValue(next);
      queryClient.setQueryData(key, {
        ...(typeof before === "object" && before !== null ? before : {}),
        [BOARD_KEY]: value,
      });
      try {
        await webGuiSetLocalStorageItem({ ...STORE, key: BOARD_KEY, value });
      } catch (error) {
        queryClient.setQueryData(key, before);
        throw error;
      }
    },
    [queryClient],
  );

  const status = store.isError
    ? "failed"
    : store.isPending || index.isPending
      ? "loading"
      : "ready";
  return {
    status: enabled ? status : "ready",
    board,
    error: store.error,
    retry: () => {
      void store.refetch();
    },
    save,
  };
}
