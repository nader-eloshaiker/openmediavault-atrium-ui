// SPDX-License-Identifier: GPL-3.0-or-later
// The loading screen's steps as data (slice 16): which of "Checking your session", "Reading the
// system" and "Opening the dashboard" are done, from what the interface has really heard back, never
// from a clock. Pure: the signals come from boot/watchBoot.ts, the words from the page.
//
// - session: the server said a session exists (the probe on load, or the login's reply).
// - system: System.getInformation answered; it also gives the NAS's name.
// - page: the page the interface opens on has rendered, and the reads it started have settled.

/** One step of the loading screen, in the order they happen. */
export type BootStepId = "session" | "system" | "page";

export const BOOT_STEPS: readonly BootStepId[] = ["session", "system", "page"];

export type BootStepState = "waiting" | "running" | "done";

export type BootSignals = Readonly<Record<BootStepId, boolean>>;

export const NO_SIGNALS: BootSignals = {
  session: false,
  system: false,
  page: false,
};

/** Where the loading screen comes from: the page being loaded, or a sign-in just made. */
export type BootFrom = "load" | "signIn";

/**
 * - `booting`: the loading screen is up.
 * - `leaving`: everything is done (or there is no session); the screen fades out once.
 * - `done`: it is gone; the interface is in use.
 */
export type BootPhase = "booting" | "leaving" | "done";

export interface BootState {
  phase: BootPhase;
  from: BootFrom;
  signals: BootSignals;
  /** The NAS's host name, once System.getInformation has answered. */
  nasName: string | null;
  /** Where the interface opens: the start page, or another page held in memory. */
  landing: "dashboard" | "page";
  /** How far the sign-in page's disk head had moved, so the picture carries on from there. */
  seek: number;
  /** The sign-in card's height when the form gave way, so the card keeps its size (no shift). */
  cardHeight: number | null;
}

export const BOOT_DONE: BootState = {
  phase: "done",
  from: "load",
  signals: NO_SIGNALS,
  nasName: null,
  landing: "dashboard",
  seek: 0,
  cardHeight: null,
};

export type BootEvent =
  | {
      type: "begin";
      from: BootFrom;
      landing?: "dashboard" | "page";
      seek?: number;
      cardHeight?: number | null;
    }
  | { type: "heard"; step: BootStepId }
  | { type: "named"; name: string }
  /**
   * The page under the screen takes over before every step is heard: there is no session (the
   * sign-in page), or the page has been drawn and its reads take longer than the screen waits, so the
   * page's own loading states show them.
   */
  | { type: "giveWay" }
  | { type: "faded" };

/**
 * Where a page being loaded opens: the start page when the address is the interface's own root (the
 * base path, with or without its slash), another page for any deeper address. A sign-in says where
 * it goes by itself; this is for the first load, which used to say "the dashboard" on every page.
 */
export function landingOfPath(
  pathname: string,
  base: string,
): "dashboard" | "page" {
  const root = base.endsWith("/") ? base.slice(0, -1) : base;
  const rest = pathname.startsWith(root)
    ? pathname.slice(root.length)
    : pathname;
  return rest === "" || rest === "/" || rest === "/index.html"
    ? "dashboard"
    : "page";
}

/** A host name as the card shows it: trimmed, and only a name a host can have. */
export function nasNameOf(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }
  const name = value.trim();
  return /^[A-Za-z0-9][A-Za-z0-9.-]{0,252}$/.test(name) ? name : null;
}

export function bootReducer(state: BootState, event: BootEvent): BootState {
  switch (event.type) {
    case "begin":
      return {
        phase: "booting",
        from: event.from,
        // A sign-in that just succeeded is the server's word that the session exists.
        signals: { ...NO_SIGNALS, session: event.from === "signIn" },
        nasName: null,
        landing: event.landing ?? "dashboard",
        seek: event.seek ?? 0,
        cardHeight: event.cardHeight ?? null,
      };
    case "heard": {
      if (state.phase !== "booting" || state.signals[event.step]) {
        return state;
      }
      const signals = { ...state.signals, [event.step]: true };
      return {
        ...state,
        signals,
        phase: BOOT_STEPS.every((step) => signals[step])
          ? "leaving"
          : "booting",
      };
    }
    case "named": {
      const name = nasNameOf(event.name);
      return state.phase === "done" || name === null || name === state.nasName
        ? state
        : { ...state, nasName: name };
    }
    case "giveWay":
      return state.phase === "booting" ? { ...state, phase: "leaving" } : state;
    case "faded":
      return state.phase === "leaving" ? BOOT_DONE : state;
  }
}

/**
 * Each step's state: done once its signal is heard; the first step not done yet is the one in
 * progress; the rest wait. A later signal heard first (a read that came back early) is done too.
 */
export function bootSteps(
  signals: BootSignals,
): { id: BootStepId; state: BootStepState }[] {
  const running = BOOT_STEPS.find((step) => !signals[step]);
  return BOOT_STEPS.map((id) => ({
    id,
    state: signals[id] ? "done" : id === running ? "running" : "waiting",
  }));
}

/** How many steps are done: the disk's head seeks one track further for each. */
export const doneCount = (signals: BootSignals): number =>
  BOOT_STEPS.filter((step) => signals[step]).length;
