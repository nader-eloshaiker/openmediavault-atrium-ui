// SPDX-License-Identifier: GPL-3.0-or-later
// The manifest the Foundations pages are drawn from (scripts/foundations.mjs). That the committed
// generated/foundations.json is current is `foundations.mjs --check`, which `pnpm test` runs first.
// Here: the reader finds what the stylesheet declares, and every class the manifest names is one
// Tailwind really generates, so no page shows a class that does nothing.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import { before, describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { build, namespaceOf, parse } from "../scripts/foundations.mjs";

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

let compiler;
before(async () => {
  const tailwind = await import(require.resolve("tailwindcss"));
  const compile = tailwind.compile ?? tailwind.default.compile;
  const entry = path.join(PKG, "index.css");
  compiler = await compile(await readFile(entry, "utf8"), {
    base: PKG,
    from: entry,
    loadStylesheet,
  });
});

const manifest = build();

/** Whether a class has a rule of its own in the output. */
function generates(css, name) {
  const escaped = name.replace(/[/:.]/g, "\\\\$&");
  return new RegExp(`\\.${escaped}\\s*\\{`).test(css);
}

describe("the reader", () => {
  it("reads nested blocks, declarations with parentheses and strings", () => {
    const nodes = parse(`
      /* a comment { with a brace } */
      @theme { --ease-x: linear(0, 0.5; 1); --a: "x;y"; }
      @layer components { [data-slot="a"] { & [data-part="b"] { color: red; } } }
    `);
    assert.equal(nodes.length, 2);
    assert.deepEqual(nodes[0].children, [
      { type: "decl", name: "--ease-x", value: "linear(0, 0.5; 1)" },
      { type: "decl", name: "--a", value: '"x;y"' },
    ]);
    assert.equal(nodes[1].children[0].children[0].prelude, '& [data-part="b"]');
  });

  it("names the namespace of a token, longest first", () => {
    assert.deepEqual(namespaceOf("--font-weight-medium"), {
      namespace: "font-weight",
      key: "medium",
    });
    assert.deepEqual(namespaceOf("--font-mono"), {
      namespace: "font",
      key: "mono",
    });
    assert.deepEqual(namespaceOf("--spacing"), {
      namespace: "spacing",
      key: "",
    });
  });
});

describe("the manifest", () => {
  it("finds the tokens, utilities, variants and files the stylesheet declares", () => {
    const names = manifest.tokens.map((t) => t.name);
    for (const name of [
      "--color-brand-600",
      "--color-ok-wash",
      "--color-primary",
      "--color-area",
      "--text-hero",
      "--spacing-card",
      "--shadow-raised",
      "--animate-arrive",
      "--ease-settle",
    ]) {
      assert.ok(names.includes(name), name);
    }
    assert.equal(new Set(names).size, names.length, "each token once");
    assert.deepEqual(
      manifest.variants.map((v) => v.name),
      ["dark", "compact", "stacked", "unstacked"],
    );
    assert.ok(manifest.utilities.some((u) => u.name === "surface-popover"));
    assert.ok(manifest.files.includes("src/rows.css"));
  });

  it("gives a text step its line height, tracking and weight, and its compact size", () => {
    const hero = manifest.tokens.find((t) => t.name === "--text-hero");
    assert.deepEqual(Object.keys(hero.parts).sort(), [
      "font-weight",
      "letter-spacing",
      "line-height",
    ]);
    assert.ok(
      hero.overrides.some((o) => o.where === '[data-density="compact"]'),
    );
  });

  it("keeps each --theme-* role's light and dark values, never the derived copies", () => {
    const page = manifest.variables.find((v) => v.name === "--theme-page");
    assert.deepEqual(
      page.declared.map((d) => d.where),
      [":root", ".dark"],
    );
    assert.ok(page.readBy.includes("--color-page"));
  });

  it("lists only classes Tailwind generates", () => {
    const classes = [
      ...new Set(manifest.tokens.flatMap((t) => t.classes)),
      ...manifest.utilities.map((u) => u.name),
    ];
    const css = compiler.build(classes);
    const missing = classes.filter((c) => !generates(css, c));
    assert.deepEqual(missing, []);
  });
});
