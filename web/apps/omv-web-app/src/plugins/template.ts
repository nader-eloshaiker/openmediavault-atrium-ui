// SPDX-License-Identifier: GPL-3.0-or-later
// The plugin index's templates, walked as data (plugin contracts, section 3, "Templates"). The tool
// compiled each Nunjucks template of a plugin's YAML into a small tree: text, a value of the row or
// the route, a few operators and a fixed set of filters. This walks that tree and gives plain text,
// never markup, and never an address to follow (UI-2, UI-3): the result is drawn as text or sent as a
// parameter that the transport checks. Nothing here parses a template or evaluates code. Pure.
import type {
  PluginIndexExpr,
  PluginIndexNode,
  PluginIndexText,
  PluginIndexValue,
} from "@atrium-ui/react-api-omv/generated";

/** What a template may read: the row's or form's fields, `_selected`, `_routeParams`, `_routeConfig`. */
export type TemplateScope = Readonly<Record<string, unknown>>;

/** The interface's words for the filters that print one. */
export interface TemplateWords {
  /** `notavailable`: a value that is not there. */
  notAvailable: string;
}

const DEFAULT_WORDS: TemplateWords = { notAvailable: "n/a" };

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

/** One step into a value: an own field of an object, or an item of a list. Nothing inherited. */
function step(value: unknown, key: string | number): unknown {
  if (Array.isArray(value)) {
    const i = typeof key === "number" ? key : Number(key);
    return Number.isInteger(i) && i >= 0 && i < value.length
      ? value[i]
      : undefined;
  }
  if (typeof value === "string" && typeof key === "number") {
    return value[key];
  }
  if (isObject(value)) {
    const k = String(key);
    return Object.hasOwn(value, k) ? value[k] : undefined;
  }
  return undefined;
}

/** A value read along a dotted path ("a.b.0"), as the classic interface's `get` filter does. */
export function readPath(value: unknown, path: string): unknown {
  return path
    .split(".")
    .filter((part) => part !== "")
    .reduce<unknown>(
      (v, part) => step(v, /^\d+$/.test(part) ? Number(part) : part),
      value,
    );
}

/** Truthiness as the templates use it. */
export const truthy = (v: unknown): boolean => Boolean(v);

/** The text a value prints as: nothing for null and undefined, never an object's inner form. */
export function textOfValue(v: unknown): string {
  if (v === null || v === undefined) {
    return "";
  }
  if (typeof v === "string") {
    return v;
  }
  if (
    typeof v === "number" ||
    typeof v === "boolean" ||
    typeof v === "bigint"
  ) {
    return String(v);
  }
  if (Array.isArray(v)) {
    return v.map(textOfValue).join(",");
  }
  return "";
}

const toNumber = (v: unknown): number => {
  if (typeof v === "number") {
    return v;
  }
  if (typeof v === "boolean") {
    return v ? 1 : 0;
  }
  if (typeof v === "string" && v.trim() !== "") {
    return Number(v);
  }
  return Number.NaN;
};

/** `==` of the templates: the same value, or a number and the text that spells it. */
export function looseEqual(a: unknown, b: unknown): boolean {
  if (a === b) {
    return true;
  }
  if ((a === null || a === undefined) && (b === null || b === undefined)) {
    return true;
  }
  if (
    typeof a !== typeof b &&
    a !== null &&
    b !== null &&
    a !== undefined &&
    b !== undefined
  ) {
    if (typeof a === "object" || typeof b === "object") {
      return false;
    }
    return toNumber(a) === toNumber(b);
  }
  return false;
}

const UNITS = ["B", "KiB", "MiB", "GiB", "TiB", "PiB", "EiB"] as const;

/** A number of bytes as "1.50 GiB", with the given decimals. */
export function binaryUnit(bytes: unknown, digits = 2): string {
  const n = toNumber(bytes);
  if (!Number.isFinite(n)) {
    return textOfValue(bytes);
  }
  let value = n;
  let unit = 0;
  while (Math.abs(value) >= 1024 && unit < UNITS.length - 1) {
    value /= 1024;
    unit++;
  }
  return `${unit === 0 ? String(value) : value.toFixed(digits)} ${UNITS[unit] ?? "B"}`;
}

