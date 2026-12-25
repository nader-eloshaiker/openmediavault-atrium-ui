// SPDX-License-Identifier: GPL-3.0-or-later
// What the plugin index offers the interface (plugin contracts, section 8): the routes'
// segments, the menu entries per group, the area a plugin page is in, and the classic address of a
// page. The routes are static (`/add-ons/$plugin/$page[/$item]`): their segments only select an
// entry of the index, and anything else is "not found"; `$item` is only the validated value of the
// page's one route parameter, and the query only the validated values the index names for the page
// (`?namespace=...`), each an identifier of the object it shows (UI-4). Pure.
import type {
  PluginIndex,
  PluginIndexGroup,
  PluginIndexLink,
  PluginIndexMenuEntry,
  PluginIndexPage,
  PluginIndexPlugin,
  PluginIndexValue,
} from "@atrium-ui/react-api-omv/generated";
import { pageMakesContractCall } from "@atrium-ui/react-api-omv/plugins";
import * as v from "valibot";
import {
  textOf,
  textOfValue,
  valueOf,
  type TemplateScope,
} from "./template.ts";

/** A segment as the index writes ids and slugs; anything else is never looked up. */
const SEGMENT = /^[a-z0-9][a-z0-9+.-]{0,63}$/;
const UUID =
  /^[a-fA-F0-9]{8}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{12}$/;
/** A route parameter's value that is not a uuid: a name or a device's short name, never a path. */
const ITEM = /^[A-Za-z0-9][A-Za-z0-9_.:@-]{0,127}$/;

/** The plugin an `$plugin` segment selects, or undefined. */
export function findPlugin(
  index: PluginIndex | null | undefined,
  plugin: string,
): PluginIndexPlugin | undefined {
  if (!index || !SEGMENT.test(plugin)) {
    return undefined;
  }
  return index.plugins.find((p) => p.id === plugin);
}

/** The values of an address's query, as the route read them: names to text. */
export type PageQuery = Readonly<Record<string, string>>;

const QUERY_NAME = /^[A-Za-z_][A-Za-z0-9_]{0,63}$/;

/** A query value as the route keeps it: text, or a number (the router reads `?a=1` as one) as text. */
const QUERY_VALUE = v.union([
  v.string(),
  v.pipe(v.number(), v.finite(), v.transform(String)),
]);

/**
 * The query of a plugin page's address, as the route keeps it (its `validateSearch`): each value
 * whose name is a name and whose value is a name or a number, as text. Anything else is dropped here,
 * never refused, and the page then finds a value missing, so it is "not found" (queryFits). Nothing
 * in it is a place to go or a call to make (UI-3, UI-4).
 */
export const PageQuerySchema = v.fallback(
  v.pipe(
    v.record(v.string(), v.unknown()),
    v.transform((search): PageQuery => {
      const out: Record<string, string> = {};
      for (const [key, value] of Object.entries(search)) {
        const text = v.safeParse(QUERY_VALUE, value);
        if (QUERY_NAME.test(key) && text.success) {
          out[key] = text.output;
        }
      }
      return out;
    }),
  ),
  {},
);

/** Whether a segment is written as the index writes plugin ids and page slugs. */
export const isIndexSegment = (value: string): boolean => SEGMENT.test(value);

/** Whether a value may be an item at all: a uuid or a short name (itemFits then checks the page's). */
export const isIndexItem = (value: string): boolean =>
  UUID.test(value) || ITEM.test(value);

/**
 * The page a `$page` segment selects in a plugin, when it opens here; or undefined. A page that makes
 * a call of the built contract does not open here (owner, 2026-12-24): the transport would refuse
 * the call, and the interface's own page or the classic one does that work.
 */
export function findPage(
  plugin: PluginIndexPlugin | undefined,
  slug: string,
): PluginIndexPage | undefined {
  if (!plugin || !SEGMENT.test(slug)) {
    return undefined;
  }
  return plugin.pages.find(
    (p) =>
      p.slug === slug &&
      p.opensHere &&
      p.config !== undefined &&
      !pageMakesContractCall(plugin, p),
  );
}

