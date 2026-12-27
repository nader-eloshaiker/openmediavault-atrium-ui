// SPDX-License-Identifier: GPL-3.0-or-later
// The NAS map's motions (src/nas-map.css, rethink 6.8, 7.2, 7.10): each runs on the motion tokens,
// only in answer to a cause (the first visit, a ghost becoming real), once, and with no colour of its
// own. The rows draw no connectors (owner, 2026-12-27).
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import { before, describe, it } from "node:test";
import { fileURLToPath } from "node:url";

const PKG = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(path.join(PKG, "package.json"));

async function loadStylesheet(id, base) {
  let file;
  if (id.startsWith(".") || id.startsWith("/")) {
    file = path.resolve(base, id);
  } else if (id === "tailwindcss") {
    file = require.resolve("tailwindcss/index.css");
  } else {
    file = createRequire(path.join(base, "index.js")).resolve(id);
  }
  return {
    path: file,
    base: path.dirname(file),
    content: await readFile(file, "utf8"),
  };
}

let css;
let source;
before(async () => {
  const tailwind = await import(require.resolve("tailwindcss"));
  const compile = tailwind.compile ?? tailwind.default.compile;
  const entry = path.join(PKG, "index.css");
  const compiler = await compile(await readFile(entry, "utf8"), {
    base: PKG,
    from: entry,
    loadStylesheet,
  });
  css = compiler.build([]);
  source = await readFile(path.join(PKG, "src/nas-map.css"), "utf8");
});

/** Every `animation` declaration in the map's rules. */
function animations() {
  return [...source.matchAll(/animation(?:-[a-z]+)?:\s*([^;]+);/g)].map(
    (m) => m[1],
  );
}

describe("the NAS map's motions", () => {
  it("are compiled into the stylesheet", () => {
    assert.match(css, /\[data-slot="nas-map"\]\[data-assemble="full"\]/);
    assert.match(css, /@keyframes nas-map-rise/);
  });

  it("run only on a cause: the first visit or a ghost becoming real", () => {
    for (const [, selector] of source.matchAll(
      /\n\s*([^{}@/]+)\{\s*\n\s*animation:/g,
    )) {
      assert.match(
        selector,
        /data-assemble="full"|data-fresh/,
        `an animation without a cause: ${selector.trim()}`,
      );
    }
  });

  it("take their durations and curves from the motion tokens, once", () => {
    for (const value of animations()) {
      if (/^(calc|var)\(/.test(value.trim()) && !/ /.test(value.trim())) {
        continue;
      }
      if (/^\s*(grow-y)\s*$/.test(value)) {
        continue;
      }
      assert.doesNotMatch(value, /\d+(\.\d+)?s\b(?![^(]*\))/, value);
      assert.doesNotMatch(value, /infinite|alternate/, value);
    }
    assert.match(source, /var\(--duration-fast\)/);
    assert.doesNotMatch(source, /#[0-9a-f]{3,8}\b/i);
  });

  it("keep every fade short: the fades run on --duration-fast", () => {
    for (const [, line] of source.matchAll(
      /fade-in (var\(--duration-[a-z]+\))/g,
    )) {
      assert.equal(line, "var(--duration-fast)");
    }
  });

  it("show one target in the row in focus: a plate on each thing, the fill there at once (foundation 7.2)", () => {
    assert.match(
      css,
      /\[data-slot="nas-map-row"\]\[data-focus="in"\] \[data-plate\]::before/,
    );
    const target = source.match(
      /\[data-plate\]\[data-target\]::after \{([^}]*)\}/,
    )?.[1];
    assert.ok(target, "the target fill");
    assert.match(target, /opacity: 1;/);
    // owner, 2026-12-23: a hover never moves. The fill and the chevron appear at once, in place.
    assert.doesNotMatch(target, /scale|transition/);
    const chevron = source.match(
      /\[data-plate\][^{]*> \[data-part="target-chevron"\] \{([^}]*)\}/,
    )?.[1];
    assert.ok(chevron, "the chevron");
    assert.doesNotMatch(chevron, /transition|translate: -?0\.25rem/);
    // No glow, blur, edge or colour of its own: the selected tint, from the tokens.
    assert.match(source, /background-color: var\(--theme-selected\);/);
    assert.doesNotMatch(source, /blur|box-shadow/);
    // The plates have no edge of their own: a change of ink only.
    for (const [, body] of source.matchAll(/\[data-plate\][^{]*\{([^}]*)\}/g)) {
      assert.doesNotMatch(body, /border(?!-radius)/);
    }
  });

  it("draw no connector on the rows: no wire rule and no pulse is left (owner, 2026-12-27)", () => {
    assert.doesNotMatch(source, /data-part="wire"|--wire-|nas-map-pulse/);
    assert.doesNotMatch(css, /nas-map-pulse/);
  });
});