/** "1.5 GiB" or "512K" as a number of bytes; the value itself when it is not one. */
export function toBytes(v: unknown): unknown {
  if (typeof v === "number") {
    return v;
  }
  const match = /^\s*([0-9]+(?:\.[0-9]+)?)\s*([KMGTPE]?)(?:i?B)?\s*$/i.exec(
    textOfValue(v),
  );
  if (!match) {
    return v;
  }
  const power = "BKMGTPE".indexOf((match[2] || "B").toUpperCase());
  return Math.round(Number(match[1]) * 1024 ** Math.max(0, power));
}

const capitalise = (s: string) =>
  s === "" ? s : s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();

const pad = (n: number, width: number) => String(n).padStart(width, "0");

/**
 * OMV's `duration(seconds, format)`: the formats the tool lets through. "mmm[m]ss[s]" is minutes
 * then seconds (`12m05s`); the others are hours, minutes and seconds with colons. Nothing for a
 * value that is not a number, as OMV gives.
 */
export function durationText(value: unknown, format: string): string {
  if (value === undefined || value === null || value === "") {
    return "";
  }
  const n = Number(value);
  if (!Number.isFinite(n)) {
    return "";
  }
  const total = Math.max(0, Math.floor(n));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const sec = total % 60;
  switch (format) {
    case "mmm[m]ss[s]":
      return `${Math.floor(total / 60)}m${pad(sec, 2)}s`;
    case "mmm[m] ss[s]":
      return `${Math.floor(total / 60)}m ${pad(sec, 2)}s`;
    case "mm:ss":
      return `${pad(Math.floor(total / 60), 2)}:${pad(sec, 2)}`;
    case "H:mm:ss":
      return `${h}:${pad(m, 2)}:${pad(sec, 2)}`;
    default:
      return `${pad(h, 2)}:${pad(m, 2)}:${pad(sec, 2)}`;
  }
}

function applyFilter(
  name: string,
  value: unknown,
  args: readonly unknown[],
  words: TemplateWords,
): unknown {
  const [a, b] = args;
  switch (name) {
    case "default":
      return b === true
        ? truthy(value)
          ? value
          : a
        : value === undefined || value === null
          ? a
          : value;
    case "encodeuricomponent":
      return encodeURIComponent(textOfValue(value));
    case "decodeuricomponent":
      try {
        return decodeURIComponent(textOfValue(value));
      } catch {
        return textOfValue(value);
      }
    case "join": {
      const list = Array.isArray(value) ? value : [];
      const items = typeof b === "string" ? list.map((x) => step(x, b)) : list;
      return items.map(textOfValue).join(a === undefined ? "" : textOfValue(a));
    }
    case "substr": {
      const s = textOfValue(value);
      const n = toNumber(a);
      const start = n < 0 ? Math.max(0, s.length + n) : n;
      return b === undefined
        ? s.slice(start)
        : s.slice(start, start + toNumber(b));
    }
    case "slice":
      // OMV's `slice(start, end)`: JavaScript's own, on a list or on text.
      return Array.isArray(value)
        ? value.slice(
            a === undefined ? undefined : toNumber(a),
            b === undefined ? undefined : toNumber(b),
          )
        : textOfValue(value).slice(
            a === undefined ? undefined : toNumber(a),
            b === undefined ? undefined : toNumber(b),
          );
    case "duration":
      return durationText(value, a === undefined ? "HH:mm:ss" : textOfValue(a));
    case "replace":
      return textOfValue(value).split(textOfValue(a)).join(textOfValue(b));
    case "title":
      return textOfValue(value).replace(/\S+/g, capitalise);
    case "capitalize":
      return capitalise(textOfValue(value));
    case "lower":
      return textOfValue(value).toLowerCase();
    case "upper":
      return textOfValue(value).toUpperCase();
    case "trim":
      return textOfValue(value).trim();
    case "length":
      return Array.isArray(value) || typeof value === "string"
        ? value.length
        : isObject(value)
          ? Object.keys(value).length
          : 0;
    case "translate":
    case "safe":
    case "cron2human":
      // English only for now; markup is never read (UI-2); a schedule prints as written.
      return value;
    case "notavailable":
      return value === undefined || value === null || value === ""
        ? words.notAvailable
        : value;
    case "get":
      return readPath(value, textOfValue(a)) ?? b;
    case "round": {
      const n = toNumber(value);
      const digits = a === undefined ? 0 : toNumber(a);
      const f = 10 ** digits;
      const method = textOfValue(b);
      const r =
        method === "floor"
          ? Math.floor
          : method === "ceil"
            ? Math.ceil
            : Math.round;
      return r(n * f) / f;
    }
    case "tobytes":
      return toBytes(value);
    case "binaryunit":
      return binaryUnit(value, a === undefined ? 2 : toNumber(a));
    case "map": {
      // OMV's `map` applies the filter its first argument names to each item, with the rest of
      // the arguments: `map("join", ":")`. The tool lets only a known filter through.
      const filter = textOfValue(a);
      return Array.isArray(value) && filter !== "map"
        ? value.map((x) => applyFilter(filter, x, args.slice(1), words))
        : [];
    }
    case "first":
      return Array.isArray(value) ? value[0] : textOfValue(value).charAt(0);
    case "last":
      return Array.isArray(value) ? value.at(-1) : textOfValue(value).slice(-1);
    case "string":
      return textOfValue(value);
    case "int": {
      const n = Number.parseInt(textOfValue(value), 10);
      return Number.isNaN(n) ? 0 : n;
    }
    case "split": {
      const s = textOfValue(value);
      return a === undefined
        ? [...s]
        : s.split(textOfValue(a), b === undefined ? undefined : toNumber(b));
    }
    case "toboolean":
      return ["true", "1", "yes", "y", "on"].includes(
        textOfValue(value).toLowerCase(),
      );
    case "tofixed":
      return toNumber(value).toFixed(a === undefined ? 0 : toNumber(a));
    case "keys":
      return isObject(value) ? Object.keys(value) : [];
    case "values":
      return isObject(value) ? Object.values(value) : [];
    case "entries":
      return isObject(value) ? Object.entries(value) : [];
    default:
      return undefined;
  }
}

