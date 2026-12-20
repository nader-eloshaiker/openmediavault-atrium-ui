// SPDX-License-Identifier: GPL-3.0-or-later
// Plugin pages in a test (pluginScenarios.ts): the mock's plugin index and the FTP, USB backup and
// ClamAV plugins' backend, which remembers what a test writes. Without answerPlugins a test sees no
// index (server.ts), as on a NAS without one.
import { forgetPluginIndex } from "@atrium-ui/react-api-omv/mocks";
import {
  newPluginMockState,
  pluginHandlers,
  type PluginMockState,
} from "../mocks/pluginScenarios.ts";
import type { MockSession } from "../mocks/scenarios.ts";
import { pluginLayer, server } from "./server.ts";

/**
 * Serve the mock's plugin index and answer the three plugins' calls for this test, in front of any
 * rpc.php answers, before or after renderApp. With `session` (renderApp's `mock`), plugin calls need a
 * signed-in session and a write leaves its module pending, so Config.isDirty and the band follow.
 * Returns the state the answers keep.
 */
export function answerPlugins(
  options: { state?: PluginMockState; session?: MockSession } = {},
): PluginMockState {
  const state = options.state ?? newPluginMockState();
  const { session } = options;
  forgetPluginIndex();
  const handlers = pluginHandlers(
    state,
    session === undefined
      ? {}
      : {
          signedIn: () => session.signedIn,
          dirty: (modules) => {
            session.fsDirty = { ...session.fsDirty, ...modules };
          },
        },
  );
  pluginLayer.splice(0, pluginLayer.length, ...handlers);
  server.use(...handlers);
  return state;
}

/** No plugin index for the rest of this test, and the next read of it happens again. */
export function noPluginIndex(): void {
  pluginLayer.length = 0;
  forgetPluginIndex();
}