/**
 * Whether `item` may fill the page's route parameter: only a page with one parameter takes it, a
 * `uuid` parameter takes only a uuid, and any other only a short name. A page without a parameter
 * takes no item, and one with a parameter needs it.
 */
export function itemFits(
  page: PluginIndexPage,
  item: string | undefined,
): boolean {
  if (page.param === null) {
    return item === undefined;
  }
  if (item === undefined) {
    return false;
  }
  return page.param.toLowerCase() === "uuid"
    ? UUID.test(item)
    : ITEM.test(item);
}

/**
 * Whether the address's query fits the page: exactly the values the index names for it, each a name
 * as an item is. A page that takes none takes no query.
 */
export function queryFits(page: PluginIndexPage, query: PageQuery): boolean {
  const names = page.query ?? [];
  const keys = Object.keys(query);
  return (
    keys.length === names.length &&
    names.every((name) => {
      const value = query[name];
      return value !== undefined && ITEM.test(value);
    })
  );
}

/**
 * What a page's templates read as `_routeQueryParams`: the values its address carries, and the ones
 * the page holds itself (`fixed`), which no address can change.
 */
export const routeQueryOf = (
  page: PluginIndexPage,
  query: PageQuery,
): Record<string, string> => {
  const out: Record<string, string> = {};
  for (const name of page.query ?? []) {
    const value = query[name];
    if (value !== undefined) {
      out[name] = value;
    }
  }
  return { ...out, ...page.fixed };
};

/** The route parameters a page's templates read (`_routeParams`): its one parameter, or none. */
export const routeParamsOf = (
  page: PluginIndexPage,
  item: string | undefined,
): Record<string, string> =>
  page.param === null || item === undefined ? {} : { [page.param]: item };

/** The classic address of a page, as a literal path of this server in the hash form (UI-3). */
export function classicHref(
  url: string | null | undefined,
): `/#/${string}` | null {
  if (typeof url !== "string" || !/^(?:\/[A-Za-z0-9_-]+)+$/.test(url)) {
    return null;
  }
  return `/#${url}` as `/#/${string}`;
}

/**
 * The plugin's top menu entries: each entry that no other entry of the plugin holds, one for each
 * place of the menu it joins (`services.ftp`, `diagnostics.services.ftp`), by position.
 */
export function topEntries(plugin: PluginIndexPlugin): PluginIndexMenuEntry[] {
  return plugin.menu
    .filter(
      (m) =>
        m.group !== null &&
        !plugin.menu.some((other) => m.path.startsWith(`${other.path}.`)),
    )
    .sort(byPosition);
}

/** The entries right under a top entry (`services.ftp.shares`), by position then name. */
export function childEntries(
  plugin: PluginIndexPlugin,
  top: PluginIndexMenuEntry,
): PluginIndexMenuEntry[] {
  return plugin.menu
    .filter(
      (m) =>
        m.path.startsWith(`${top.path}.`) &&
        m.path.split(".").length === top.path.split(".").length + 1,
    )
    .sort(byPosition);
}

/** The plugin's other top entries: its pages in another place of the menu. */
export const elsewhereEntries = (
  plugin: PluginIndexPlugin,
  top: PluginIndexMenuEntry,
): PluginIndexMenuEntry[] =>
  topEntries(plugin).filter((m) => m.path !== top.path);

function byPosition(a: PluginIndexMenuEntry, b: PluginIndexMenuEntry): number {
  const pa = a.position ?? Number.MAX_SAFE_INTEGER;
  const pb = b.position ?? Number.MAX_SAFE_INTEGER;
  return pa === pb ? a.text.localeCompare(b.text) : pa - pb;
}

/** Whether a menu entry opens a page here. */
export const opensHere = (
  plugin: PluginIndexPlugin,
  entry: PluginIndexMenuEntry,
): boolean => entry.page !== null && findPage(plugin, entry.page) !== undefined;

/** One plugin entry of a menu group: the plugin's page that its top entry opens. */
export interface PluginNavItem {
  plugin: string;
  page: string;
  text: string;
  icon: string | null;
  group: PluginIndexGroup;
}