/**
 * The time now as OMV's `moment(format)` writes it, for a starting value: YYYY, MM or M, DD or D, HH
 * or H, mm or m, ss or s, and the separators the index allows. `at` is for the tests.
 */
export function nowText(format: string, at: Date = new Date()): string {
  const parts: Record<string, string> = {
    YYYY: String(at.getFullYear()),
    MM: pad(at.getMonth() + 1, 2),
    M: String(at.getMonth() + 1),
    DD: pad(at.getDate(), 2),
    D: String(at.getDate()),
    HH: pad(at.getHours(), 2),
    H: String(at.getHours()),
    mm: pad(at.getMinutes(), 2),
    m: String(at.getMinutes()),
    ss: pad(at.getSeconds(), 2),
    s: String(at.getSeconds()),
  };
  return format.replace(
    /YYYY|MM?|DD?|HH?|mm?|ss?/g,
    (token) => parts[token] ?? token,
  );
}

/** One expression's value. Unknown parts give undefined, never an error. */
export function evaluate(
  expr: PluginIndexExpr,
  scope: TemplateScope,
  words: TemplateWords = DEFAULT_WORDS,
): unknown {
  if ("lit" in expr) {
    return expr.lit;
  }
  if ("now" in expr) {
    return nowText(expr.now);
  }
  if ("path" in expr) {
    const [first, ...rest] = expr.path;
    let v: unknown = first === undefined ? undefined : step(scope, first);
    for (const key of rest) {
      v = step(v, key);
    }
    return v;
  }
  if ("list" in expr) {
    return expr.list.map((e) => evaluate(e, scope, words));
  }
  if ("filter" in expr) {
    return applyFilter(
      expr.filter,
      evaluate(expr.value, scope, words),
      expr.args.map((e) => evaluate(e, scope, words)),
      words,
    );
  }
  const a = () => evaluate(expr.a, scope, words);
  const b = () =>
    expr.b === undefined ? undefined : evaluate(expr.b, scope, words);
  switch (expr.op) {
    case "or": {
      const x = a();
      return truthy(x) ? x : b();
    }
    case "and": {
      const x = a();
      return truthy(x) ? b() : x;
    }
    case "not":
      return !truthy(a());
    case "neg":
      return -toNumber(a());
    case "==":
      return looseEqual(a(), b());
    case "!=":
      return !looseEqual(a(), b());
    case "<":
      return toNumber(a()) < toNumber(b());
    case ">":
      return toNumber(a()) > toNumber(b());
    case "<=":
      return toNumber(a()) <= toNumber(b());
    case ">=":
      return toNumber(a()) >= toNumber(b());
    case "in": {
      const x = a();
      const y = b();
      if (Array.isArray(y)) {
        return y.some((item) => looseEqual(item, x));
      }
      if (typeof y === "string") {
        return y.includes(textOfValue(x));
      }
      return isObject(y) ? Object.hasOwn(y, textOfValue(x)) : false;
    }
    case "+": {
      const x = a();
      const y = b();
      return typeof x === "string" || typeof y === "string"
        ? textOfValue(x) + textOfValue(y)
        : toNumber(x) + toNumber(y);
    }
    case "-":
      return toNumber(a()) - toNumber(b());
    case "*":
      return toNumber(a()) * toNumber(b());
    case "/":
      return toNumber(a()) / toNumber(b());
    case "%":
      return toNumber(a()) % toNumber(b());
    case "ifelse":
      return truthy(
        expr.c === undefined ? undefined : evaluate(expr.c, scope, words),
      )
        ? a()
        : b();
  }
}

