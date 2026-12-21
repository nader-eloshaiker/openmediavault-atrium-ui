// SPDX-License-Identifier: GPL-3.0-or-later
// The React surface of other plugins' pages (plugin contracts, section 8): the index the transport
// read and checked, reads and writes by a plugin's id and the index's call key, and plugin tasks
// through the one task helper. Pages never see a {service, method} pair or the transport itself.
import {
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import { taskRegistry, type TaskRegistry } from "../tasks/registry.ts";
import {
  forgetPluginIndex,
  loadPluginIndex,
  pluginCall,
} from "../transport/plugins.ts";

export {
  PLUGIN_INDEX_PATH,
  PluginCallRefused,
  type PluginCallRefusal,
} from "../transport/plugins.ts";

/** The query key of everything plugin-related; the index's own key is under it. */
const ROOT = "plugins";

/** The index's query: read once; null when there is none or it is not valid. */
export const pluginIndexQuery = queryOptions({
  queryKey: [ROOT, "index"] as const,
  queryFn: () => loadPluginIndex(),
  staleTime: Infinity,
  gcTime: Infinity,
  retry: false,
  refetchOnWindowFocus: false,
});

/** The plugin index, as the transport read it once; `data` is null when there are no plugin pages. */
export function usePluginIndex(enabled = true) {
  return useQuery({ ...pluginIndexQuery, enabled });
}

/**
 * Read the plugin index again, after the tool wrote it again (a page setup saved or reset on the
 * Page setup page): the transport forgets its one read, and every page that shows plugin pages or
 * their menu entries reads the new index at once.
 */
export async function reloadPluginIndex(queryClient: QueryClient) {
  forgetPluginIndex();
  await queryClient.invalidateQueries({ queryKey: pluginIndexQuery.queryKey });
}

/** The key of one plugin read; every read of a plugin is under [ROOT, "call", plugin]. */
export const pluginReadKey = (plugin: string, call: string, params: unknown) =>
  [ROOT, "call", plugin, call, params] as const;

/** The reply without its secret fields (x-omv-secret): a secret is never kept in the cache (UI-6). */
function withoutSecrets(reply: unknown, secrets: readonly string[]): unknown {
  if (
    secrets.length === 0 ||
    typeof reply !== "object" ||
    reply === null ||
    Array.isArray(reply)
  ) {
    return reply;
  }
  return Object.fromEntries(
    Object.entries(reply).filter(([name]) => !secrets.includes(name)),
  );
}

/**
 * One read of a plugin's call. A background read (autoReload) keeps an idle session idle (UI-14).
 * `secrets` are the reply's fields that hold a secret: they are dropped before the reply is kept.
 */
export function pluginReadQuery(
  plugin: string,
  call: string,
  params: unknown,
  options: { background?: boolean; secrets?: readonly string[] } = {},
) {
  const secrets = options.secrets ?? [];
  return queryOptions({
    queryKey:
      secrets.length === 0
        ? pluginReadKey(plugin, call, params)
        : ([...pluginReadKey(plugin, call, params), { secrets }] as const),
    queryFn: async ({ signal }) =>
      withoutSecrets(
        await pluginCall<unknown>(plugin, call, params, {
          signal,
          background: options.background === true,
        }),
        secrets,
      ),
  });
}

export function usePluginRead(
  plugin: string,
  call: string | undefined,
  params: unknown,
  options: {
    enabled?: boolean;
    /** Read again every this many milliseconds, as a background read. */
    refetchInterval?: number;
    /** Read again when the window gets focus (default true). */
    focus?: boolean;
    /** The reply's secret fields, never kept (UI-6). */
    secrets?: readonly string[];
  } = {},
) {
  return useQuery({
    ...pluginReadQuery(plugin, call ?? "", params, {
      background: options.refetchInterval !== undefined,
      secrets: options.secrets,
    }),
    enabled: call !== undefined && (options.enabled ?? true),
    ...(options.refetchInterval === undefined
      ? {}
      : { refetchInterval: options.refetchInterval }),
    refetchOnWindowFocus: options.focus ?? true,
  });
}

/**
 * The stored values of a form's secret fields, read once just before a save that leaves them as
 * they are: they go into that one request and are never kept (UI-6).
 */
export async function readStoredSecrets(
  plugin: string,
  call: string,
  params: unknown,
  secrets: readonly string[],
): Promise<Record<string, unknown>> {
  const reply = await pluginCall<unknown>(plugin, call, params);
  if (typeof reply !== "object" || reply === null || Array.isArray(reply)) {
    return {};
  }
  return Object.fromEntries(
    Object.entries(reply).filter(([name]) => secrets.includes(name)),
  );
}

/** Drop every read of the plugin, so the page shows what is stored after a write. */
export const invalidatePluginReads = (
  queryClient: QueryClient,
  plugin: string,
) => queryClient.invalidateQueries({ queryKey: [ROOT, "call", plugin] });

export interface PluginWrite {
  plugin: string;
  call: string;
  params: unknown;
}

/**
 * A write of a plugin's call, made from an explicit action only (UI-4). Never retried (UI-14). After
 * it succeeds the plugin's reads are read again; OMV's pending changes follow centrally (query.ts).
 */
export function usePluginWrite() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ plugin, call, params }: PluginWrite) =>
      pluginCall<unknown>(plugin, call, params),
    onSettled: (_data, _error, { plugin }) =>
      invalidatePluginReads(queryClient, plugin),
  });
}

/**
 * Start a plugin's background task (a taskDialog action) and follow it with the task helper. The
 * handle stays in the transport and the registry (UI-5); the page gets the registry's id.
 */
export function startPluginTask(
  label: string,
  { plugin, call, params }: PluginWrite,
  registry: TaskRegistry = taskRegistry,
): number {
  return registry.start(label, async () => {
    const handle = await pluginCall<unknown>(plugin, call, params);
    if (typeof handle !== "string") {
      throw new Error("The task did not start.");
    }
    return handle;
  });
}
