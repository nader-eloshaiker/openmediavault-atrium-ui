// SPDX-License-Identifier: GPL-3.0-or-later
// A plugin's Page setup (plugin contracts, section 8.1): the page setup document a correction, an
// import or an export is, built from what the tool answered. Users see "page setup", never
// "contract" or "fragment". The document is changed here and sent whole; the tool keeps only what
// differs from the plugin's own reading and its packaged page setup. Pure.
import { AtriumUiSetPageSetupCorrectionsRequestSchema } from "@atrium-ui/react-api-omv/forms";
import type {
  PageSetup,
  PageSetupCall,
  PageSetupDocument,
  PageSetupDocumentPage,
  PageSetupKind,
  PageSetupPage,
} from "@atrium-ui/react-api-omv/generated";
import { contractRefuses } from "../forms/contractRefuses.ts";

/** How much a kind asks: a plain confirmation for access and service, a typed name for data. */
const KIND_RANK: Readonly<Record<PageSetupKind, number>> = {
  none: 0,
  access: 1,
  service: 1,
  data: 2,
};

export const KINDS: readonly PageSetupKind[] = [
  "none",
  "access",
  "service",
  "data",
];

/** Whether going from `from` to `to` makes the confirmation ask less. */
export const lowers = (from: PageSetupKind, to: PageSetupKind): boolean =>
  KIND_RANK[to] < KIND_RANK[from];

/** The limits of the page setup format (page-setup.schema.json). */
export const LIMITS = {
  title: 80,
  label: 80,
  hint: 600,
  emptyText: 200,
  lost: 300,
} as const;

/** The largest page setup file the page reads, as the tool's own limit. */
export const IMPORT_LIMIT_BYTES = 256 * 1024;

/** What can change on one call. */
export interface CallEdit {
  kind: PageSetupKind;
  /** What the confirmation says is lost; empty takes the kind's own sentence. */
  lost: string;
  /** For data, the row field the user types; null for the row's name. */
  typeField: string | null;
  readonly: boolean;
}

export const callEditOf = (row: PageSetupCall): CallEdit => ({
  kind: row.kind,
  lost: row.lost ?? "",
  typeField: row.typeField,
  readonly: row.readonly,
});

/** The words a kind's confirmation says when nothing more exact is given. */
export const defaultLostOf = (
  view: Pick<PageSetup, "defaultLost">,
  kind: PageSetupKind,
): string => (kind === "none" ? "" : view.defaultLost[kind]);

const clone = <T>(value: T): T => structuredClone(value);

/** The document with one call changed. */
export function withCall(
  doc: PageSetupDocument,
  key: string,
  edit: CallEdit,
  view: Pick<PageSetup, "defaultLost">,
): PageSetupDocument {
  const out = clone(doc);
  const lost = edit.lost.trim() || defaultLostOf(view, edit.kind);
  out.calls = {
    ...out.calls,
    [key]: {
      ...out.calls?.[key],
      destructive:
        edit.kind === "none"
          ? { kind: "none" }
          : {
              kind: edit.kind,
              lost,
              ...(edit.kind === "data" && edit.typeField !== null
                ? { typeField: edit.typeField }
                : {}),
            },
      readonly: edit.kind === "none" && edit.readonly,
    },
  };
  return out;
}

/** What can change on one page. */
export interface PageEdit {
  opensHere: boolean;
  title: string;
  emptyText: string;
  /** By field name. */
  fields: Record<string, { label: string; hint: string }>;
  /** By column field. */
  columns: Record<string, string>;
}

export const pageEditOf = (row: PageSetupPage): PageEdit => ({
  opensHere: row.opensHere,
  title: row.title,
  emptyText: row.emptyText ?? "",
  fields: Object.fromEntries(
    row.fields.map((f) => [
      f.name,
      { label: f.label ?? "", hint: f.hint ?? "" },
    ]),
  ),
  columns: Object.fromEntries(row.columns.map((c) => [c.prop, c.name])),
});

