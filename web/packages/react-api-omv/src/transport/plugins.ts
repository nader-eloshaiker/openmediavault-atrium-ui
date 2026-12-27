// SPDX-License-Identifier: GPL-3.0-or-later
// Other plugins' calls (plugin contracts, section 8; UI-4, UI-10; AGENTS rules 6 and 7). The
// transport reads the plugin index that omv-atrium-ui-plugins published after its checks, once, with
// GET from its one fixed path, and checks it against the index's schema. A call is sent only when
// the plugin and the call are in that index, the call is not a core list call (those go through the
// built contract, behind the renderer's own pickers), and its parameters match the call's request
// schema. No page builds a {service, method} pair: it names the plugin's id and the index's call key,
// and the pair comes from the index. A missing or unreadable index means there are no plugin pages.
import type {
  PluginIndex,
  PluginIndexCall,
  PluginIndexDashboardItem,
  PluginIndexPage,
  PluginIndexPlugin,
} from "@atrium-ui/ts-api-omv";
import { PLUGIN_INDEX_SCHEMA } from "../contract/generated/pluginIndexSchema.ts";
import type { OperationEntry } from "../contract/types.ts";
import { checkJsonSchema } from "./jsonSchema.ts";
import { withoutOmitted } from "./omit.ts";
import { withPresence } from "./presence.ts";
import { mapAtPath, parseReplyPath } from "./replyPath.ts";
import {
  CONTRACT_CALLS,
  CONTRACT_SERVICES,
  sendCall,
  type RpcRequestOptions,
} from "./rpcClient.ts";
import { RpcError } from "./RpcError.ts";

/** The index's one fixed path (UI-10). Never configurable at run time (UI-3). */
export const PLUGIN_INDEX_PATH = "/ui/plugins/index.json";

/** The format this interface reads. */
export const PLUGIN_INDEX_FORMAT = 1;

/** The file is at most this large; a larger one is not read (the tool's own limit is far below). */
const MAX_INDEX_BYTES = 4 * 1024 * 1024;

let reading: Promise<PluginIndex | null> | null = null;
let plugins = new Map<string, PluginIndexPlugin>();

/** Whether `value` is an index this interface can draw: the format, then the whole schema. */
export function checkPluginIndex(value: unknown): value is PluginIndex {
  if (
    typeof value !== "object" ||
    value === null ||
    (value as { format?: unknown }).format !== PLUGIN_INDEX_FORMAT
  ) {
    return false;
  }
  const problems = checkJsonSchema(value, PLUGIN_INDEX_SCHEMA);
  if (problems.length > 0) {
    if (import.meta.env.DEV) {
      console.warn(
        "[plugins] the plugin index does not match its schema",
        problems,
      );
    }
    return false;
  }
  return true;
}

async function readIndex(): Promise<PluginIndex | null> {
  let response: Response;
  try {
    response = await fetch(PLUGIN_INDEX_PATH, {
      method: "GET",
      headers: { Accept: "application/json" },
      credentials: "same-origin",
      cache: "no-store",
      redirect: "error",
      referrerPolicy: "no-referrer",
    });
  } catch {
    return null;
  }
  if (!response.ok) {
    return null;
  }
  let text: string;
  try {
    text = await response.text();
  } catch {
    return null;
  }
  if (text.length > MAX_INDEX_BYTES) {
    return null;
  }
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return null;
  }
  return checkPluginIndex(value) ? value : null;
}

/**
 * The plugin index, read once per page load: a second call answers from the first read. Resolves to
 * null when the file is missing or is not a valid index; it never rejects.
 */
export function loadPluginIndex(): Promise<PluginIndex | null> {
  reading ??= readIndex().then((index) => {
    plugins = new Map((index?.plugins ?? []).map((p) => [p.id, p]));
    return index;
  });
  return reading;
}

/**
 * Forget the index read, so the next load reads it again: after the tool wrote it again
 * (reloadPluginIndex), and between tests.
 */
export function forgetPluginIndex(): void {
  reading = null;
  plugins = new Map();
}

/** Why the transport refused a plugin call before sending it. */
export type PluginCallRefusal = "notInIndex" | "picker" | "core" | "request";

