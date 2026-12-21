// SPDX-License-Identifier: GPL-3.0-or-later
// A plugin's Page setup (plugin contracts, section 8.1): the one read, and the two writes of Atrium
// UI's own AtriumUi service. A write that the tool takes answers the new page setup, which replaces
// the read at once, and the tool has written the plugin index again: every page that shows plugin
// pages or their menu entries reads it again. A refusal changes nothing and comes back in words.
import {
  getAtriumUiGetPageSetupQueryKey,
  useAtriumUiGetPageSetup,
  useAtriumUiResetPageSetupCorrections,
  useAtriumUiSetPageSetupCorrections,
  type PageSetup,
  type PageSetupDocument,
  type PageSetupSaveResult,
} from "@atrium-ui/react-api-omv/generated";
import { reloadPluginIndex } from "@atrium-ui/react-api-omv/plugins";
import { useQueryClient } from "@tanstack/react-query";
import { withoutEmpty } from "../plugins/pageSetupModel.ts";

export function usePageSetupRead(pkg: string, enabled: boolean) {
  return useAtriumUiGetPageSetup(
    { package: pkg },
    { query: { enabled, retry: false } },
  );
}

export function usePageSetupWrites(pkg: string) {
  const queryClient = useQueryClient();
  const set = useAtriumUiSetPageSetupCorrections();
  const reset = useAtriumUiResetPageSetupCorrections();
  const key = getAtriumUiGetPageSetupQueryKey({ package: pkg });

  const took = async (view: PageSetup) => {
    queryClient.setQueryData(key, view);
    await reloadPluginIndex(queryClient).catch(() => undefined);
  };

  /** Send a page setup as the corrections; the tool keeps only what differs. */
  const save = async (doc: PageSetupDocument): Promise<PageSetupSaveResult> => {
    const result = await set.mutateAsync({
      data: { package: pkg, corrections: withoutEmpty(doc) },
    });
    if (result.saved && result.pageSetup !== undefined) {
      await took(result.pageSetup);
    }
    return result;
  };

  /** Remove the corrections: the plugin's own setup applies again. */
  const resetAll = async (): Promise<void> => {
    const result = await reset.mutateAsync({ data: { package: pkg } });
    await took(result.pageSetup);
  };

  return {
    save,
    reset: resetAll,
    saving: set.isPending,
    resetting: reset.isPending,
  };
}