/**
 * The document with one page changed. Only the words that changed are written: a word changed to
 * empty goes back to the plugin's own, and a word left as it was stays as the document has it.
 */
export function withPage(
  doc: PageSetupDocument,
  component: string,
  edit: PageEdit,
  original: PageEdit,
): PageSetupDocument {
  const out = clone(doc);
  const page: PageSetupDocumentPage = {
    ...out.pages?.[component],
    opensHere: edit.opensHere,
  };
  const word = (
    now: string,
    was: string,
    set: (w: string | undefined) => void,
  ) => {
    if (now.trim() !== was.trim()) {
      set(now.trim() === "" ? undefined : now.trim());
    }
  };
  word(edit.title, original.title, (w) => {
    page.title = w;
  });
  word(edit.emptyText, original.emptyText, (w) => {
    page.emptyText = w;
  });
  for (const [name, w] of Object.entries(edit.fields)) {
    const was = original.fields[name] ?? { label: "", hint: "" };
    for (const k of ["label", "hint"] as const) {
      word(w[k], was[k], (v) => {
        page.fields = {
          ...page.fields,
          [name]: { ...page.fields?.[name], [k]: v },
        };
      });
    }
  }
  for (const [prop, name] of Object.entries(edit.columns)) {
    word(name, original.columns[prop] ?? "", (v) => {
      page.columns = { ...page.columns, [prop]: { name: v } };
    });
  }
  out.pages = { ...out.pages, [component]: page };
  // A word set to undefined is dropped from the JSON, and so from what is sent.
  return JSON.parse(JSON.stringify(out)) as PageSetupDocument;
}

/** The changed words over their limit, by where they are; empty when every word fits. */
export function tooLong(edit: PageEdit, original: PageEdit): string[] {
  const over: string[] = [];
  const check = (at: string, now: string, was: string, limit: number) => {
    if (now.trim() !== was.trim() && now.trim().length > limit) {
      over.push(at);
    }
  };
  check("title", edit.title, original.title, LIMITS.title);
  check("emptyText", edit.emptyText, original.emptyText, LIMITS.emptyText);
  for (const [name, w] of Object.entries(edit.fields)) {
    const was = original.fields[name] ?? { label: "", hint: "" };
    check(`fields.${name}.label`, w.label, was.label, LIMITS.label);
    check(`fields.${name}.hint`, w.hint, was.hint, LIMITS.hint);
  }
  for (const [prop, name] of Object.entries(edit.columns)) {
    check(`columns.${prop}`, name, original.columns[prop] ?? "", LIMITS.label);
  }
  return over;
}

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

/**
 * The document without empty objects: the backend reads `{}` as a list, which the page setup format
 * refuses, and an empty object says nothing anyway.
 */
export function withoutEmpty<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map(withoutEmpty) as T;
  }
  if (!isObject(value)) {
    return value;
  }
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value)) {
    const clean = withoutEmpty(v);
    if (isObject(clean) && Object.keys(clean).length === 0) {
      continue;
    }
    out[k] = clean;
  }
  return out as T;
}

/**
 * Whether the contract's request schema refuses a page setup as the corrections that would be sent
 * (AtriumUi.setPageSetupCorrections, docs/design/forms.md section 2): the page's rules come first,
 * this is the second layer, so a dialog never sends more than the service accepts.
 */
export const contractRefusesCorrections = (doc: PageSetupDocument): boolean =>
  contractRefuses(AtriumUiSetPageSetupCorrectionsRequestSchema, {
    package: doc.package,
    corrections: withoutEmpty(doc),
  }).size > 0;

/** The export's file name: `<package>.page-setup.json`. */
export const exportFileName = (pkg: string): string => `${pkg}.page-setup.json`;