const REFUSED_MESSAGE: Record<PluginCallRefusal, string> = {
  notInIndex: "This call is not in the plugin index.",
  picker: "This list is read through the interface's own pickers.",
  core: "A plugin page cannot make this call.",
  request: "The values do not match what this plugin accepts.",
};

/**
 * A plugin call the transport refused: nothing was sent. Its status is 400, the status of a call the
 * backend refuses for its parameters, so it is never retried (query.ts) and reads as "rejected".
 */
export class PluginCallRefused extends RpcError {
  readonly refusal: PluginCallRefusal;
  /** For `request`: where the values do not match, as "path: problem". Never sent anywhere. */
  readonly problems: readonly string[];
  constructor(
    refusal: PluginCallRefusal,
    operationId: string,
    problems: readonly string[] = [],
  ) {
    super({
      status: 400,
      code: null,
      message: REFUSED_MESSAGE[refusal],
      operationId,
    });
    this.refusal = refusal;
    this.problems = problems;
  }
}

const operationIdOf = (plugin: string, call: string) =>
  `plugin:${plugin}:${call}`;

/** The entry of an index call, as the send path reads it. */
function entryOf(
  plugin: string,
  key: string,
  call: PluginIndexCall,
): OperationEntry {
  return {
    operationId: operationIdOf(plugin, key),
    service: call.service,
    method: call.method,
    role: call.role,
    readonly: call.readonly,
    // OMV's own pending-changes state is read again after any call that is not a read (section 3).
    dirty: !call.readonly,
    ...(call.task ? { task: {} } : {}),
    ...(call.omit ? { omit: call.omit } : {}),
    ...(call.presence ? { presence: call.presence } : {}),
    response: null,
  };
}

/** The index's number fixes, by reply path: x-omv-int64 to text, x-omv-coerce to a number. */
function fixNumbers(value: unknown, call: PluginIndexCall): unknown {
  let out = value;
  for (const path of call.int64 ?? []) {
    out = mapAtPath(out, parseReplyPath(path, "x-omv-omit"), (o, field) =>
      typeof o[field] === "number" && Number.isSafeInteger(o[field])
        ? { ...o, [field]: String(o[field]) }
        : o,
    );
  }
  for (const path of call.coerce ?? []) {
    out = mapAtPath(out, parseReplyPath(path, "x-omv-omit"), (o, field) => {
      const v = o[field];
      return typeof v === "string" &&
        v.trim() !== "" &&
        Number.isFinite(Number(v))
        ? { ...o, [field]: Number(v) }
        : o;
    });
  }
  return out;
}

/**
 * Whether a plugin call belongs to the built contract, so a plugin page may not make it (owner,
 * 2026-12-24). OMV finds a service and a method whatever their case, so the test ignores case. A
 * call the contract has is always the contract's: its role, confirmation and reply checks apply.
 * A service of the contract is the contract's too, except the plugin's own service (named by its
 * id, as the ZFS plugin's "zfs"), whose calls the contract does not have: its jobs, reports and
 * settings stay on the plugin's pages.
 */
export function contractOwnsCall(
  plugin: string,
  service: string,
  method: string,
): boolean {
  const name = service.toLowerCase();
  if (CONTRACT_CALLS.has(`${name}.${method.toLowerCase()}`)) {
    return true;
  }
  return CONTRACT_SERVICES.has(name) && name !== plugin.toLowerCase();
}

const contractCallKeys = new WeakMap<PluginIndexPlugin, readonly string[]>();

/** The plugin's call keys that belong to the built contract, pickers left out (contractOwnsCall). */
function contractKeysOf(plugin: PluginIndexPlugin): readonly string[] {
  let keys = contractCallKeys.get(plugin);
  if (keys === undefined) {
    keys = Object.entries(plugin.calls)
      .filter(
        ([, call]) =>
          call.picker === null &&
          contractOwnsCall(plugin.id, call.service, call.method),
      )
      .map(([key]) => key);
    contractCallKeys.set(plugin, keys);
  }
  return keys;
}

