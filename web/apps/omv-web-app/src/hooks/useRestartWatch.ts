// SPDX-License-Identifier: GPL-3.0-or-later
// The wait after Restart (docs/design/redesign-system.md 5): every 5 seconds one small background
// call (System.noop, `updatelastaccess: false`, UI-14) asks whether the NAS answers, each given 4
// seconds to reply. No reply means the NAS is down; a reply after that means it is back. When the
// session ended with the restart (OMV's usual case) the check gets a 401, and the transport and the
// application show sign-in with "The NAS restarted" (app.ts); the watch only stops. It stops when the
// reader stops it or leaves the page. The steps are powerModel's restartStep.
import { getSystemNoopQueryOptions } from "@atrium-ui/react-api-omv/generated";
import { isRpcError } from "@atrium-ui/react-api-omv/transport";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import {
  checkOutcome,
  RESTART_ANSWER_MS,
  RESTART_CHECK_MS,
  RESTART_START,
  restartStep,
  type RestartEvent,
  type RestartWatch,
} from "../system/powerModel.ts";

export function useRestartWatch() {
  const queryClient = useQueryClient();
  const [state, setState] = useState<RestartWatch>(RESTART_START);
  const checking = state.phase === "waiting";

  useEffect(() => {
    if (!checking) {
      return undefined;
    }
    let disposed = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const options = getSystemNoopQueryOptions({
      request: { background: true },
    });
    const step = (event: RestartEvent) => {
      if (!disposed) {
        setState((now) => restartStep(now, event));
      }
    };
    const check = async () => {
      timer = undefined;
      const cutOff = setTimeout(() => {
        void queryClient.cancelQueries({ queryKey: options.queryKey });
      }, RESTART_ANSWER_MS);
      try {
        await queryClient.fetchQuery({
          ...options,
          staleTime: 0,
          retry: false,
        });
        step("answered");
      } catch (error) {
        const outcome = checkOutcome(
          isRpcError(error) ? error.kind : undefined,
        );
        if (outcome === "session") {
          // The application shows sign-in; nothing more to check.
          disposed = true;
          return;
        }
        step(outcome);
      } finally {
        clearTimeout(cutOff);
      }
      // A step that ends the checks (back, stopped) re-runs this effect, whose clean-up clears it.
      if (!disposed) {
        timer = setTimeout(() => void check(), RESTART_CHECK_MS);
      }
    };
    timer = setTimeout(() => void check(), RESTART_CHECK_MS);
    return () => {
      disposed = true;
      if (timer !== undefined) {
        clearTimeout(timer);
      }
      void queryClient.cancelQueries({ queryKey: options.queryKey });
    };
  }, [checking, queryClient]);

  return {
    state,
    stop: () => setState((now) => restartStep(now, "stop")),
    again: () => setState((now) => restartStep(now, "again")),
  };
}
