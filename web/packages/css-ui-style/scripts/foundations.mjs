// SPDX-License-Identifier: GPL-3.0-or-later
// Writes generated/foundations.json: everything this stylesheet configures, read from the CSS itself,
// for the Foundations pages of the component library's Storybook. `--check` writes nothing and exits
// 1 when the committed file is out of date; `pnpm test` runs it, so a token, a utility or a class
// added without regenerating fails the battery.
//
// What it lists, from index.css, generated/tokens.css and src/*.css, in source order:
//   tokens     every custom property in an `@theme` block (`@theme inline` included), with the
//              Tailwind classes it makes, the variables it reads and the values the density blocks
//              give it. A `--text-*--line-height` style sub-property goes on its step.
//   resets     the namespaces an `@theme` block empties (`--animate-*: initial`).
//   variables  every other custom property the stylesheet declares (the `--theme-*` roles, the
//              density and spacing values, the squircle radii, an area's `--area`), with each place it
//              is declared and what reads it.
//   utilities  every `@utility`, with its declarations.
//   variants   every `@custom-variant`.
//   keyframes  every `@keyframes`.
//   sets       per file, the hooks its rules select on: classes, `data-slot` and `data-part` values,
//              the other attributes, view-transition names; and its keyframes, utilities, tokens.
//
// The classes listed with a token are literal, so a Tailwind build that scans this file generates
// them (react-ui-components/.storybook/preview.css). Tailwind emits a theme variable only where a
// class uses it, which is why the pages cannot paint a token by its variable alone.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const PKG = path.resolve(here, "..");
const TARGET = path.join(PKG, "generated/foundations.json");

/** The files, as the pages name them: the tokens first, so a role is listed where it is declared. */
export function stylesheetFiles() {
  const src = readdirSync(path.join(PKG, "src"))
    .filter((f) => f.endsWith(".css"))
    .sort()
    .map((f) => `src/${f}`);
  return ["generated/tokens.css", "index.css", ...src];
}

// ─── A small CSS reader: comments out, then nested blocks and declarations ─────────────────────