/** The export's text: the full page setup in effect, as a plugin's owner can package it. */
export const exportText = (doc: PageSetupDocument): string =>
  `${JSON.stringify(withoutEmpty(doc), null, 2)}\n`;

/** Why a chosen file is not a page setup for this plugin, before anything is sent. */
export type ImportRefusal =
  | { kind: "tooLarge" }
  | { kind: "notJson" }
  | { kind: "notPageSetup" }
  | { kind: "otherPlugin"; package: string };

/** A chosen file's text, read as this plugin's page setup. The tool checks the rest. */
export function readImport(
  text: string,
  pkg: string,
): { doc: PageSetupDocument } | { refused: ImportRefusal } {
  if (new TextEncoder().encode(text).length > IMPORT_LIMIT_BYTES) {
    return { refused: { kind: "tooLarge" } };
  }
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return { refused: { kind: "notJson" } };
  }
  if (
    !isObject(value) ||
    value.format !== 1 ||
    typeof value.package !== "string"
  ) {
    return { refused: { kind: "notPageSetup" } };
  }
  if (value.package !== pkg) {
    return { refused: { kind: "otherPlugin", package: value.package } };
  }
  return { doc: withoutEmpty(value) as unknown as PageSetupDocument };
}

/** The calls a document would make ask less than now: each with its kind now and after. */
export function loweredBy(
  view: Pick<PageSetup, "calls">,
  doc: PageSetupDocument,
): { row: PageSetupCall; to: PageSetupKind }[] {
  const out: { row: PageSetupCall; to: PageSetupKind }[] = [];
  for (const row of view.calls) {
    const to = doc.calls?.[row.key]?.destructive?.kind;
    if (to !== undefined && lowers(row.kind, to)) {
      out.push({ row, to });
    }
  }
  return out;
}

/** The words of a method's name: `deleteModBanRule` -> ["delete", "mod", "ban", "rule"]. */
export function methodWords(key: string): string[] {
  const method = key.slice(key.indexOf(".") + 1);
  // An acronym (TLS, SMART) keeps its capitals; every other word is lower case.
  return (method.match(/[A-Z]?[a-z0-9]+|[A-Z]+(?![a-z])/g) ?? [method]).map(
    (w) => (w.length > 1 && w === w.toUpperCase() ? w : w.toLowerCase()),
  );
}

/** A call's name in words: `FTP.deleteShare` -> "Delete share". */
export function callTitle(key: string): string {
  const words = methodWords(key).join(" ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

const GERUND: Readonly<Record<string, string>> = {
  execute: "Running",
  run: "Running",
  set: "Saving",
  get: "Reading",
};

/**
 * The act a call does, for the sentence that says what lowering changes: "Deleting a share", or
 * "Deleting an entry of USB Backup" when the method's name says no object. English, as the plugin's
 * own words in the index are.
 */
export function doingOf(key: string, pageName: string): string {
  const [verb = "", ...rest] = methodWords(key);
  const gerund =
    GERUND[verb] ??
    (verb.endsWith("e") && !verb.endsWith("ee")
      ? `${verb.charAt(0).toUpperCase()}${verb.slice(1, -1)}ing`
      : `${verb.charAt(0).toUpperCase()}${verb.slice(1)}ing`);
  const object = rest.join(" ");
  if (object === "") {
    return `${gerund} an entry of ${pageName}`;
  }
  const article = /^[aeiou]/.test(object) ? "an" : "a";
  return `${gerund} ${article} ${object}`;
}

const PAGE_KINDS = [
  "form",
  "table",
  "text",
  "navigation",
  "tabs",
  "graph",
] as const;
export type PageKind = (typeof PAGE_KINDS)[number] | "unknown";

/** A page's kind as the page names it; one the tool may add later reads as unknown. */
export const pageKind = (kind: string): PageKind =>
  (PAGE_KINDS as readonly string[]).includes(kind)
    ? (kind as PageKind)
    : "unknown";
