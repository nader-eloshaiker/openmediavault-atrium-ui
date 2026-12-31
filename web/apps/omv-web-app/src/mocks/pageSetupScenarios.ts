// SPDX-License-Identifier: GPL-3.0-or-later
// Atrium UI's own AtriumUi service on the mock (plugin contracts, section 8.1): the Page setup of
// FTP, USB backup, ClamAV, Podman, Kubernetes, UPS (nut), wallpaper (wbprefs), File Browser, compose and ZFS, with corrections
// kept for the session, and the plugin index served with them applied, as the tool on the NAS
// writes it again after a save. Development and test code only (UI-11).
//
// plugins/pageSetup/<package>.json is what the tool (tools/plugin-pages) answers for each plugin,
// without corrections, at the pinned OMV_REF; it is never edited by hand. To write it again, with the
// tree of pluginScenarios.ts:
//
//   for p in ftp usbbackup clamav podman k8s nut wbprefs filebrowser compose zfs; do
//     python3 -I tools/plugin-pages/omv-atrium-ui-plugins page-setup openmediavault-$p --json \
//         --tree "$tree/deb" --tree "$compose" --tree "$zfs" --state "$(mktemp -d)" \
//         > web/apps/omv-web-app/src/mocks/plugins/pageSetup/openmediavault-$p.json
//   done
//
// Here the checks are a small copy of the tool's (fragment.py, pagesetup.py): enough to refuse a file
// for another plugin, a name the plugin does not have, a page that cannot open, markup and an
// address, and to keep only what differs, as the tool does.
import type {
  PageSetup,
  PageSetupCall,
  PageSetupDocument,
  PageSetupDocumentCall,
  PageSetupDocumentPage,
  PageSetupKind,
  PageSetupPage,
  PageSetupSaveResult,
  PageSetupStatusList,
  PluginIndex,
  PluginIndexField,
  PluginIndexPlugin,
} from "@atrium-ui/react-api-omv/generated";
import clamav from "./plugins/pageSetup/openmediavault-clamav.json" with { type: "json" };
import compose from "./plugins/pageSetup/openmediavault-compose.json" with { type: "json" };
import filebrowser from "./plugins/pageSetup/openmediavault-filebrowser.json" with { type: "json" };
import ftp from "./plugins/pageSetup/openmediavault-ftp.json" with { type: "json" };
import k8s from "./plugins/pageSetup/openmediavault-k8s.json" with { type: "json" };
import nut from "./plugins/pageSetup/openmediavault-nut.json" with { type: "json" };
import podman from "./plugins/pageSetup/openmediavault-podman.json" with { type: "json" };
import usbbackup from "./plugins/pageSetup/openmediavault-usbbackup.json" with { type: "json" };
import wbprefs from "./plugins/pageSetup/openmediavault-wbprefs.json" with { type: "json" };
import zfs from "./plugins/pageSetup/openmediavault-zfs.json" with { type: "json" };

/** The tool's answers without corrections, by package. A JSON import widens the enums to string. */
export const BASE_PAGE_SETUPS: Readonly<Record<string, PageSetup>> = {
  "openmediavault-clamav": clamav as unknown as PageSetup,
  "openmediavault-compose": compose as unknown as PageSetup,
  "openmediavault-filebrowser": filebrowser as unknown as PageSetup,
  "openmediavault-ftp": ftp as unknown as PageSetup,
  "openmediavault-k8s": k8s as unknown as PageSetup,
  "openmediavault-nut": nut as unknown as PageSetup,
  "openmediavault-podman": podman as unknown as PageSetup,
  "openmediavault-usbbackup": usbbackup as unknown as PageSetup,
  "openmediavault-wbprefs": wbprefs as unknown as PageSetup,
  "openmediavault-zfs": zfs as unknown as PageSetup,
};

/** The corrections the session keeps, by package: only what differs, as the tool keeps them. */
export type PageSetupCorrections = Map<string, PageSetupDocument>;

const clone = <T>(value: T): T => structuredClone(value);
/** The index's types are read-only; the mock writes its copy as the tool writes the file. */
type Writable<T> = T extends readonly (infer U)[]
  ? Writable<U>[]
  : T extends object
    ? { -readonly [K in keyof T]: Writable<T[K]> }
    : T;
