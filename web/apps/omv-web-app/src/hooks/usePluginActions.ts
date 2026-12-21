// SPDX-License-Identifier: GPL-3.0-or-later
// What a plugin's action does (plugin contracts, section 3, "Actions"): go to another of its pages,
// send one of its calls, or start one of its background tasks and show the task's output. Every call
// goes by the plugin's id and the index's call key; the transport checks it against the index before
// anything is sent. Only an explicit press runs one (UI-4); a write leaves its changes pending, and
// the banner follows centrally. A request that gives a text to copy (successCopyToClipboard) shows
// it in the page's copy dialog once OMV answered.
import type {
  PluginIndexExecute,
  PluginIndexLink,
} from "@atrium-ui/react-api-omv/generated";
import {
  usePluginWrite,
  useStartPluginTask,
} from "@atrium-ui/react-api-omv/plugins";
import { useNavigate } from "@tanstack/react-router";
import { use } from "react";
import { linkTarget, type PluginPlace } from "../plugins/pluginIndex.ts";
import { paramsOf, textOf, type TemplateScope } from "../plugins/template.ts";
import { ShowTaskContext } from "../shell/taskDialog.ts";
import { useShowCopyText } from "./pluginCopyText.ts";

export function usePluginActions(place: PluginPlace) {
  const navigate = useNavigate();
  const write = usePluginWrite();
  const startTask = useStartPluginTask();
  const showTask = use(ShowTaskContext);
  const showCopyText = useShowCopyText();
  const plugin = place.plugin.id;

  /** Go where the link leads, when it leads to a page here; otherwise stay. */
  const follow = (link: PluginIndexLink | undefined, scope: TemplateScope) => {
    const target = linkTarget(place.plugin, link, { ...place.scope, ...scope });
    if (target === null) {
      return false;
    }
    if (target.kind === "dashboard") {
      void navigate({ to: "/" });
    } else if (target.item === undefined) {
      void navigate({
        to: "/add-ons/$plugin/$page",
        params: { plugin, page: target.page },
        search: target.query,
      });
    } else {
      void navigate({
        to: "/add-ons/$plugin/$page/$item",
        params: { plugin, page: target.page, item: target.item },
        search: target.query,
      });
    }
    return true;
  };

  /**
   * Run the action on the scope (a row with `_selected`, or the form's values). A request resolves
   * once OMV answered and rejects with its error; a task resolves once it started, and the page is
   * read again once it ends. `params`, when given, are the request's parameters as the caller built
   * them (a dialog sends its fields' values); otherwise they are the request's own, filled in.
   */
  const run = async (
    execute: PluginIndexExecute,
    scope: TemplateScope,
    params?: Readonly<Record<string, unknown>>,
  ): Promise<void> => {
    const full = { ...place.scope, ...scope };
    if (execute.type === "link") {
      follow(execute.to, full);
      return;
    }
    const request = execute.request;
    const call = {
      plugin,
      call: request.call,
      params: params ?? paramsOf(request.params, full),
    };
    if (execute.type === "task" || request.task === true) {
      const title =
        execute.type === "task"
          ? textOf(execute.title, full)
          : textOf(request.progressMessage, full);
      const id = await startTask(title || place.pageName, call);
      showTask(id);
      return;
    }
    const answer = await write.mutateAsync(call);
    if (request.copy !== undefined) {
      showCopyText({
        page: place.pageName || place.pluginName,
        text: textOf(request.copy, { ...full, _response: answer }),
      });
    }
    if (request.then !== undefined) {
      follow(request.then, full);
    }
  };

  return { run, follow, pending: write.isPending };
}
