// SPDX-License-Identifier: GPL-3.0-or-later
// rpc.php for the browser test, answered in the browser by Playwright's route interception with the
// contract's examples. The production build carries no mock (UI-11): the replies never come from the
// bundle. Like OMV (A3, A10), everything outside Session answers 401 until a sign-in succeeds, and any
// other call while a second factor is awaited discards the pending sign-in.
import {
  CONTRACT_EXAMPLES,
  DEFAULT_EXAMPLE,
} from "@atrium-ui/react-api-omv/examples";
import type { Page, Request, Route } from "@playwright/test";
import { graphPicture } from "../../src/mocks/graphPictures.ts";
import {
  isPluginCall,
  newPluginMockState,
  pluginAnswer,
  pluginIndexOf,
} from "../../src/mocks/pluginScenarios.ts";

type OperationId = keyof typeof CONTRACT_EXAMPLES;
type ExampleOf<Op extends OperationId> = keyof (typeof CONTRACT_EXAMPLES)[Op] &
  string;

/** How Session.login answers: signed in at once, or a second factor first. */
export type LoginExample = Extract<
  ExampleOf<"sessionLogin">,
  "authenticated" | "authenticatedUser" | "challengeRequired"
>;

interface Reply {
  status: number;
  body: unknown;
}

/** OMV's reply to a call without a session (A3, A8). */
const NOT_SIGNED_IN = { code: 0, message: "Session not authenticated." };
/** OMV's reply to a method it does not know. */
const UNKNOWN_METHOD = {
  code: 0,
  message: "The method does not exist for the RPC service.",
};
/** Every error carries a trace, as OMV's do; the transport must drop it (UI-9). */
const TRACE = "#0 mock trace for the browser test";

/** The handle the contract's apply example returns; the undo example returns another. */
const APPLY_HANDLE = CONTRACT_EXAMPLES.configApplyChangesBg.applied.value;
/** The handle the contract's disk-health example returns. */
const SMART_HANDLE = CONTRACT_EXAMPLES.smartGetListBg.smartDevices.value;
/** The handle the contract's scheduled-task run example returns. */
const CRON_HANDLE = CONTRACT_EXAMPLES.cronExecute.started.value;
/** The handle the contract's "Redraw graphs" example returns. */
const RRD_HANDLE = CONTRACT_EXAMPLES.rrdGenerate.started.value;

/** The captured logs answer as captured; another stock log is empty, as smartd was on the VM. */
const LOG_EXAMPLES: Readonly<
  Record<string, "syslog" | "updates" | "smbAudit">
> = {
  syslog: "syslog",
  apt_term: "updates",
  smbdaudit: "smbAudit",
};

const isOperationId = (value: string): value is OperationId =>
  Object.hasOwn(CONTRACT_EXAMPLES, value);

/**
 * `<service><Method>` in lower camel case: the contract's operationId rule (docs/04). A service that
 * starts with an acronym lowers all of it: SSH.get is `sshGet`, ShareMgmt.getList `shareMgmtGetList`.
 */
const operationIdOf = (service: string, method: string) =>
  `${service.replace(/^[A-Z]+(?![a-z])|^[A-Z]/, (head) => head.toLowerCase())}${method.charAt(0).toUpperCase()}${method.slice(1)}`;

/** The per-user store's device type a request names ("" when none). */
function deviceTypeOf(body: unknown): string {
  const params = (body as { params?: { devicetype?: unknown } }).params;
  return typeof params?.devicetype === "string" ? params.devicetype : "";
}

function exampleReply(operationId: OperationId, name: string): Reply {
  const examples: Readonly<
    Record<string, { status: number; value: unknown } | undefined>
  > = CONTRACT_EXAMPLES[operationId];
  const example = examples[name];
  if (!example) {
    throw new Error(`The contract has no example "${name}" for ${operationId}`);
  }
  return example.status === 200
    ? { status: 200, body: { response: example.value, error: null } }
    : errorReply(example.status, example.value);
}

function errorReply(status: number, error: unknown): Reply {
  const fields = typeof error === "object" && error !== null ? error : {};
  return {
    status,
    body: { response: null, error: { ...fields, trace: TRACE } },
  };
}