const CORRECTION_REASON = "the administrator's correction says so";

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

/** The page setup in effect: the tool's answer with the corrections applied. */
export function pageSetupOf(
  pkg: string,
  corrections: PageSetupCorrections,
): PageSetup | undefined {
  const base = BASE_PAGE_SETUPS[pkg];
  if (base === undefined) {
    return undefined;
  }
  const corr = corrections.get(pkg);
  const view = clone(base);
  if (corr === undefined) {
    return view;
  }
  view.corrected = true;
  view.calls = view.calls.map((row) =>
    callWith(row, corr.calls?.[row.key], base),
  );
  view.pages = view.pages.map((row) =>
    pageWith(row, corr.pages?.[row.component]),
  );
  view.pageSetup = documentOf(view, base.pageSetup);
  return view;
}

function callWith(
  row: PageSetupCall,
  c: PageSetupDocumentCall | undefined,
  base: PageSetup,
): PageSetupCall {
  if (c === undefined) {
    return row;
  }
  const out = clone(row);
  if (c.destructive !== undefined) {
    const kind = c.destructive.kind;
    out.kind = kind;
    out.from.kind = "correction";
    if (kind === "none") {
      out.lost = null;
      out.typeField = null;
      out.reasons = [];
    } else {
      out.lost =
        c.destructive.lost ??
        (kind === row.kind ? row.lost : base.defaultLost[kind]);
      out.typeField =
        kind === "data" ? (c.destructive.typeField ?? row.typeField) : null;
      out.reasons = [
        CORRECTION_REASON,
        ...row.reasons.filter((r) => !r.endsWith(" says so")),
      ];
      out.readonly = false;
    }
  }
  if (c.readonly !== undefined) {
    out.readonly = c.readonly;
    out.from.readonly = "correction";
  }
  return out;
}

function pageWith(
  row: PageSetupPage,
  p: PageSetupDocumentPage | undefined,
): PageSetupPage {
  if (p === undefined) {
    return row;
  }
  const out = clone(row);
  if (p.opensHere !== undefined) {
    out.opensHere = p.opensHere;
    out.from.opensHere = "correction";
  }
  if (p.title !== undefined) {
    out.title = p.title;
    out.from.title = "correction";
  }
  if (p.emptyText !== undefined) {
    out.emptyText = p.emptyText;
    out.from.emptyText = "correction";
  }
  for (const f of out.fields) {
    const w = p.fields?.[f.name];
    if (w?.label !== undefined) {
      f.label = w.label;
      f.from.label = "correction";
    }
    if (w?.hint !== undefined) {
      f.hint = w.hint;
      f.from.hint = "correction";
    }
  }
  for (const c of out.columns) {
    const w = p.columns?.[c.prop];
    if (w?.name !== undefined) {
      c.name = w.name;
      c.from.name = "correction";
    }
  }
  return out;
}

const fits = (s: string | null | undefined, limit: number): s is string =>
  typeof s === "string" && s !== "" && s.length <= limit && !/[<>]/.test(s);

/** The full page setup of a view, as the tool's document() writes it. */
function documentOf(
  view: PageSetup,
  base: PageSetupDocument,
): PageSetupDocument {
  const doc = clone(base);
  const calls = doc.calls ?? {};
  for (const row of view.calls) {
    const c: PageSetupDocumentCall = calls[row.key] ?? {};
    c.destructive =
      row.kind === "none"
        ? { kind: "none" }
        : {
            kind: row.kind,
            ...(fits(row.lost, 300) ? { lost: row.lost } : {}),
            ...(row.kind === "data" && row.typeField !== null
              ? { typeField: row.typeField }
              : {}),
          };
    c.readonly = row.readonly && row.kind === "none";
    calls[row.key] = c;
  }
  doc.calls = calls;
  const pages = doc.pages ?? {};
  for (const row of view.pages) {
    const p: PageSetupDocumentPage = pages[row.component] ?? {};
    p.opensHere = row.opensHere;
    if (fits(row.title, 80)) {
      p.title = row.title;
    }
    if (fits(row.emptyText, 200)) {
      p.emptyText = row.emptyText;
    }
    for (const f of row.fields) {
      const w = { ...p.fields?.[f.name] };
      if (fits(f.label, 80)) {
        w.label = f.label;
      }
      if (fits(f.hint, 600)) {
        w.hint = f.hint;
      }
      if (Object.keys(w).length > 0) {
        p.fields = { ...p.fields, [f.name]: w };
      }
    }
    for (const c of row.columns) {
      if (fits(c.name, 80)) {
        p.columns = { ...p.columns, [c.prop]: { name: c.name } };
      }
    }
    pages[row.component] = p;
  }
  doc.pages = pages;
  return doc;
}