/** Whether a page's or a dashboard item's setup names one of the plugin's contract calls. */
function setupMakesContractCall(
  plugin: PluginIndexPlugin,
  config: unknown,
): boolean {
  const keys = contractKeysOf(plugin);
  if (keys.length === 0 || config === undefined) {
    return false;
  }
  const setup = JSON.stringify(config);
  return keys.some((key) => setup.includes(JSON.stringify(key)));
}

/**
 * Whether a plugin page makes a call that belongs to the built contract (contractOwnsCall), so it
 * does not open here: the interface's own page or the classic one does that work. A picker's core
 * call is not counted; the renderer's own pickers make it. The page names its calls by the index's
 * call keys, so the page's setup is searched for each refused key as a whole string.
 */
export function pageMakesContractCall(
  plugin: PluginIndexPlugin,
  page: PluginIndexPage,
): boolean {
  return setupMakesContractCall(plugin, page.config);
}

/**
 * Whether a plugin's dashboard item makes a call that belongs to the built contract, as
 * pageMakesContractCall does for a page: the transport refuses that call, so the item is not offered.
 * The interface shows that information on its own pages (the ZFS plugin's pool status, say).
 */
export function itemMakesContractCall(
  plugin: PluginIndexPlugin,
  item: PluginIndexDashboardItem,
): boolean {
  return setupMakesContractCall(plugin, item.config);
}

/** The checked index entry of a call, or the reason it is refused. */
export async function pluginCallEntry(
  plugin: string,
  key: string,
): Promise<{ call: PluginIndexCall } | { refused: PluginCallRefusal }> {
  await loadPluginIndex();
  const entry = plugins.get(plugin);
  if (entry === undefined || !Object.hasOwn(entry.calls, key)) {
    return { refused: "notInIndex" };
  }
  const call = entry.calls[key] as PluginIndexCall;
  if (`${call.service}.${call.method}` !== key) {
    return { refused: "notInIndex" };
  }
  if (call.picker !== null) {
    return { refused: "picker" };
  }
  if (contractOwnsCall(plugin, call.service, call.method)) {
    return { refused: "core" };
  }
  return { call };
}

/**
 * Make one plugin call, by the plugin's id and the index's call key ("FTP.setShare"). The request is
 * checked against the call's schema before anything is sent; a refusal throws PluginCallRefused. The
 * reply is the backend's, with the index's omitted and presence fields applied first (UI-6). A call
 * that is not a read is followed by a read of OMV's pending changes, as a save of the contract is.
 */
export async function pluginCall<T = unknown>(
  plugin: string,
  key: string,
  params: unknown,
  options?: RpcRequestOptions & { signal?: AbortSignal },
): Promise<T> {
  const found = await pluginCallEntry(plugin, key);
  const operationId = operationIdOf(plugin, key);
  if ("refused" in found) {
    throw new PluginCallRefused(found.refused, operationId);
  }
  const { call } = found;
  const body = params ?? {};
  const problems = checkJsonSchema(body, call.request);
  if (problems.length > 0) {
    throw new PluginCallRefused("request", operationId, problems);
  }
  const value = await sendCall<unknown>(
    entryOf(plugin, key, call),
    body,
    options?.signal,
    options?.background ? { background: true } : undefined,
  );
  return fixNumbers(value, call) as T;
}

/**
 * The reply of a plugin call that runs as a background task and writes its reply as the task's
 * output (OMV's requestTask: a table's list read in the background, as Podman's `containerListBg`).
 * The output is read as JSON when it is JSON, else as text; then the index's omitted and presence
 * fields and its number fixes apply, as to any reply (UI-6). A call that is not in the index is
 * refused, as a call is.
 */
export async function pluginTaskReply(
  plugin: string,
  key: string,
  output: string,
): Promise<unknown> {
  const found = await pluginCallEntry(plugin, key);
  if ("refused" in found) {
    throw new PluginCallRefused(found.refused, operationIdOf(plugin, key));
  }
  let value: unknown = output;
  try {
    value = JSON.parse(output) as unknown;
  } catch {
    // Plain text: the reply is the text itself, as OMV's own interface takes it.
  }
  const { call } = found;
  return fixNumbers(
    withPresence(withoutOmitted(value, call.omit), call.presence),
    call,
  );
}