/**
 * The plugin pages each menu group lists for a role: a plugin's top entry when it opens here. Its
 * other pages are reached from that page. An entry whose roles do not hold the role is left out.
 */
export function pluginNav(
  index: PluginIndex | null | undefined,
  role: "admin" | "user",
): PluginNavItem[] {
  const out: PluginNavItem[] = [];
  for (const plugin of index?.plugins ?? []) {
    for (const entry of topEntries(plugin)) {
      if (
        entry.group !== null &&
        entry.page !== null &&
        entry.roles.includes(role) &&
        opensHere(plugin, entry)
      ) {
        out.push({
          plugin: plugin.id,
          page: entry.page,
          text: entry.text,
          icon: entry.icon,
          group: entry.group,
        });
      }
    }
  }
  return out;
}

/** One of a plugin's own pages under its home entry, as the navigation lists it. */
export interface PluginSectionPage {
  /** The page's slug, which its address carries. */
  page: string;
  text: string;
  icon: string | null;
}

/**
 * The pages right under a top entry that open here, in the menu's order: the plugin's sub-pages, as
 * the index column nests them and the bar under a page's title lists them (owner, 2026-12-25). An
 * entry that opens nowhere here (a classic page) is left out; the plugin's home page lists it.
 */
export function sectionPagesOf(
  plugin: PluginIndexPlugin,
  top: PluginIndexMenuEntry,
): PluginSectionPage[] {
  return childEntries(plugin, top).flatMap((entry) =>
    entry.page !== null && findPage(plugin, entry.page) !== undefined
      ? [{ page: entry.page, text: entry.text, icon: entry.icon }]
      : [],
  );
}

/**
 * Which of a top entry's own pages a page is in: the top entry's own page (the plugin's home), a
 * page right under it, or the one of those whose entry holds the page's entry (Pods for a pod's
 * logs) or the page it belongs with (Shares for a share's edit page). Null when the page is under
 * another top entry, or under one that opens nowhere here.
 */
export function sectionOf(
  plugin: PluginIndexPlugin,
  top: PluginIndexMenuEntry,
  slug: string,
): string | null {
  const entry =
    plugin.menu.find((m) => m.page === slug) ??
    plugin.menu
      .filter((m) => m.page !== null && slug.startsWith(`${m.page}-`))
      .sort((a, b) => (b.page?.length ?? 0) - (a.page?.length ?? 0))[0];
  if (entry === undefined) {
    return top.page !== null && slug === top.page ? top.page : null;
  }
  if (entry.path === top.path) {
    return top.page;
  }
  const under = sectionPagesOf(plugin, top).find((p) => {
    const child = plugin.menu.find((m) => m.page === p.page);
    return (
      child !== undefined &&
      (entry.path === child.path || entry.path.startsWith(`${child.path}.`))
    );
  });
  return under?.page ?? null;
}

/**
 * The plugin's top entry a page belongs to, for the menu and the area colour: the entry of the page
 * itself, of a page under it, or of a page that links to it; else the plugin's first top entry.
 */
export function homeEntryOf(
  plugin: PluginIndexPlugin,
  slug: string,
): PluginIndexMenuEntry | undefined {
  const tops = topEntries(plugin);
  const own = plugin.menu.find((m) => m.page === slug);
  if (own !== undefined) {
    const top = tops.find(
      (t) => own.path === t.path || own.path.startsWith(`${t.path}.`),
    );
    if (top !== undefined) {
      return top;
    }
  }
  // An add or edit page has no entry of its own: it belongs with the page whose slug it starts with
  // ("shares-create" with "shares"), else the plugin's home.
  const parent = plugin.menu
    .filter((m) => m.page !== null && slug.startsWith(`${m.page}-`))
    .sort((a, b) => (b.page?.length ?? 0) - (a.page?.length ?? 0))[0];
  if (parent !== undefined && parent.page !== slug) {
    return homeEntryOf(plugin, parent.page as string);
  }
  return primaryEntry(plugin);
}

