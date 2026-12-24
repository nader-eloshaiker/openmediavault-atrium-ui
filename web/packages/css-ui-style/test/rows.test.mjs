// SPDX-License-Identifier: GPL-3.0-or-later
// Rows that open something (src/rows.css, owner 2026-12-07): the row link stretched over its row, the
// highlight by form and never by a shade (owner, 2026-12-24: the row stands on the raised shadow,
// outlined inside in its area's ink with an inward glow, and nothing moves), the chevron, the press and the focus ring round the row. A row with no row link has no hover.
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

  it("highlights the row by form, never by a shade: a card on its own ground, outlined in the area's ink", () => {
    // owner, 2026-12-24: "I want the row to highlight, shading it causes confusion".
    const rest = block(String.raw`\[data-slot="row-link"\]::before`);
    assert.match(rest, /z-index: -1;/);
    assert.match(rest, /opacity: 0;/);
    assert.match(
      rest,
      /background-color: var\(--row-ground, var\(--theme-surface\)\);/,
    );
    assert.match(
      rest,
      /box-shadow: var\(--row-glow\), var\(--theme-shadow-raised\);/,
    );
    assert.match(rest, /outline: 2px solid var\(--area\);/);
    assert.match(rest, /outline-offset: -2px;/);
    assert.doesNotMatch(rest, /--area-hover|--area-wash|--row-fill/);
    assert.match(
      rest,
      /opacity var\(--duration-hover-out\) var\(--ease-standard\)/,
    );
    // Folded away at once, only once it is invisible: never a sweep.
    assert.match(rest, /scale 0s linear var\(--duration-hover-out\)/);
    const hover = block(
      String.raw`:where\(\[data-row\]:hover\) \[data-slot="row-link"\]::before,\s*\[data-slot="row-link"\]:hover::before`,
    );
    assert.match(hover, /opacity: 1;/);
    assert.match(
      hover,
      /opacity var\(--duration-hover-in\) var\(--ease-enter\)/,
    );
    assert.doesNotMatch(hover, /infinite|background/);
    // No shade anywhere in the rows' rules.
    const rows = css.slice(
      css.indexOf('[data-row]:has([data-slot="row-link"])'),
    );
    assert.doesNotMatch(
      rows.slice(0, 9000),
      /--area-hover|--area-pressed|--row-fill/,
    );
  });

  it("raises the row under the pointer without moving it, and keeps the outline and glow when pressed", () => {
    const up = block(
      String.raw`\[data-row\]:has\(\[data-slot="row-link"\]\):hover`,
    );
    assert.match(up, /z-index: 1;/);
    // Nothing moves: no lift of the row's words (owner, 2026-12-24: the lift offset the content).
    const rows = css.slice(
      css.indexOf('[data-row]:has([data-slot="row-link"])'),
    );
    const beforeChevron = rows.slice(
      0,
      rows.indexOf('[data-part="row-chevron"]'),
    );
    assert.doesNotMatch(
      beforeChevron,
      /translate: 0 -2px|inset-block-end: -2px/,
    );
    // The glow: the area's ink, inset, reaching inward from the outline.
    assert.match(
      block(String.raw`\[data-row\]:has\(\[data-slot="row-link"\]\)`),
      /--row-glow: inset 0 0 [^;]*color-mix\(in srgb, var\(--area\) \d+%, transparent\);/,
    );
    // Pressed, the shadow goes; the glow stays.
    assert.match(
      block(String.raw`\[data-slot="row-link"\]:active::before`),
      /box-shadow: var\(--row-glow\);/,
    );
  });

  it("moves only by transform: the icon grows to 1.12, the chevron 4px", () => {
    assert.match(
      block(
        String.raw`\[data-row\]:has\(\[data-slot="row-link"\]\):hover \[data-slot="row-icon"\] > \*`,
      ),
      /scale: 1\.12;/,
    );
    assert.match(css, /translate: 0\.25rem -50%;/);
    assert.match(css, /translate: -0\.25rem -50%;/);
    const rows = css.slice(
      css.indexOf('[data-row]:has([data-slot="row-link"])'),
    );
    for (const [, body] of rows.matchAll(/:hover[^{]*\{([^}]*)\}/g)) {
      // Never a layout property, and never longer than the hover's own durations.
      assert.doesNotMatch(body, /\b(width|height|margin|padding|top|left)\s*:/);
      assert.doesNotMatch(body, /--duration-(fast|base|slow)/);
    }
  });

  it("keeps the outline, the glow and the ink and drops the movement and the shadow under reduced motion", () => {
    assert.match(
      css,
      /@media \(prefers-reduced-motion: reduce\) \{\s*\[data-slot="row-link"\]::before \{\s*box-shadow: var\(--row-glow\) !important;/,
    );
    assert.match(
      css,
      /\[data-motion="reduced"\] \[data-slot="row-link"\]::before \{\s*box-shadow: var\(--row-glow\) !important;/,
    );
    assert.match(
      css,
      /\[data-slot="row-icon"\] > \* \{\s*scale: none !important;/,
    );
    assert.match(css, /--duration-hover-in: 0ms;/);
  });

  it("turns the hovered or focused row's title the area's ink, and the deep ink while pressed", () => {
    assert.match(
      block(
        String.raw`\[data-row\]:hover,\s*\[data-row\]:has\(\[data-slot="row-link"\]:focus-visible\)`,
      ),
      /--row-ink: var\(--area\);/,
    );
    assert.match(
      css,
      /\[data-row\]:has\(\[data-slot="row-link"\]:active\) \{\s*--row-ink: var\(--area-title\);/,
    );
    assert.match(
      block(String.raw`\[data-slot="row-link"\]`),
      /transition: color var\(--duration-hover-out\) var\(--ease-standard\);/,
    );
  });

  it("gives the chevron the area's ink on hover and focus, and moves it 4px only on hover", () => {
    const lit = block(
      String.raw`:where\(\[data-row\]:hover\) \[data-slot="row-link"\] \[data-part="row-chevron"\],\s*\[data-slot="row-link"\]:is\(:hover, :focus-visible\) \[data-part="row-chevron"\]`,
    );
    assert.match(lit, /color: var\(--area\);/);
    assert.doesNotMatch(lit, /translate:/);
    assert.match(
      block(
        String.raw`:where\(\[data-row\]:hover\) \[data-slot="row-link"\] \[data-part="row-chevron"\],\s*\[data-slot="row-link"\]:hover \[data-part="row-chevron"\]`,
      ),
      /translate: 0\.25rem -50%;/,
    );
  });

  it("keeps a control in the row above the link", () => {
    const control = block(String.raw`\[data-slot="row-control"\]`);
    assert.match(control, /position: relative;/);
    assert.match(control, /z-index: 1;/);
  });

  it("opens the whole row in view from a pinned first cell, outlined on the row and not lifted", () => {
    // The sticky cell holds the overlay: it reaches the frame's visible width from there.
    assert.match(
      block(String.raw`\[data-row-pin\] \[data-slot="row-link"\]::after`),
      /inset-inline-end: calc\(100% - 100cqw\);/,
    );
    // No card from inside the cell, which stands above the rest of the row and would cover it.
    assert.match(
      block(String.raw`\[data-row-pin\] \[data-slot="row-link"\]::before`),
      /content: none;/,
    );
    assert.match(
      block(String.raw`\[data-row-pin\]`),
      /background-color: var\(--row-pin-ground, var\(--theme-surface\)\);/,
    );
    const pinned = block(
      String.raw`\[data-row\]:has\(> \[data-row-pin\] \[data-slot="row-link"\]\):hover`,
    );
    assert.doesNotMatch(pinned, /translate/);
    assert.match(pinned, /outline: 2px solid var\(--area\);/);
    assert.match(pinned, /box-shadow: var\(--row-glow\);/);
    assert.doesNotMatch(pinned, /background/);
  });

  it("gives a row at the frame's edge the frame's corners, so the frame never cuts its outline", () => {
    // owner, 2026-12-24: "the border radii seems to be broken on the bottom".
    const last = String.raw`\[data-slot="table-frame"\]\s*> table:not\(:has\(> tfoot\)\)\s*> tbody:last-of-type\s*> \[data-row\]:last-child`;
    const bottom = block(
      String.raw`${last}\s*\[data-slot="row-link"\]::before,\s*${last}\s*\[data-slot="row-link"\]::after,\s*${last}:has\(> \[data-row-pin\]\)`,
    );
    assert.match(bottom, /border-end-start-radius: var\(--radius-lg\);/);
    assert.match(bottom, /border-end-end-radius: var\(--radius-lg\);/);
    // Stacked with no header row, the first row meets the frame's top.
    const first = String.raw`\[data-slot="table-frame"\]\[data-stacked\]\s*> table:not\(:has\(> thead th\[aria-sort\]\)\)\s*> tbody:first-of-type\s*> \[data-row\]:first-child`;
    const top = block(
      String.raw`${first}\s*\[data-slot="row-link"\]::before,\s*${first}\s*\[data-slot="row-link"\]::after`,
    );
    assert.match(top, /border-start-start-radius: var\(--radius-lg\);/);
    assert.match(top, /border-start-end-radius: var\(--radius-lg\);/);
    // Where corners are squircles, the frame's squircle radius and shape on those corners only.
    const squircle = css.slice(
      css.indexOf(
        "@supports (corner-shape: squircle)",
        css.indexOf('[data-slot="table-frame"]'),
      ),
    );
    assert.match(
      squircle,
      /corner-end-start-shape: squircle;\s*corner-end-end-shape: squircle;\s*border-end-start-radius: var\(--radius-squircle-lg\);/,
    );
    assert.match(
      squircle,
      /corner-start-start-shape: squircle;\s*corner-start-end-shape: squircle;\s*border-start-start-radius: var\(--radius-squircle-lg\);/,
    );
  });

  it("has only the inward glow, no edge strip or pulse, and grows only the row's icon, never the row", () => {
    const rows = css.slice(
      css.indexOf('[data-row]:has([data-slot="row-link"])'),
    );
    assert.doesNotMatch(rows.slice(0, 9000), /border-inline-start|animation:/);
    // The shadows are the inward glow and the raised one, under the card.
    for (const [, shadow] of rows
      .slice(0, 9000)
      .matchAll(/box-shadow: ([^;]+);/g)) {
      assert.match(
        shadow,
        /^(var\(--row-glow\)(, var\(--theme-shadow-raised\))?( !important)?)$/,
      );
    }
    for (const [, selector] of rows
      .slice(0, 9000)
      .matchAll(/([^{}]+)\{[^}]*scale: 1\.[0-9]/g)) {
      assert.match(selector, /\[data-slot="row-icon"\] > \*\s*$/);
    }
  });
});
