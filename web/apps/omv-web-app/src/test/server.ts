// SPDX-License-Identifier: GPL-3.0-or-later
// The one network boundary of the app's tests: an MSW server answering rpc.php with the contract's
// examples (@atrium-ui/react-api-omv/mocks). A request no handler answers is let through to the
// network guard, which refuses it and fails the test (setup.ts).
import {
  createRpcHandlers,
  PLUGIN_INDEX_PATH,
  type Answers,
} from "@atrium-ui/react-api-omv/mocks";
import { http, HttpResponse, type RequestHandler } from "msw";
import { setupServer } from "msw/node";

// By default there is no plugin index, as on a NAS where the tool has published none: the shell
// shows no plugin pages and asks nothing more. A test that wants plugin pages calls answerPlugins
// (plugins.ts). The handler is the server's own, so resetHandlers keeps it.
export const server = setupServer(
  http.get(
    `*${PLUGIN_INDEX_PATH}`,
    () => new HttpResponse(null, { status: 404 }),
  ),
);

/**
 * The plugin handlers of the running test (answerPlugins), kept in front of the rpc.php answers a
 * later `answer()` adds, so a plugin call never reaches the contract's handler. Emptied after each
 * test.
 */
export const pluginLayer: RequestHandler[] = [];

/** One rpc.php call as the server saw it: `Service.method`, and whether it was a background call. */
export interface SeenCall {
  call: string;
  params: unknown;
  background: boolean;
}

/** Every rpc.php call of the running test, in order. Emptied after each test. */
export const seenCalls: SeenCall[] = [];

server.events.on("request:start", async ({ request }) => {
  if (!request.url.endsWith("/rpc.php")) {
    return;
  }
  const body = (await request.clone().json()) as {
    service?: unknown;
    method?: unknown;
    params?: unknown;
    options?: { updatelastaccess?: unknown } | null;
  };
  seenCalls.push({
    call: `${String(body.service)}.${String(body.method)}`,
    params: body.params,
    background: body.options?.updatelastaccess === false,
  });
});

/** Answer rpc.php for this test: each operation's default example unless `answers` names another. */
export function answer(answers: Answers = {}): void {
  server.use(...pluginLayer, ...createRpcHandlers(answers));
}

/** The calls made so far, as `Service.method`. */
export const callNames = (): string[] => seenCalls.map((c) => c.call);