/**
 * The plugin menu entry a path under /add-ons/<plugin>/<page> is in: the plugin's top entry its page
 * belongs to, when the index places it in a menu group; else null.
 */
export function pluginNavOf(
  index: PluginIndex | null | undefined,
  pathname: string,
): PluginNavItem | null {
  const [, root, id, slug] = pathname.split("/");
  if (root !== "add-ons" || id === undefined || slug === undefined) {
    return null;
  }
  const plugin = findPlugin(index, id);
  if (plugin === undefined || findPage(plugin, slug) === undefined) {
    return null;
  }
  const top = homeEntryOf(plugin, slug);
  return top === undefined || top.group === null || top.page === null
    ? null
    : {
        plugin: plugin.id,
        page: top.page,
        text: top.text,
        icon: top.icon,
        group: top.group,
      };
}

/** The menu group of a path under /add-ons/<plugin>/<page>, when the index places it; else null. */
export const pluginGroupOf = (
  index: PluginIndex | null | undefined,
  pathname: string,
): PluginIndexGroup | null => pluginNavOf(index, pathname)?.group ?? null;

/** The text of a page's nearest named menu entry: "Shares" for "shares-edit". */
export function pageTitleOf(
  plugin: PluginIndexPlugin,
  page: PluginIndexPage,
): string {
  const own = plugin.menu.find((m) => m.page === page.slug);
  return own?.text ?? (typeof page.title === "string" ? page.title : "");
}

/**
 * The plugin's main entry: the top entry nearest the menu's root (`services.ftp` before
 * `diagnostics.services.ftp`), by position after that.
 */
export const primaryEntry = (
  plugin: PluginIndexPlugin,
): PluginIndexMenuEntry | undefined =>
  [...topEntries(plugin)].sort(
    (a, b) => a.path.split(".").length - b.path.split(".").length,
  )[0];

/**
 * The name a plugin goes by: its main entry's text ("FTP"), else its package name. A main entry
 * that is only the plugin's own short id in lower case ("zfs", for openmediavault-zfs) is the
 * acronym the reader knows, so it reads in capitals ("ZFS", slice 16).
 */
export function pluginTitle(plugin: PluginIndexPlugin): string {
  const text = primaryEntry(plugin)?.text;
  if (text === undefined) {
    return plugin.package;
  }
  return text === plugin.id && /^[a-z]{2,4}$/.test(text)
    ? text.toUpperCase()
    : text;
}

/** Where a link of a plugin's page goes: one of its pages here, one of the interface's own, or nowhere. */
export type LinkTarget =
  | { kind: "page"; page: string; item: string | undefined; query: PageQuery }
  | { kind: "core"; href: string };

/** Whether an address is one of the interface's own pages (session/ownPage.ts, against the router). */
export type OwnPageCheck = (href: string) => boolean;

/** A core link's route: a path of the interface, its one `$name` segment, if any, for the item. */
const CORE_PATH = /^(?:\/|(?:\/(?:[a-z0-9][a-z0-9-]*|\$[a-z][A-Za-z]*))+)$/;

/**
 * The address of a link to one of the interface's own pages (UI-3, owner 2026-12-21): its route from
 * the index, with the item, checked as a route parameter is, in its one `$name` segment. Null when
 * the route has no such segment and the link gives an item, or the other way round, or when the
 * route tree does not know the address (`isOwnPage`): such a link is dropped, never followed.
 */
export function coreHref(
  link: { readonly core: string; readonly item?: PluginIndexValue },
  scope: TemplateScope,
  isOwnPage: OwnPageCheck,
): string | null {
  if (!CORE_PATH.test(link.core)) {
    return null;
  }
  const segments = link.core.split("/");
  const slots = segments.filter((s) => s.startsWith("$"));
  let href = link.core;
  if (slots.length > 1) {
    return null;
  }
  if (slots.length === 1) {
    const raw = link.item === undefined ? undefined : valueOf(link.item, scope);
    const item = raw === undefined || raw === null ? "" : textOfValue(raw);
    if (!ITEM.test(item) && !UUID.test(item)) {
      return null;
    }
    href = segments
      .map((s) => (s.startsWith("$") ? encodeURIComponent(item) : s))
      .join("/");
  } else if (link.item !== undefined && link.item !== null) {
    return null;
  }
  return isOwnPage(href) ? href : null;
}