/** The words of every text a page setup holds, with where each is. */
function textsOf(doc: PageSetupDocument): [string, string][] {
  const out: [string, string][] = [];
  for (const [name, page] of Object.entries(doc.pages ?? {})) {
    for (const k of ["title", "emptyText"] as const) {
      if (typeof page[k] === "string") {
        out.push([`pages.${name}.${k}`, page[k]]);
      }
    }
    for (const [f, w] of Object.entries(page.fields ?? {})) {
      for (const [k, v] of Object.entries(w)) {
        out.push([`pages.${name}.fields.${f}.${k}`, String(v)]);
      }
    }
    for (const [c, w] of Object.entries(page.columns ?? {})) {
      if (w.name !== undefined) {
        out.push([`pages.${name}.columns.${c}.name`, w.name]);
      }
    }
  }
  for (const [key, call] of Object.entries(doc.calls ?? {})) {
    if (call.destructive?.lost !== undefined) {
      out.push([`calls.${key}.destructive.lost`, call.destructive.lost]);
    }
  }
  return out;
}

const KINDS: readonly PageSetupKind[] = ["none", "access", "service", "data"];

/** The tool's refusals, in its words; empty when the page setup holds for the plugin. */
export function refusalsOf(
  pkg: string,
  value: unknown,
): { doc: PageSetupDocument } | { refused: string[] } {
  if (!isObject(value)) {
    return { refused: ["the page setup does not match the page setup format"] };
  }
  const doc = value as unknown as PageSetupDocument;
  const base = BASE_PAGE_SETUPS[pkg];
  if (base === undefined) {
    return { refused: [`${pkg} is not an installed plugin`] };
  }
  const refused: string[] = [];
  if (doc.format !== 1) {
    refused.push(
      `the page setup: its format ${String(doc.format)} is not one this tool reads`,
    );
  }
  if (doc.package !== pkg) {
    refused.push(
      `the page setup: it is for ${String(doc.package)}, not ${pkg}`,
    );
  }
  if (refused.length > 0) {
    return { refused };
  }
  for (const [at, s] of textsOf(doc)) {
    if (/<[A-Za-z/!]/.test(s)) {
      refused.push(`${at} holds HTML; a page setup holds plain text only`);
    }
    if (/\b(?:[a-z][a-z0-9+.-]*:\/\/|www\.|mailto:)/i.test(s)) {
      refused.push(`${at} holds an address; a page setup holds no addresses`);
    }
  }
  const calls = new Map(base.calls.map((c) => [c.key, c]));
  for (const [key, call] of Object.entries(doc.calls ?? {})) {
    if (!calls.has(key)) {
      refused.push(
        `it names the call ${key}, which the plugin's services do not offer`,
      );
      continue;
    }
    if (
      call.destructive !== undefined &&
      !KINDS.includes(call.destructive.kind)
    ) {
      refused.push(
        `the page setup does not match the page setup format: calls.${key}.destructive.kind`,
      );
    }
    if (
      call.readonly === true &&
      call.destructive !== undefined &&
      call.destructive.kind !== "none"
    ) {
      refused.push(
        `it marks the call ${key} read-only, and the call is destructive`,
      );
    }
  }
  const pages = new Map(base.pages.map((p) => [p.component, p]));
  for (const [name, page] of Object.entries(doc.pages ?? {})) {
    const known = pages.get(name);
    if (known === undefined) {
      refused.push(`it names the page ${name}, which the plugin does not have`);
      continue;
    }
    if (page.opensHere === true && !known.canOpen) {
      refused.push(
        `it opens the page ${name} here, which Atrium UI cannot draw: ${known.why[0] ?? ""}`,
      );
    }
    for (const f of Object.keys(page.fields ?? {})) {
      if (!known.fields.some((k) => k.name === f)) {
        refused.push(
          `it names the field ${f} of the page ${name}, which the page does not have`,
        );
      }
    }
  }
  return refused.length > 0 ? { refused } : { doc };
}