/** Nodes of a stylesheet: `{ type: "rule", prelude, children }` and `{ type: "decl", name, value }`. */
export function parse(css) {
  const text = css.replace(/\/\*[\s\S]*?\*\//g, "");
  let i = 0;
  function block() {
    const nodes = [];
    let buffer = "";
    let quote = "";
    let parens = 0;
    while (i < text.length) {
      const ch = text[i];
      i += 1;
      if (quote) {
        buffer += ch;
        if (ch === "\\") {
          buffer += text[i] ?? "";
          i += 1;
        } else if (ch === quote) {
          quote = "";
        }
        continue;
      }
      if (ch === '"' || ch === "'") {
        quote = ch;
        buffer += ch;
      } else if (ch === "(") {
        parens += 1;
        buffer += ch;
      } else if (ch === ")") {
        parens -= 1;
        buffer += ch;
      } else if (ch === ";" && parens === 0) {
        pushDecl(nodes, buffer);
        buffer = "";
      } else if (ch === "{" && parens === 0) {
        const prelude = buffer.replace(/\s+/g, " ").trim();
        buffer = "";
        nodes.push({ type: "rule", prelude, children: block() });
      } else if (ch === "}" && parens === 0) {
        pushDecl(nodes, buffer);
        return nodes;
      } else {
        buffer += ch;
      }
    }
    pushDecl(nodes, buffer);
    return nodes;
  }
  return block();
}

function pushDecl(nodes, raw) {
  const text = raw.trim();
  if (!text) {
    return;
  }
  const colon = text.indexOf(":");
  if (colon < 0) {
    // A statement such as `@import "…"` or `@slot`.
    nodes.push({ type: "statement", text: text.replace(/\s+/g, " ") });
    return;
  }
  nodes.push({
    type: "decl",
    name: text.slice(0, colon).trim(),
    value: text
      .slice(colon + 1)
      .replace(/\s+/g, " ")
      .replace(/\( /g, "(")
      .replace(/ \)/g, ")")
      .trim(),
  });
}

/** Every rule with the preludes above it, depth first. */
function* walk(nodes, chain = []) {
  for (const node of nodes) {
    if (node.type === "rule") {
      yield { node, chain };
      yield* walk(node.children, [...chain, node.prelude]);
    }
  }
}

const varsIn = (value) => [
  ...new Set([...value.matchAll(/var\((--[\w-]+)/g)].map((m) => m[1])),
];

/** A rule's body as text, one declaration a line, nested rules indented: what a utility does. */
function serialise(nodes, indent = "") {
  return nodes
    .map((node) => {
      if (node.type === "decl") {
        return `${indent}${node.name}: ${node.value};`;
      }
      if (node.type === "statement") {
        return `${indent}${node.text};`;
      }
      return `${indent}${node.prelude} {\n${serialise(node.children, `${indent}  `)}\n${indent}}`;
    })
    .join("\n");
}

// ─── Tokens: Tailwind's namespaces and the classes each makes ──────────────────────────────────

/** Longest first, so `--font-weight-*` is not read as a `--font-*`. */
const NAMESPACES = [
  "default-transition-timing-function",
  "default-transition-duration",
  "transition-duration",
  "font-weight",
  "duration",
  "leading",
  "animate",
  "spacing",
  "radius",
  "shadow",
  "color",
  "text",
  "font",
  "ease",
];

export function namespaceOf(name) {
  const bare = name.slice(2);
  for (const ns of NAMESPACES) {
    if (bare === ns) {
      return { namespace: ns, key: "" };
    }
    if (bare.startsWith(`${ns}-`)) {
      return { namespace: ns, key: bare.slice(ns.length + 1) };
    }
  }
  return { namespace: "other", key: bare };
}

/** The classes a token makes. Empty where Tailwind has no utility for the namespace. */
export function classesFor(namespace, key) {
  switch (namespace) {
    case "color":
      return ["bg", "text", "border", "fill", "stroke"].map(
        (p) => `${p}-${key}`,
      );
    case "spacing":
      return key ? ["p", "gap", "w", "h"].map((p) => `${p}-${key}`) : [];
    case "font-weight":
    case "font":
      return [`font-${key}`];
    case "text":
      return [`text-${key}`];
    case "leading":
      return [`leading-${key}`];
    case "radius":
      return [`rounded-${key}`];
    case "shadow":
      return [`shadow-${key}`];
    case "ease":
      return [`ease-${key}`];
    case "animate":
      return [`animate-${key}`];
    case "transition-duration":
      return [`duration-${key}`];
    case "default-transition-duration":
    case "default-transition-timing-function":
      return ["transition"];
    default:
      return [];
  }
}

// ─── Hooks: what a rule selects on ─────────────────────────────────────────────────────────────

function hooksOf(selector, into) {
  for (const m of selector.matchAll(
    /\[([\w-]+)(?:\s*([~^$*|]?=)\s*(?:"([^"]*)"|'([^']*)'|([^\]\s]+)))?(?:\s+[is])?\]/g,
  )) {
    const [, name, op, d, s, bare] = m;
    const value = d ?? s ?? bare;
    const shown =
      value === undefined
        ? undefined
        : op === "^="
          ? `${value}…`
          : op === "~="
            ? `${value} (one of)`
            : value;
    if (name === "data-slot" && shown) {
      into.slots.add(shown);
    } else if (name === "data-part" && shown) {
      into.parts.add(shown);
    } else {
      const values = into.attributes.get(name) ?? new Set();
      if (shown) {
        values.add(shown);
      }
      into.attributes.set(name, values);
    }
  }
  const outside = selector
    .replace(/\[[^\]]*\]/g, "")
    .replace(/\([^)]*\)/g, (p) =>
      // Keep a class inside :is() and :not(), drop a view-transition name.
      /^\(\s*[\w-]+\s*\)$/.test(p) ? "" : p,
    );
  for (const m of outside.matchAll(/(?<!\d)\.(-?[A-Za-z_][\w-]*)/g)) {
    into.classes.add(m[1]);
  }
  for (const m of selector.matchAll(/::view-transition-[\w-]+\(([\w-]+)\)/g)) {
    into.viewTransitions.add(m[1]);
  }
}

// ─── The manifest ──────────────────────────────────────────────────────────────────────────────

/** The blocks of design/tokens.css that are its own, not the generator's derived copies. */
const TOKEN_SOURCE = new Set([
  ":root",
  ".dark",
  '[data-density="compact"]',
  "@media (prefers-reduced-motion: reduce) > :root",
]);

export function build(
  read = (file) => readFileSync(path.join(PKG, file), "utf8"),
) {
  const files = stylesheetFiles();
  const tokens = new Map();
  const resets = [];
  const variables = new Map();
  const utilities = [];
  const variants = [];
  const keyframes = [];
  const sets = [];
  /** Every declaration that reads a variable, to say what reads each one. */
  const readers = [];

  for (const file of files) {
    const nodes = parse(read(file));
    const set = {
      file,
      classes: new Set(),
      slots: new Set(),
      parts: new Set(),
      attributes: new Map(),
      viewTransitions: new Set(),
      keyframes: [],
      utilities: [],
      tokens: [],
      variables: new Set(),
    };
    for (const { node, chain } of walk(nodes)) {
      const { prelude } = node;
      const decls = node.children.filter((c) => c.type === "decl");
      if (chain.some((c) => c.startsWith("@keyframes"))) {
        continue;
      }
      if (/^@theme\b/.test(prelude)) {
        const inline = /\binline\b/.test(prelude);
        for (const { name, value } of decls) {
          if (name.endsWith("-*")) {
            resets.push({ name, file });
            continue;
          }
          const sub = /^(--[\w-]+?)--([\w-]+)$/.exec(name);
          if (sub && tokens.has(sub[1])) {
            tokens.get(sub[1]).parts[sub[2]] = value;
            continue;
          }
          const existing = tokens.get(name);
          if (existing) {
            if (!existing.files.includes(file)) {
              existing.files.push(file);
            }
            continue;
          }
          const { namespace, key } = namespaceOf(name);
          tokens.set(name, {
            name,
            namespace,
            key,
            files: [file],
            inline,
            value,
            reads: varsIn(value),
            parts: {},
            classes: classesFor(namespace, key),
            overrides: [],
          });
          set.tokens.push(name);
          readers.push({ by: name, value, file });
        }
        continue;
      }
      if (prelude.startsWith("@utility")) {
        const name = prelude.slice("@utility".length).trim();
        const body = serialise(node.children);
        utilities.push({ name, file, body });
        set.utilities.push(name);
        readers.push({ by: name, value: body, file });
        continue;
      }
      if (prelude.startsWith("@custom-variant")) {
        variants.push({
          name: prelude.slice("@custom-variant".length).trim(),
          file,
        });
        continue;
      }
      if (prelude.startsWith("@keyframes")) {
        const name = prelude.slice("@keyframes".length).trim();
        keyframes.push({ name, file });
        set.keyframes.push(name);
        const body = serialise(node.children);
        readers.push({ by: `@keyframes ${name}`, value: body, file });
        continue;
      }
      if (chain.some((c) => /^@(utility|custom-variant|theme)\b/.test(c))) {
        continue;
      }
      if (!prelude.startsWith("@")) {
        hooksOf(prelude, set);
      }
      const where = [
        ...chain.filter((c) => !c.startsWith("@layer")),
        prelude,
      ].join(" > ");
      for (const { name, value } of decls) {
        if (name.startsWith("--")) {
          if (file === "generated/tokens.css" && !TOKEN_SOURCE.has(where)) {
            continue;
          }
          const token = tokens.get(name);
          if (token) {
            token.overrides.push({ where, value });
            continue;
          }
          const entry = variables.get(name) ?? {
            name,
            file,
            declared: [],
            readBy: [],
          };
          entry.declared.push({ where, value });
          variables.set(name, entry);
          set.variables.add(name);
        }
        readers.push({ by: file, value, file });
      }
    }
    sets.push(set);
  }

  // Tokens declared before a later @theme block reads them are fine; overrides declared in
  // tokens.css before the token's own @theme entry in a later file are moved over here.
  for (const [name, entry] of variables) {
    const token = tokens.get(name);
    if (token) {
      token.overrides.push(...entry.declared);
      variables.delete(name);
    }
  }

  for (const variable of variables.values()) {
    const by = new Set();
    for (const reader of readers) {
      if (varsIn(reader.value).includes(variable.name)) {
        by.add(reader.by);
      }
    }
    variable.readBy = [...by];
  }

  return {
    $comment:
      "GENERATED by web/packages/css-ui-style/scripts/foundations.mjs from the stylesheet. Do not edit: run `pnpm --filter @atrium-ui/css-ui-style foundations`.",
    files,
    tokens: [...tokens.values()],
    resets,
    variables: [...variables.values()],
    utilities,
    variants,
    keyframes,
    sets: sets.map((s) => ({
      file: s.file,
      classes: [...s.classes],
      slots: [...s.slots],
      parts: [...s.parts],
      attributes: [...s.attributes].map(([name, values]) => ({
        name,
        values: [...values],
      })),
      viewTransitions: [...s.viewTransitions],
      keyframes: s.keyframes,
      utilities: s.utilities,
      tokens: s.tokens,
      variables: [...s.variables],
    })),
  };
}

export function render(manifest) {
  return `${JSON.stringify(manifest, null, 2)}\n`;
}

function main() {
  const output = render(build());
  if (process.argv.includes("--check")) {
    let current = "";
    try {
      current = readFileSync(TARGET, "utf8");
    } catch {
      // A missing file is drift like any other.
    }
    if (current !== output) {
      console.error(
        "css-ui-style: generated/foundations.json is out of date with the stylesheet.\n" +
          "Run `pnpm --filter @atrium-ui/css-ui-style foundations` and commit the result.",
      );
      process.exit(1);
    }
    return;
  }
  writeFileSync(TARGET, output);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main();
}
