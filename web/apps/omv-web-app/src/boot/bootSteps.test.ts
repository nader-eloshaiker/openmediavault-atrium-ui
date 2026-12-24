// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it, vi } from "vitest";
import { createBootProgress } from "./bootProgress.ts";
import {
  BOOT_DONE,
  bootReducer,
  bootSteps,
  doneCount,
  landingOfPath,
  nasNameOf,
  NO_SIGNALS,
  type BootState,
} from "./bootSteps.ts";

const booting = (from: "load" | "signIn" = "load"): BootState =>
  bootReducer(BOOT_DONE, { type: "begin", from });

describe("the steps", () => {
  it.each([
    [NO_SIGNALS, ["running", "waiting", "waiting"]],
    [
      { session: true, system: false, page: false },
      ["done", "running", "waiting"],
    ],
    [{ session: true, system: true, page: false }, ["done", "done", "running"]],
    // A read that came back before the one in front of it is done too.
    [
      { session: false, system: true, page: false },
      ["running", "done", "waiting"],
    ],
    [{ session: true, system: true, page: true }, ["done", "done", "done"]],
  ])("from %o", (signals, states) => {
    expect(bootSteps(signals).map((s) => s.state)).toEqual(states);
    expect(bootSteps(signals).map((s) => s.id)).toEqual([
      "session",
      "system",
      "page",
    ]);
  });

  it("counts the steps done", () => {
    expect(doneCount(NO_SIGNALS)).toBe(0);
    expect(doneCount({ session: true, system: true, page: false })).toBe(2);
  });
});

describe("the loading screen's state", () => {
  it("starts on load with nothing heard, and after a sign-in with the session heard", () => {
    expect(booting("load").signals).toEqual(NO_SIGNALS);
    expect(booting("signIn").signals.session).toBe(true);
    expect(booting().phase).toBe("booting");
  });

  it("keeps the sign-in card's size and the head's track", () => {
    const state = bootReducer(BOOT_DONE, {
      type: "begin",
      from: "signIn",
      landing: "page",
      seek: 7,
      cardHeight: 412,
    });
    expect(state).toMatchObject({ landing: "page", seek: 7, cardHeight: 412 });
  });

  it("leaves once every step is heard, then is done after its fade", () => {
    let state = booting();
    state = bootReducer(state, { type: "heard", step: "session" });
    state = bootReducer(state, { type: "heard", step: "system" });
    expect(state.phase).toBe("booting");
    state = bootReducer(state, { type: "heard", step: "page" });
    expect(state.phase).toBe("leaving");
    state = bootReducer(state, { type: "faded" });
    expect(state).toEqual(BOOT_DONE);
  });

  it("gives way to sign-in at once when there is no session", () => {
    const state = bootReducer(booting(), { type: "giveWay" });
    expect(state.phase).toBe("leaving");
    expect(state.signals).toEqual(NO_SIGNALS);
  });

  it("hears nothing once it is done", () => {
    expect(bootReducer(BOOT_DONE, { type: "heard", step: "system" })).toBe(
      BOOT_DONE,
    );
    expect(bootReducer(BOOT_DONE, { type: "named", name: "nas" })).toBe(
      BOOT_DONE,
    );
    expect(bootReducer(BOOT_DONE, { type: "giveWay" })).toBe(BOOT_DONE);
  });

  it("takes the NAS's name only when it is a host name", () => {
    expect(
      bootReducer(booting(), { type: "named", name: " nas.localdomain " })
        .nasName,
    ).toBe("nas.localdomain");
    const hostile = bootReducer(booting(), {
      type: "named",
      name: "<img src=x onerror=alert(1)>",
    });
    expect(hostile.nasName).toBeNull();
    expect(nasNameOf(42)).toBeNull();
    expect(nasNameOf("")).toBeNull();
  });
});

describe("the store", () => {
  it("tells its listeners only of a change", () => {
    const store = createBootProgress();
    const listener = vi.fn();
    const off = store.subscribe(listener);
    store.dispatch({ type: "heard", step: "page" });
    expect(listener).not.toHaveBeenCalled();
    store.dispatch({ type: "begin", from: "load" });
    expect(listener).toHaveBeenCalledTimes(1);
    off();
    store.dispatch({ type: "heard", step: "session" });
    expect(listener).toHaveBeenCalledTimes(1);
    expect(store.getState().signals.session).toBe(true);
  });
});

describe("the store's screens", () => {
  it("knows whether a loading screen shows it", () => {
    const store = createBootProgress();
    expect(store.isAttached()).toBe(false);
    const detach = store.attach();
    expect(store.isAttached()).toBe(true);
    detach();
    detach();
    expect(store.isAttached()).toBe(false);
  });
});

describe("where a page being loaded opens", () => {
  it.each([
    ["/ui/", "dashboard"],
    ["/ui", "dashboard"],
    ["/ui/index.html", "dashboard"],
    ["/ui/storage/disks", "page"],
    ["/ui/services/smb", "page"],
    ["/ui/sign-in", "page"],
  ] as const)("%s opens %s", (pathname, landing) => {
    expect(landingOfPath(pathname, "/ui/")).toBe(landing);
  });

  it("says the page, not the dashboard, for a deep address loaded fresh", () => {
    const state = bootReducer(BOOT_DONE, {
      type: "begin",
      from: "load",
      landing: landingOfPath("/ui/storage/disks", "/ui/"),
    });
    expect(state.landing).toBe("page");
  });
});
