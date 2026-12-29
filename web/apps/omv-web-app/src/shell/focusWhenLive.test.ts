// SPDX-License-Identifier: GPL-3.0-or-later
import { afterEach, describe, expect, it } from "vitest";
import { focusWhenLive } from "./focusWhenLive.ts";

/** A root holding a section holding a focusable heading; `inert` names the elements made inert. */
function tree(inert: readonly ("root" | "section")[]) {
  const root = document.createElement("div");
  const section = document.createElement("section");
  const heading = document.createElement("h2");
  heading.tabIndex = -1;
  const other = document.createElement("button");
  section.append(heading);
  root.append(section);
  document.body.append(root, other);
  const parts = { root, section };
  for (const name of inert) {
    parts[name].setAttribute("inert", "");
  }
  return { ...parts, heading, other };
}

/** MutationObserver callbacks run as a microtask after the change. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

afterEach(() => {
  (document.activeElement as HTMLElement | null)?.blur();
  document.body.replaceChildren();
});

describe("focusWhenLive", () => {
  it.each([
    {
      name: "nothing inert: focus at once",
      inert: [] as const,
      lift: [] as const,
      focused: true,
    },
    {
      name: "the root inert, then live: focus then",
      inert: ["root"] as const,
      lift: ["root"] as const,
      focused: true,
    },
    {
      name: "the root inert and never live: no focus",
      inert: ["root"] as const,
      lift: [] as const,
      focused: false,
    },
    {
      name: "two inert ancestors, both lifted in turn: focus",
      inert: ["root", "section"] as const,
      lift: ["section", "root"] as const,
      focused: true,
    },
    {
      name: "two inert ancestors, only the inner lifted: no focus",
      inert: ["root", "section"] as const,
      lift: ["section"] as const,
      focused: false,
    },
  ])("$name", async ({ inert, lift, focused }) => {
    const t = tree(inert);
    focusWhenLive(t.heading);
    for (const name of lift) {
      t[name].removeAttribute("inert");
      await settle();
    }
    expect(document.activeElement === t.heading).toBe(focused);
  });

  it("takes nothing from the reader: focus they moved meanwhile stays", async () => {
    const t = tree(["root"]);
    focusWhenLive(t.heading);
    t.other.focus();
    t.root.removeAttribute("inert");
    await settle();
    expect(document.activeElement).toBe(t.other);
  });

  it("a cancelled wait never focuses", async () => {
    const t = tree(["root"]);
    const cancel = focusWhenLive(t.heading);
    cancel();
    t.root.removeAttribute("inert");
    await settle();
    expect(document.activeElement).not.toBe(t.heading);
  });

  it("an element no longer in the page is not focused", async () => {
    const t = tree(["root"]);
    focusWhenLive(t.heading);
    t.heading.remove();
    t.root.removeAttribute("inert");
    await settle();
    expect(document.activeElement).not.toBe(t.heading);
  });

  it("another attribute changing on the inert root changes nothing", async () => {
    const t = tree(["root"]);
    focusWhenLive(t.heading);
    t.root.setAttribute("data-phase", "booting");
    await settle();
    expect(document.activeElement).not.toBe(t.heading);
  });
});
