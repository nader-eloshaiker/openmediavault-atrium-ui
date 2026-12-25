// SPDX-License-Identifier: GPL-3.0-or-later
// The values and hooks behind the Foundations pages' frames (foundations-kit.tsx): the contexts a
// probe is read in, the readings, declared values as the manifest gives them, and playing a motion.
import * as React from "react";
import { parseComputed, toHex } from "./colour-read";
import { variableByName, type Declared, type Token } from "./foundations-map";

export type ContextId = "light" | "dark" | "compact";

export const CONTEXTS: readonly {
  id: ContextId;
  theme: "light" | "dark";
  density: "comfortable" | "compact";
}[] = [
  { id: "light", theme: "light", density: "comfortable" },
  { id: "dark", theme: "dark", density: "comfortable" },
  { id: "compact", theme: "light", density: "compact" },
];

export interface Probe {
  id: string;
  /** The class to read; empty to read a variable off the context. */
  className: string;
  read: (style: CSSStyleDeclaration) => string;
}

export type Reading = Readonly<Record<ContextId, string>>;

export type Readings = ReadonlyMap<string, Reading>;

export const ReadingsContext = React.createContext<Readings>(new Map());

export function useReading(id: string): Reading | undefined {
  return React.use(ReadingsContext).get(id);
}

/** A computed colour as hex, with its alpha where it has one. */
export function colourValue(value: string): string {
  const colour = parseComputed(value);
  if (!colour) {
    return value;
  }
  if (colour.a === 0) {
    return "transparent";
  }
  return colour.a < 1
    ? `${toHex(colour)} at ${String(Math.round(colour.a * 100))}%`
    : toHex(colour);
}

/** Times as milliseconds, as the tokens write them: a built stylesheet may say `.16s` for `160ms`. */
export function msValue(value: string): string {
  return value.replace(
    /(^|[\s,(])(\d*\.?\d+)s\b/g,
    (_, before: string, n: string) =>
      `${before}${String(Math.round(Number(n) * 1000))}ms`,
  );
}

/** A variable read off its context: what it resolves to, its own `var()` references substituted. */
export const variableProbe = (name: string): Probe => ({
  id: name,
  className: "",
  read: (style) => style.getPropertyValue(name).trim(),
});

// ─── Declared values ──────────────────────────────────────────────────────────────────────────────

/** `var(--color-graphite-100)` as `graphite-100`, a colour mix as `brand-600 at 9%`. */
export function shortValue(value: string): string {
  return value
    .replace(
      /color-mix\(in srgb, (.+?) (\d+)%, transparent\)/g,
      (_, colour: string, amount: string) => `${colour} at ${amount}%`,
    )
    .replace(/var\(--color-([\w-]+)\)/g, "$1");
}

const whereIs = (declared: readonly Declared[], where: string) =>
  declared.find((d) => d.where === where)?.value;

/**
 * What a token is declared as, per theme and density: its own value, or, where it reads one
 * variable, that variable's values (`--color-page` reads `--theme-page`, light and dark).
 */
export function declaredOf(token: Token): {
  chain: string[];
  light: string;
  dark: string;
  compact: string;
} {
  const [first] = token.reads;
  const variable =
    token.reads.length === 1 && first ? variableByName.get(first) : undefined;
  if (variable && /^var\([\w-]+\)$/.test(token.value)) {
    const light = whereIs(variable.declared, ":root") ?? token.value;
    return {
      chain: [token.name, variable.name],
      light,
      dark: whereIs(variable.declared, ".dark") ?? light,
      compact: whereIs(variable.declared, '[data-density="compact"]') ?? light,
    };
  }
  return {
    chain: [token.name],
    light: token.value,
    dark: token.value,
    compact:
      whereIs(token.overrides, '[data-density="compact"]') ?? token.value,
  };
}

export interface Fact {
  label: string;
  value: React.ReactNode;
}

/**
 * The resolved value in both themes, and in compact density where it differs: one line when the
 * themes agree, so a page says at a glance which values change with the theme.
 */
export function readingFacts(
  reading: Reading | undefined,
  format: (value: string) => string = (v) => v,
): Fact[] {
  if (!reading) {
    return [{ label: "Resolved", value: "…" }];
  }
  const light = format(reading.light);
  const dark = format(reading.dark);
  const compact = format(reading.compact);
  const facts: Fact[] =
    light === dark
      ? [{ label: "Light and dark", value: light || "none" }]
      : [
          { label: "Light", value: light || "none" },
          { label: "Dark", value: dark || "none" },
        ];
  if (compact !== light) {
    facts.push({ label: "Compact", value: compact || "none" });
  }
  return facts;
}

/**
 * Plays a motion once: each press remounts the sample, and `started` turns true two frames after
 * the mount, so a transition has a first frame to run from. Before the first press the sample shows
 * its end state.
 */
export function usePlay(): {
  run: number;
  started: boolean;
  play: () => void;
} {
  const [run, setRun] = React.useState(0);
  const [started, setStarted] = React.useState(true);
  React.useEffect(() => {
    if (run === 0) {
      return;
    }
    let second = 0;
    const first = requestAnimationFrame(() => {
      second = requestAnimationFrame(() => {
        setStarted(true);
      });
    });
    return () => {
      cancelAnimationFrame(first);
      cancelAnimationFrame(second);
    };
  }, [run]);
  return {
    run,
    started,
    play: () => {
      setStarted(false);
      setRun((n) => n + 1);
    },
  };
}
