// SPDX-License-Identifier: GPL-3.0-or-later
// Runs before every test file: Testing Library's matchers and clean-up, the MSW server on the
// contract's examples, the network guard that fails any test whose request nothing answered, and the
// row guard that fails any test that rendered a row with a second destination (rowLinkGuard.ts).
import { forgetPluginIndex } from "@atrium-ui/react-api-omv/mocks";
import "@testing-library/jest-dom/vitest";
import { cleanup, configure } from "@testing-library/react";
import { afterAll, afterEach, beforeAll, vi } from "vitest";
import { useConsoleViewStore } from "../stores/useConsoleViewStore.ts";
import { useTimeFormatStore } from "../stores/useTimeFormatStore.ts";
import { failOnLeakedRequests, installNetworkGuard } from "./networkGuard.ts";
import { rowLinkOffences } from "./rowLinkGuard.ts";
import { pluginLayer, seenCalls, server } from "./server.ts";

configure({ asyncUtilTimeout: 3000 });

installNetworkGuard();

// One browser for every machine (GitHub #222, format/dateTime.ts): it prefers German, then English.
// The interface's words stay English ("en"), and Automatic reads a 24-hour clock from the region,
// whatever locale the machine running the tests has.
Object.defineProperty(Object.getPrototypeOf(navigator) as object, "languages", {
  configurable: true,
  get: () => ["de-DE", "en"],
});

// Web Animations: cancel() rejects the animation's `finished` promise and marks that promise handled
// (the spec's [[PromiseIsHandled]]), so a browser reports nothing when no one waits on it. happy-dom
// rejects it without that mark, and a component that cancels its animation on unmount (the reach
// picture's light) fails the run with an unhandled AbortError. Mark it handled, as the spec does;
// anyone who awaits `finished` still sees the rejection.
const AnimationClass = (globalThis as { Animation?: typeof Animation })
  .Animation;
if (AnimationClass !== undefined) {
  // Inherited: happy-dom's window class extends its own implementation.
  const cancel = Reflect.get(AnimationClass.prototype, "cancel") as
    ((this: Animation) => void) | undefined;
  if (typeof cancel === "function") {
    Object.defineProperty(AnimationClass.prototype, "cancel", {
      configurable: true,
      writable: true,
      value(this: Animation) {
        this.finished.catch(() => undefined);
        cancel.call(this);
      },
    });
  }
}

beforeAll(() => {
  // "bypass": a request no handler answers goes on to the network guard below, which refuses it.
  server.listen({ onUnhandledFrame: "bypass" });
});

afterEach(() => {
  // Read before the clean-up empties the document; reported after it, so the next test starts clean.
  const offences = rowLinkOffences();
  cleanup();
  server.resetHandlers();
  seenCalls.length = 0;
  pluginLayer.length = 0;
  // The transport reads the index once per page load; each test is a new page load.
  forgetPluginIndex();
  // "Show as text" is held for the visit only (stores/useConsoleViewStore.ts).
  useConsoleViewStore.setState({ asText: {} });
  // The time format is one per browser; each test starts on Automatic.
  // Resetting writes the default back to storage: take it out again, so no test sees the key.
  useTimeFormatStore.setState({ timeFormat: "auto" });
  useTimeFormatStore.persist.clearStorage();
  vi.useRealTimers();
  vi.restoreAllMocks();
  failOnLeakedRequests();
  if (offences.length > 0) {
    throw new Error(
      `A row that opens a page holds another link (style guide 5.2):\n  ${offences.join("\n  ")}`,
    );
  }
});

afterAll(() => {
  server.close();
});