/** The corrections without what the tool's reading already says (pagesetup.minimize). */
export function minimize(
  corr: PageSetupDocument,
  base: PageSetupDocument,
): PageSetupDocument {
  const out: PageSetupDocument = { format: corr.format, package: corr.package };
  if (corr.pluginVersion !== undefined) {
    out.pluginVersion = corr.pluginVersion;
  }
  const pages: Record<string, PageSetupDocumentPage> = {};
  for (const [name, e] of Object.entries(corr.pages ?? {})) {
    const b = base.pages?.[name] ?? {};
    const m: PageSetupDocumentPage = {};
    if (e.opensHere !== undefined && e.opensHere !== b.opensHere) {
      m.opensHere = e.opensHere;
    }
    if (e.title !== undefined && e.title !== b.title) {
      m.title = e.title;
    }
    if (e.emptyText !== undefined && e.emptyText !== b.emptyText) {
      m.emptyText = e.emptyText;
    }
    for (const [f, w] of Object.entries(e.fields ?? {})) {
      const bw = b.fields?.[f] ?? {};
      const d = Object.fromEntries(
        Object.entries(w).filter(([k, v]) => v !== bw[k as keyof typeof bw]),
      );
      if (Object.keys(d).length > 0) {
        m.fields = { ...m.fields, [f]: d };
      }
    }
    for (const [c, w] of Object.entries(e.columns ?? {})) {
      if (w.name !== undefined && w.name !== b.columns?.[c]?.name) {
        m.columns = { ...m.columns, [c]: { name: w.name } };
      }
    }
    if (Object.keys(m).length > 0) {
      pages[name] = m;
    }
  }
  if (Object.keys(pages).length > 0) {
    out.pages = pages;
  }
  const calls: Record<string, PageSetupDocumentCall> = {};
  for (const [key, e] of Object.entries(corr.calls ?? {})) {
    const b = base.calls?.[key] ?? {};
    const bd = b.destructive ?? { kind: "none" as const };
    const m: PageSetupDocumentCall = {};
    const d = e.destructive;
    if (
      d !== undefined &&
      (d.kind !== bd.kind ||
        (d.lost !== undefined && d.lost !== bd.lost) ||
        (d.typeField !== undefined && d.typeField !== bd.typeField))
    ) {
      m.destructive = d;
    }
    if (e.readonly !== undefined && e.readonly !== (b.readonly ?? false)) {
      m.readonly = e.readonly;
    }
    if (Object.keys(m).length > 0) {
      calls[key] = m;
    }
  }
  if (Object.keys(calls).length > 0) {
    out.calls = calls;
  }
  return out;
}

/** AtriumUi.setPageSetupCorrections, as the tool answers it. */
export function setCorrections(
  corrections: PageSetupCorrections,
  pkg: string,
  value: unknown,
): PageSetupSaveResult {
  const checked = refusalsOf(pkg, value);
  if ("refused" in checked) {
    return { package: pkg, saved: false, refused: checked.refused };
  }
  const base = BASE_PAGE_SETUPS[pkg] as PageSetup;
  const small = minimize(checked.doc, base.pageSetup);
  if (small.pages === undefined && small.calls === undefined) {
    corrections.delete(pkg);
  } else {
    corrections.set(pkg, small);
  }
  return {
    package: pkg,
    saved: true,
    refused: [],
    pageSetup: pageSetupOf(pkg, corrections),
  };
}