export class RpcMock {
  /** Every call, as `Service.method`, in order. */
  readonly calls: string[] = [];
  /** Every call with its parameters, in order: which disk a read was for. */
  readonly requests: { call: string; params: unknown }[] = [];
  /** Requests that broke the transport's rules (UI-10) or named a method the contract lacks. */
  readonly problems: string[] = [];
  private login: LoginExample = "authenticated";
  /** The role the last successful sign-in gave; System.getInformation answers as OMV does for it. */
  private role: "admin" | "user" = "admin";
  private signedIn = false;
  private pending = false;
  /**
   * OMV's per-user store (WebGui.setLocalStorageItem), by device type and key. OMV keeps it in a file
   * across sessions, so a reload reads back what was written, as on a real system.
   */
  private readonly store = new Map<string, Map<string, unknown>>();
  /** Configuration changes are saved and not applied; a finished apply or undo clears them. */
  private dirty = false;
  /**
   * The FTP, USB backup, ClamAV, Podman and Kubernetes plugins' backend
   * (src/mocks/pluginScenarios.ts), one per page, so every page has the mock's plugin index and its
   * plugin pages; a plugin write leaves changes pending.
   */
  private readonly plugins = newPluginMockState();

  /** The example Session.login answers with from now on. */
  loginWith(example: LoginExample): void {
    this.login = example;
  }

  /** Start with changes pending: System.getInformation and Config.isDirty say so until applied. */
  withPendingChanges(): void {
    this.dirty = true;
  }

