// SPDX-License-Identifier: GPL-3.0-or-later
// Rows that open something (src/rows.css, owner 2026-12-07): the row link stretched over its row, the
// hover fill there at once and gone at once (owner, 2026-12-23: a hover never moves), the chevron,
// the press and the focus ring round the row. A row with no row link has no hover at all.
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
});

/** The declarations of the first rule whose selector matches. */
function block(selector) {
  const match = css.match(new RegExp(`${selector}\\s*\\{([^}]*)\\}`));
  assert.ok(match, `no rule for ${selector}`);
  return match[1];
}

describe("a row that opens something", () => {
  it("makes the row the link's containing block only when it holds a row link", () => {
    const host = block(
      String.raw`\[data-row\]:has\(\[data-slot="row-link"\]\)`,
    );
    assert.match(host, /position: relative;/);
    assert.match(host, /isolation: isolate;/);
  });

  it("stretches the link over the row and rings the row, inside it, on keyboard focus", () => {
    const overlay = block(
      String.raw`\[data-slot="row-link"\]::before,\s*\[data-slot="row-link"\]::after`,
    );
    assert.match(overlay, /position: absolute;/);
    assert.match(overlay, /inset-block: 0;/);
    const ring = block(
      String.raw`\[data-slot="row-link"\]:focus-visible::after`,
    );
    assert.match(ring, /outline: 2px solid var\(--theme-focus-ring\);/);
    assert.match(ring, /outline-offset: -2px;/);
    assert.match(
      block(String.raw`\[data-slot="row-link"\]:focus-visible`),
      /outline-style: none;/,
    );
  });

  it("washes the row in its area's hue, fading in place: quickly in, more quickly out", () => {
    // owner, 2026-12-23: colour, quick, and never a sweep that runs on behind the pointer.
    const rest = block(String.raw`\[data-slot="row-link"\]::before`);
    assert.match(rest, /z-index: -1;/);
    assert.match(rest, /opacity: 0;/);
    assert.match(
      rest,
      /background-color: var\(--row-fill, var\(--area-hover\)\);/,
    );
    assert.match(
      rest,
      /opacity var\(--duration-hover-out\) var\(--ease-standard\)/,
    );
    // Folded away at once, only once it is invisible: never a sweep.
    assert.match(rest, /scale 0s linear var\(--duration-hover-out\)/);
    assert.doesNotMatch(rest, /translate/);
    const hover = block(
      String.raw`:where\(\[data-row\]:hover\) \[data-slot="row-link"\]::before,\s*\[data-slot="row-link"\]:is\(:hover, :focus-visible\)::before`,
    );
    assert.match(hover, /opacity: 1;/);
    assert.match(
      hover,
      /opacity var\(--duration-hover-in\) var\(--ease-enter\)/,
    );
    assert.match(hover, /scale 0s,/);
    assert.doesNotMatch(hover, /scale var\(|translate|infinite/);
  });

  it("moves only a little and only by transform: the icon grows to 1.08, the chevron 3px", () => {
    assert.match(
      block(
        String.raw`\[data-row\]:has\(\[data-slot="row-link"\]\):hover \[data-slot="row-icon"\] > \*`,
      ),
      /scale: 1\.08;/,
    );
    assert.match(css, /translate: 0\.1875rem -50%;/);
    assert.match(css, /translate: -0\.1875rem -50%;/);
    const rows = css.slice(css.indexOf('[data-slot="row-link"]'));
    for (const [, body] of rows.matchAll(/:hover[^{]*\{([^}]*)\}/g)) {
      // Never a layout property, and never longer than the hover's own durations.
      assert.doesNotMatch(
        body,
        /\b(width|height|margin|padding|inset|top|left)\s*:/,
      );
      assert.doesNotMatch(body, /--duration-(fast|base|slow)/);
    }
  });

  it("keeps the colour and drops the movement under reduced motion", () => {
    assert.match(
      css,
      /@media \(prefers-reduced-motion: reduce\) \{\s*\[data-slot="row-icon"\] > \* \{\s*scale: none !important;/,
    );
    assert.match(css, /--duration-hover-in: 0ms;/);
  });

  it("turns the hovered or focused row's title the area's deep ink (owner, 2026-12-23)", () => {
    assert.match(
      block(
        String.raw`\[data-row\]:hover,\s*\[data-row\]:has\(\[data-slot="row-link"\]:focus-visible\)`,
      ),
      /--row-ink: var\(--row-ink-lit, var\(--area\)\);/,
    );
    assert.match(
      block(String.raw`\[data-row\]:has\(\[data-slot="row-link"\]:active\)`),
      /--row-ink: var\(--area-title\);/,
    );
    assert.match(
      block(String.raw`\[data-slot="row-link"\]`),
      /transition: color var\(--duration-hover-out\) var\(--ease-standard\);/,
    );
  });

  it("deepens the fill to the area's pressed step while pressed", () => {
    assert.match(
      block(String.raw`\[data-slot="row-link"\]:active::before`),
      /background-color: var\(--row-fill-pressed, var\(--area-pressed\)\);/,
    );
  });

  it("gives the chevron the area's ink on hover and focus, and moves it 3px only on hover", () => {
    const lit = block(
      String.raw`:where\(\[data-row\]:hover\) \[data-slot="row-link"\] \[data-part="row-chevron"\],\s*\[data-slot="row-link"\]:is\(:hover, :focus-visible\) \[data-part="row-chevron"\]`,
    );
    assert.match(lit, /color: var\(--area\);/);
    assert.doesNotMatch(lit, /translate:/);
    assert.match(
      block(
        String.raw`:where\(\[data-row\]:hover\) \[data-slot="row-link"\] \[data-part="row-chevron"\],\s*\[data-slot="row-link"\]:hover \[data-part="row-chevron"\]`,
      ),
      /translate: 0\.1875rem -50%;/,
    );
  });

  it("keeps a control in the row above the link", () => {
    const control = block(String.raw`\[data-slot="row-control"\]`);
    assert.match(control, /position: relative;/);
    assert.match(control, /z-index: 1;/);
  });

  it("opens the whole row in view from a pinned first cell, with the fill as the row's background", () => {
    // The sticky cell holds the overlay: it reaches the frame's visible width from there.
    assert.match(
      block(String.raw`\[data-row-pin\] \[data-slot="row-link"\]::after`),
      /inset-inline-end: calc\(100% - 100cqw\);/,
    );
    // No sweep from inside the cell, which stands above the rest of the row and would cover it.
    assert.match(
      block(String.raw`\[data-row-pin\] \[data-slot="row-link"\]::before`),
      /content: none;/,
    );
    assert.match(
      block(String.raw`\[data-row-pin\]`),
      /background-color: var\(--row-pin-ground, var\(--theme-surface\)\);/,
    );
    assert.match(
      block(
        String.raw`\[data-row\]:has\(> \[data-row-pin\] \[data-slot="row-link"\]\):hover,\s*\[data-row\]:hover > \[data-row-pin\]:has\(\[data-slot="row-link"\]\)`,
      ),
      /background-color: var\(--row-fill, var\(--area-hover\)\);/,
    );
    assert.match(
      block(
        String.raw`\[data-row\]:has\(> \[data-row-pin\] \[data-slot="row-link"\]\):active,\s*\[data-row\]:active > \[data-row-pin\]:has\(\[data-slot="row-link"\]\)`,
      ),
      /background-color: var\(--row-fill-pressed, var\(--area-pressed\)\);/,
    );
  });

  it("has no glow, edge strip or pulse, and grows only the row's icon, never the row", () => {
    const rows = css.slice(css.indexOf('[data-slot="row-link"]'));
    assert.doesNotMatch(
      rows.slice(0, 6000),
      /box-shadow|border-inline-start|animation:/,
    );
    for (const [, selector] of rows
      .slice(0, 6000)
      .matchAll(/([^{}]+)\{[^}]*scale: 1\.0/g)) {
      assert.match(selector, /\[data-slot="row-icon"\] > \*\s*$/);
    }
  });
});