/** The most items a template's loop walks: a row's list is short; a longer one is cut here. */
export const LOOP_LIMIT = 500;

/**
 * Walk the nodes into text. `{% set %}` names are seen by the nodes after them. A loop walks a
 * list only, in its own copy of the scope for each item, so nothing set inside leaks out.
 */
function renderNodes(
  nodes: readonly PluginIndexNode[],
  scope: Record<string, unknown>,
  words: TemplateWords,
): string {
  let out = "";
  for (const node of nodes) {
    if ("text" in node) {
      out += node.text;
    } else if ("out" in node) {
      out += textOfValue(evaluate(node.out, scope, words));
    } else if ("set" in node) {
      scope[node.set] =
        node.value !== undefined
          ? evaluate(node.value, scope, words)
          : renderNodes(node.nodes ?? [], scope, words);
    } else if ("if" in node) {
      const branch = node.if.find(([cond]) =>
        truthy(evaluate(cond as PluginIndexExpr, scope, words)),
      );
      out += renderNodes(
        branch ? (branch[1] as readonly PluginIndexNode[]) : node.else,
        scope,
        words,
      );
    } else if ("for" in node) {
      const list = evaluate(node.in, scope, words);
      const items = Array.isArray(list) ? list.slice(0, LOOP_LIMIT) : [];
      items.forEach((item: unknown, i) => {
        out += renderNodes(
          node.nodes,
          {
            ...scope,
            [node.for]: item,
            loop: {
              index: i + 1,
              index0: i,
              first: i === 0,
              last: i === items.length - 1,
              length: items.length,
            },
          },
          words,
        );
      });
    }
  }
  return out;
}

/** A template's text, in its own copy of the scope so a `set` never leaks out. */
export function renderTemplate(
  nodes: readonly PluginIndexNode[],
  scope: TemplateScope,
  words: TemplateWords = DEFAULT_WORDS,
): string {
  return renderNodes(nodes, { ...scope }, words);
}

/** A text of the index: plain as it is, or a template filled in. Always plain text. */
export function textOf(
  text: PluginIndexText | undefined | null,
  scope: TemplateScope = {},
  words: TemplateWords = DEFAULT_WORDS,
): string {
  if (text === undefined || text === null) {
    return "";
  }
  return typeof text === "string"
    ? text
    : renderTemplate(text.template, scope, words);
}

/**
 * A value of the index (a parameter, a starting value): data as it is, a map as an object, and a
 * template filled in. A template that is one value and nothing else (`{{ uuid }}`) gives that value
 * as it is, so a parameter keeps its type; any other template gives text.
 */
export function valueOf(
  value: PluginIndexValue | undefined,
  scope: TemplateScope = {},
  words: TemplateWords = DEFAULT_WORDS,
): unknown {
  if (value === undefined) {
    return undefined;
  }
  if (value === null || typeof value !== "object") {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((v: PluginIndexValue) => valueOf(v, scope, words));
  }
  if ("template" in value) {
    const nodes = value.template;
    const only = nodes.length === 1 ? nodes[0] : undefined;
    if (only !== undefined && "out" in only) {
      return evaluate(only.out, scope, words);
    }
    return renderTemplate(nodes, scope, words);
  }
  if ("data" in value) {
    return Object.fromEntries(
      Object.entries(value.data).map(([k, v]) => [k, valueOf(v, scope, words)]),
    );
  }
  return undefined;
}

/** Every parameter of a request or a read, filled in for this scope. */
export function paramsOf(
  params: Readonly<Record<string, PluginIndexValue>> | undefined,
  scope: TemplateScope,
  words: TemplateWords = DEFAULT_WORDS,
): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(params ?? {}).map(([k, v]) => [k, valueOf(v, scope, words)]),
  );
}