  async install(page: Page, origin: string): Promise<void> {
    await page.route(`${origin}/rpc.php`, (route) => this.answer(route));
    // A graph's picture (UI-10): Rrd.getGraph only, as download.php serves it; here a plain PNG.
    await page.route(
      (url) =>
        url.origin === origin &&
        url.pathname === "/download.php" &&
        url.searchParams.get("service") === "Rrd" &&
        url.searchParams.get("method") === "getGraph",
      async (route) => {
        const url = new URL(route.request().url());
        const params = JSON.parse(url.searchParams.get("params") ?? "{}") as {
          kind?: string;
          period?: string;
        };
        const picture = await graphPicture(
          params.kind ?? "",
          params.period ?? "",
        );
        await route.fulfill({
          status: 200,
          contentType: "image/png",
          headers: { "Cache-Control": "no-store" },
          body: Buffer.from(
            picture instanceof Uint8Array
              ? picture
              : new Uint8Array(await picture.arrayBuffer()),
          ),
        });
      },
    );
    await page.route(`${origin}/ui/plugins/index.json`, (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(pluginIndexOf(this.plugins)),
      }),
    );
  }

  private async answer(route: Route): Promise<void> {
    const reply = this.replyTo(route.request());
    await route.fulfill({
      status: reply.status,
      contentType: "application/json",
      body: JSON.stringify(reply.body),
    });
  }

  private replyTo(request: Request): Reply {
    if (request.method() !== "POST") {
      this.problems.push(`rpc.php called with ${request.method()} (UI-10)`);
    }
    if (!request.headers()["content-type"]?.startsWith("application/json")) {
      this.problems.push("rpc.php called without a JSON body (UI-10)");
    }
    let body: unknown;
    try {
      body = request.postDataJSON();
    } catch {
      body = null;
    }
    const call: object = typeof body === "object" && body !== null ? body : {};
    const { service, method } =
      typeof body === "object" && body !== null
        ? (body as { service?: unknown; method?: unknown })
        : {};
    if (typeof service !== "string" || typeof method !== "string") {
      this.problems.push("rpc.php called without a service and method");
      return errorReply(400, { code: 0, message: "Invalid RPC request." });
    }
    this.calls.push(`${service}.${method}`);
    this.requests.push({
      call: `${service}.${method}`,
      params: (body as { params?: unknown }).params,
    });
    const params = (body as { params?: unknown }).params;
    if (isPluginCall(service, params, this.plugins)) {
      this.pending = false;
      if (!this.signedIn) {
        return errorReply(401, NOT_SIGNED_IN);
      }
      const answer = pluginAnswer(this.plugins, service, method, params);
      if (answer === undefined) {
        return errorReply(404, UNKNOWN_METHOD);
      }
      if (answer.status !== 200) {
        return errorReply(answer.status, {
          code: 0,
          message: (answer as { message: string }).message,
        });
      }
      if ("dirty" in answer && answer.dirty !== undefined) {
        this.dirty = true;
      }
      return {
        status: 200,
        body: { response: (answer as { value: unknown }).value, error: null },
      };
    }
    const operationId = operationIdOf(service, method);
    if (!isOperationId(operationId)) {
      this.problems.push(
        `${service}.${method} is not in the contract's examples`,
      );
      return errorReply(404, UNKNOWN_METHOD);
    }
    switch (operationId) {
      case "sessionLogin": {
        const reply = CONTRACT_EXAMPLES.sessionLogin[this.login].value;
        const outcome = reply.status;
        this.signedIn = outcome === "authenticated";
        this.role = "permissions" in reply ? reply.permissions.role : "user";
        this.pending = outcome === "challengeRequired";
        return exampleReply(operationId, this.login);
      }
      case "sessionVerify": {
        if (!this.pending) {
          return exampleReply(operationId, "noPendingLogin");
        }
        this.pending = false;
        this.signedIn = true;
        this.role =
          CONTRACT_EXAMPLES.sessionVerify.authenticated.value.permissions.role;
        return exampleReply(operationId, "authenticated");
      }
      case "sessionLogout":
        this.signedIn = false;
        this.pending = false;
        return exampleReply(operationId, DEFAULT_EXAMPLE[operationId]);
      default:
        this.pending = false;
        if (!this.signedIn) {
          return errorReply(401, NOT_SIGNED_IN);
        }
        return this.signedInReply(operationId, call);
    }
  }

  /** The pending-changes path: what is pending, and the last poll of an apply or undo task. */
  private signedInReply(operationId: OperationId, body: object): Reply {
    // No ZFS plugin here, as on a NAS without it: OMV knows no Zfs service (ZFS design 0.11). The
    // ZFS stories answer through the scenario route instead.
    if (operationId.startsWith("zfs")) {
      return errorReply(404, {
        code: 0,
        message: "RPC service 'Zfs' not found.",
      });
    }
    switch (operationId) {
      case "systemGetInformation":
        return exampleReply(
          operationId,
          this.role === "user"
            ? "user"
            : this.dirty
              ? "adminPendingChanges"
              : "admin",
        );
      // The one example folder matches a search for any of its words; anything else finds nothing.
      case "shareMgmtGetList": {
        const { params } = body as { params?: { search?: unknown } };
        const search = params?.search;
        const folder =
          CONTRACT_EXAMPLES.shareMgmtGetList.populated.value.data[0];
        return exampleReply(
          operationId,
          typeof search !== "string" ||
            JSON.stringify(folder).toLowerCase().includes(search.toLowerCase())
            ? "populated"
            : "searchNoMatch",
        );
      }
      // What was written to the per-user store, over the example's items.
      case "webGuiGetLocalStorageItems": {
        const kept = this.store.get(deviceTypeOf(body));
        const reply = exampleReply(operationId, DEFAULT_EXAMPLE[operationId]);
        if (kept === undefined || reply.status !== 200) {
          return reply;
        }
        const { response } = reply.body as { response: unknown };
        return {
          status: 200,
          body: {
            response: {
              ...(typeof response === "object" && response !== null
                ? response
                : {}),
              ...Object.fromEntries(kept),
            },
            error: null,
          },
        };
      }
      case "webGuiSetLocalStorageItem": {
        const { params } = body as {
          params?: { key?: unknown; value?: unknown };
        };
        if (typeof params?.key === "string") {
          const type = deviceTypeOf(body);
          const kept = this.store.get(type) ?? new Map<string, unknown>();
          kept.set(params.key, params.value);
          this.store.set(type, kept);
        }
        return exampleReply(operationId, DEFAULT_EXAMPLE[operationId]);
      }
      // Saving the SSH settings leaves ssh and avahi pending on OMV (Phase 1), so the band appears.
      case "sshSet":
        this.dirty = true;
        return exampleReply(operationId, DEFAULT_EXAMPLE[operationId]);
      case "configIsDirty":
        return exampleReply(operationId, this.dirty ? "dirty" : "clean");
      case "logFileGetList": {
        const { params } = body as { params?: { id?: unknown } };
        const id = typeof params?.id === "string" ? params.id : "";
        return exampleReply(
          operationId,
          Object.hasOwn(LOG_EXAMPLES, id)
            ? (LOG_EXAMPLES[id] ?? "empty")
            : "empty",
        );
      }
      case "execGetOutput": {
        const { params } = body as { params?: { filename?: unknown } };
        if (params?.filename === SMART_HANDLE) {
          return exampleReply(operationId, "smartDevicesFinished");
        }
        if (params?.filename === CRON_HANDLE) {
          return exampleReply(operationId, "cronRunFinished");
        }
        if (params?.filename === RRD_HANDLE) {
          return exampleReply(operationId, "rrdGenerateFinished");
        }
        this.dirty = false;
        return exampleReply(
          operationId,
          params?.filename === APPLY_HANDLE
            ? "appliedFinished"
            : "revertedFinished",
        );
      }
      default:
        return exampleReply(operationId, DEFAULT_EXAMPLE[operationId]);
    }
  }
}