/**
 * A link's target, checked as a route's segments are: a page of this plugin that opens here, with an
 * item that fits its parameter, or one of the interface's own pages that the route tree knows. Null
 * when the link leads nowhere here; the action then does nothing rather than guess.
 */
export function linkTarget(
  plugin: PluginIndexPlugin,
  link: PluginIndexLink | undefined,
  scope: TemplateScope,
  isOwnPage: OwnPageCheck,
): LinkTarget | null {
  if (link === undefined) {
    return null;
  }
  if ("core" in link) {
    const href = coreHref(link, scope, isOwnPage);
    return href === null ? null : { kind: "core", href };
  }
  const page = findPage(plugin, link.page);
  if (page === undefined) {
    return null;
  }
  const raw = link.item === null ? undefined : valueOf(link.item, scope);
  const item = raw === undefined || raw === null ? "" : textOfValue(raw);
  const value = item === "" ? undefined : item;
  const query: Record<string, string> = {};
  for (const name of page.query ?? []) {
    const v = valueOf(link.query?.[name], scope);
    const text = v === undefined || v === null ? "" : textOfValue(v);
    if (text !== "") {
      query[name] = text;
    }
  }
  return itemFits(page, value) && queryFits(page, query)
    ? { kind: "page", page: page.slug, item: value, query }
    : null;
}

/**
 * Whether a link may stand on the page at all: a link to one of the interface's own pages only when
 * the route tree knows its route (an item stands in for the row's own value); any other link always.
 */
export function linkStands(
  link: PluginIndexLink | undefined,
  isOwnPage: OwnPageCheck,
): boolean {
  if (link === undefined || !("core" in link)) {
    return true;
  }
  return (
    coreHref(
      link.core.includes("$") ? { core: link.core, item: "item" } : link,
      {},
      isOwnPage,
    ) !== null
  );
}

/** What a plugin's page knows of where it is. */
export interface PluginPlace {
  plugin: PluginIndexPlugin;
  page: PluginIndexPage;
  item: string | undefined;
  /** The values of the page's address query that the index names for it. */
  query: PageQuery;
  /** The plugin's name: "FTP". */
  pluginName: string;
  /** The page's own name in the menu ("Shares"), else its title. */
  pageName: string;
  /** The plugin's top entry this page is under. */
  home: PluginIndexMenuEntry | undefined;
  /** The scope every template of the page sees. */
  scope: TemplateScope;
}

export function placeOf(
  plugin: PluginIndexPlugin,
  page: PluginIndexPage,
  item: string | undefined,
  query: PageQuery = {},
): PluginPlace {
  const scope = {
    _routeParams: routeParamsOf(page, item),
    _routeQueryParams: routeQueryOf(page, query),
    _routeConfig: {},
  };
  return {
    plugin,
    page,
    item,
    query,
    pluginName: pluginTitle(plugin),
    // A page without a menu entry of its own and with a templated title ("Describe @ default/web")
    // goes by that title, filled in.
    pageName: pageTitleOf(plugin, page) || textOf(page.title, scope),
    home: homeEntryOf(plugin, page.slug),
    scope,
  };
}

/** The page an add or edit page belongs with ("shares" for "shares-edit"), when it has a menu entry. */
export function parentPageOf(
  plugin: PluginIndexPlugin,
  page: PluginIndexPage,
): PluginIndexPage | undefined {
  if (plugin.menu.some((m) => m.page === page.slug)) {
    return undefined;
  }
  const candidates = plugin.menu
    .map((m) => m.page)
    .filter(
      (slug): slug is string =>
        slug !== null && page.slug.startsWith(`${slug}-`),
    )
    .sort((a, b) => b.length - a.length);
  const slug =
    candidates[0] ?? homeEntryOf(plugin, page.slug)?.page ?? undefined;
  return slug === undefined || slug === page.slug
    ? undefined
    : findPage(plugin, slug);
}
