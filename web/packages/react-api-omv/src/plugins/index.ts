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
import { execGetOutput } from "../generated/omv/exec/exec.ts";
import {
  FIRST_DELAY,
  nextDelay,
  realWait,
  taskRegistry,
  type TaskRegistry,
} from "../tasks/registry.ts";
import {
  forgetPluginIndex,
  loadPluginIndex,
  pluginCall,
  pluginTaskReply,
} from "../transport/plugins.ts";

export {
  itemMakesContractCall,
  pageMakesContractCall,
  PLUGIN_INDEX_PATH,
  PluginCallRefused,
  type PluginCallRefusal,
} from "../transport/plugins.ts";

// The graph pictures of a plugin's graph page and of Performance statistics: the transport alone
// builds their address (UI-10).
export {
  GRAPH_PERIODS,
  graphImageAddress,
  type GraphPeriod,
} from "../transport/graphs.ts";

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
 * A read that the plugin runs as a background task (a table's `task: true` list, OMV's
 * requestTask): the call starts it, the task's output is followed with Exec.getOutput as a
 * background read until it ends, and that output is the reply. The handle stays in the transport
 * and here (UI-5).
 */
async function readByTask(
  plugin: string,
  call: string,
  params: unknown,
  signal: AbortSignal,
): Promise<unknown> {
  const handle = await pluginCall<unknown>(plugin, call, params, {
    signal,
    background: true,
  });
  if (typeof handle !== "string") {
    throw new Error("The list did not start.");
  }
  let pos = 0;
  let output = "";
  let delay = FIRST_DELAY;
  for (;;) {
    await realWait(delay, signal);
    const reply = await execGetOutput(
      { filename: handle, pos },
      { background: true },
      signal,
    );
    output += reply.output;
    pos = reply.pos;
    if (!reply.running && !reply.pendingOutput) {
      return pluginTaskReply(plugin, call, output);
    }
    delay = nextDelay(delay, reply.output !== "", reply.pendingOutput);
  }
}

/**
 * One read of a plugin's call. A background read (autoReload) keeps an idle session idle (UI-14).
 * `secrets` are the reply's fields that hold a secret: they are dropped before the reply is kept.
 * `task`: the call starts a background task whose output is the reply.
 */
export function pluginReadQuery(
  plugin: string,
  call: string,
  params: unknown,
  options: {
    background?: boolean;
    secrets?: readonly string[];
    task?: boolean;
  } = {},
) {
  const secrets = options.secrets ?? [];
  return queryOptions({
    queryKey:
      secrets.length === 0
        ? pluginReadKey(plugin, call, params)
        : ([...pluginReadKey(plugin, call, params), { secrets }] as const),
    queryFn: async ({ signal }) =>
      withoutSecrets(
        options.task === true
          ? await readByTask(plugin, call, params, signal)
          : await pluginCall<unknown>(plugin, call, params, {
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
    /** The call runs as a background task whose output is the reply. */
    task?: boolean;
  } = {},
) {
  return useQuery({
    ...pluginReadQuery(plugin, call ?? "", params, {
      background: options.refetchInterval !== undefined,
      secrets: options.secrets,
      task: options.task,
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
 * Start a plugin's background task from a page and follow it. The task-starting call is made first,
 * so a refusal rejects here, where the page can show it beside what was asked; once it started,
 * the registry follows it, and the plugin's pages are read again when it ends, whatever the outcome:
 * a pull or a run changes what the page lists. The handle stays here and in the registry (UI-5);
 * the page gets the registry's id.
 */
export function useStartPluginTask(registry: TaskRegistry = taskRegistry) {
  const queryClient = useQueryClient();
  return async (label: string, write: PluginWrite): Promise<number> => {
    const handle = await pluginCall<unknown>(
      write.plugin,
      write.call,
      write.params,
    );
    if (typeof handle !== "string") {
      throw new Error("The task did not start.");
    }
    const id = registry.start(label, () => Promise.resolve(handle));
    const off = registry.onSettled((task) => {
      if (task.id === id) {
        off();
        void invalidatePluginReads(queryClient, write.plugin);
      }
    });
    return id;
  };
}
