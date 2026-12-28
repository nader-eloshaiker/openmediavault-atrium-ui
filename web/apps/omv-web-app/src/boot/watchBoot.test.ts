// SPDX-License-Identifier: GPL-3.0-or-later
// The loading screen's watcher (slice 16): its one safety limit. When the router never reports that
// the page is drawn (seen once on an iPhone after a sign-in), the screen still gives way over a
// signed-in app, and never over the sign-in page.
import { QueryClient } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { App } from "../app.ts";
import { createSessionStore } from "../session/sessionStore.ts";
import { createBootProgress } from "./bootProgress.ts";
import { BOOT_LONGEST_MS, watchBoot } from "./watchBoot.ts";

function appAt(pathname: string, signedIn: boolean): App {
  const session = createSessionStore();
  if (signedIn) {
    session.dispatch({ type: "signedIn", username: "admin", role: "admin" });
  }
  return {
    queryClient: new QueryClient(),
    session,
    // A router that never reports a render.
    router: {
      state: { location: { pathname } },
      subscribe: () => () => undefined,
    },
  } as unknown as App;
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("the loading screen's safety limit", () => {
  it("gives way over a signed-in app whose page never reports that it is drawn", () => {
    const progress = createBootProgress();
    progress.dispatch({ type: "begin", from: "load" });
    const stop = watchBoot(appAt("/ui/", true), progress);
    vi.advanceTimersByTime(BOOT_LONGEST_MS - 1);
    expect(progress.getState().phase).toBe("booting");
    vi.advanceTimersByTime(1);
    expect(progress.getState().phase).toBe("leaving");
    stop();
  });

  it("starts counting from the sign-in, not before it", () => {
    const progress = createBootProgress();
    progress.dispatch({ type: "begin", from: "load" });
    const app = appAt("/ui/", false);
    const stop = watchBoot(app, progress);
    vi.advanceTimersByTime(BOOT_LONGEST_MS * 2);
    expect(progress.getState().phase).toBe("booting");
    app.session.dispatch({
      type: "signedIn",
      username: "admin",
      role: "admin",
    });
    vi.advanceTimersByTime(BOOT_LONGEST_MS);
    expect(progress.getState().phase).toBe("leaving");
    stop();
  });

  it("never gives way over the sign-in page by itself", () => {
    const progress = createBootProgress();
    progress.dispatch({ type: "begin", from: "signIn" });
    const stop = watchBoot(appAt("/ui/sign-in", true), progress);
    vi.advanceTimersByTime(BOOT_LONGEST_MS * 2);
    expect(progress.getState().phase).toBe("booting");
    stop();
  });
});