/** AtriumUi.getPageSetupStatus, as the tool answers it. */
export function statusOf(
  corrections: PageSetupCorrections,
): PageSetupStatusList {
  return Object.keys(BASE_PAGE_SETUPS)
    .sort()
    .map((pkg) => {
      const v = pageSetupOf(pkg, corrections) as PageSetup;
      return {
        package: v.package,
        version: v.version,
        plugin: v.plugin,
        published: v.published,
        disabled: v.disabled,
        source: v.source,
        corrected: v.corrected,
        checks: v.checks,
        correctionRefused: v.correctionRefused,
        setAside: v.setAside,
        pages: {
          total: v.pages.reduce((n, p) => n + p.slugs.length, 0),
          open: v.pages
            .filter((p) => p.opensHere)
            .reduce((n, p) => n + p.slugs.length, 0),
        },
        destructive: v.calls
          .filter((c) => c.kind !== "none")
          .map((c) => ({ key: c.key, kind: c.kind })),
      };
    });
}

/** Set a field's label and hint, through containers and tabs. */
function wordFields(
  fields: readonly Writable<PluginIndexField>[] | undefined,
  words: Readonly<Record<string, { label?: string; hint?: string }>>,
) {
  for (const f of fields ?? []) {
    const w = f.name === undefined ? undefined : words[f.name];
    const mutable = f as { label?: unknown; hint?: unknown };
    if (w?.label !== undefined) {
      mutable.label = w.label;
    }
    if (w?.hint !== undefined) {
      mutable.hint = w.hint;
    }
    wordFields(f.fields, words);
  }
}

/** The plugin index as the tool writes it again with the session's corrections. */
export function indexWithCorrections(
  index: PluginIndex,
  corrections: PageSetupCorrections,
): PluginIndex {
  if (corrections.size === 0) {
    return index;
  }
  const out = clone(index) as Writable<PluginIndex>;
  out.plugins = out.plugins.map((plugin) => {
    const corr = corrections.get(plugin.package);
    return corr === undefined ? plugin : pluginWith(plugin, corr);
  });
  return out as PluginIndex;
}

function pluginWith(
  plugin: Writable<PluginIndexPlugin>,
  corr: PageSetupDocument,
): Writable<PluginIndexPlugin> {
  const view = pageSetupOf(
    plugin.package,
    new Map([[plugin.package, corr]]),
  ) as PageSetup;
  plugin.corrected = true;
  for (const row of view.calls) {
    const call = plugin.calls[row.key];
    if (call === undefined || row.from.kind !== "correction") {
      if (call !== undefined && row.from.readonly === "correction") {
        call.readonly = row.readonly;
        call.from = { ...call.from, readonly: "correction" };
      }
      continue;
    }
    const old = call.destructive;
    call.destructive =
      row.kind === "none"
        ? null
        : {
            kind: row.kind,
            reasons: row.reasons,
            lost: row.lost ?? "",
            typeField: row.typeField,
            typeName:
              row.kind === "data" &&
              old !== null &&
              row.typeField === old.typeField
                ? old.typeName
                : null,
          };
    call.from = { ...call.from, destructive: "correction" };
    if (row.from.readonly === "correction") {
      call.readonly = row.readonly;
      call.from.readonly = "correction";
    }
  }
  for (const row of view.pages) {
    const p = corr.pages?.[row.component];
    if (p === undefined) {
      continue;
    }
    for (const page of plugin.pages) {
      if (page.component !== row.component) {
        continue;
      }
      if (p.opensHere === false && page.opensHere) {
        page.opensHere = false;
        delete page.config;
        page.why = [
          "the administrator's correction keeps it in the classic interface",
        ];
        page.from = { ...page.from, opensHere: "correction" };
      }
      if (p.title !== undefined) {
        page.title = p.title;
        page.from = { ...page.from, title: "correction" };
      }
      const config = page.config as
        | {
            fields?: Writable<PluginIndexField>[];
            columns?: { prop: string; name: unknown }[];
            emptyText?: unknown;
          }
        | undefined;
      if (config !== undefined) {
        if (p.emptyText !== undefined) {
          config.emptyText = p.emptyText;
        }
        wordFields(config.fields, p.fields ?? {});
        for (const c of config.columns ?? []) {
          const name = p.columns?.[c.prop]?.name;
          if (name !== undefined) {
            c.name = name;
          }
        }
      }
    }
  }
  return plugin;
}
