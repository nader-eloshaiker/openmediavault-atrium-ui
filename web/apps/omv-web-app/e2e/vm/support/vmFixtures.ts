// SPDX-License-Identifier: GPL-3.0-or-later
// The VM browser test's fixtures. The app is the build deployed on the test VM, served by the VM's
// nginx through the plugin's snippet (whose policy enforces Trusted Types, UI-1), and talks to the VM's
// real rpc.php. Nothing rewrites a reply: the page gets exactly what nginx sends.
// - `vm` (per worker): the target and its accounts (vmTarget.ts).
// - `rpcLog` (per test, automatic): which `Service.method` the page called, in order, and the replies
//   of a few reads the test compares with the screen. Parameters are never kept: they carry
//   passwords and codes.
// - `observed` (per test, automatic): the shared violation observer (../../support/observer.ts),
//   with only the console errors listed in VM_ALLOWANCES let through.
// - `staySignedIn` (per test, automatic, an option): a person at the screen. OMV ends a session some
//   minutes after the last call it counted, and a RAID's synchronisation or rebuild is watched with
//   background calls only (UI-14), so the idle warning opens in the middle of a long wait; the person
//   presses "Stay signed in", as a reader would. The idle warning's own test turns it off.
// - `storageState`: the browser starts as one that has seen the dashboard's first visit, as in the
//   mocked suite (../../support/fixtures.ts). Each test gets a new browser, so without it every
//   sign-in lands on the welcome, whose h1 is the host name and not "Dashboard".
import { test as base, expect, type Page } from "@playwright/test";
import copy from "../../../src/locales/en/common.json" with { type: "json" };
import {
  COOP_IGNORED_OVER_HTTP,
  expectNothingObserved,
  observe,
  RPC_401,
  RPC_404_NO_PLUGIN,
  type ConsoleAllowance,
  type Observed,
} from "../../support/observer.ts";
import { readVmTarget, type VmTarget } from "./vmTarget.ts";

/** The target, or null without an env file; read once, when the suite loads. */
export const target: VmTarget | null = readVmTarget();

/**
 * The console errors a real backend legitimately causes; nothing else is let through.
 * - RPC_401: signed out, the load-time probe (System.getInformation and UserMgmt.getUserByContext)
 *   gets 401 "Session not authenticated." (A3), which Chromium logs as a failed resource.
 * - COOP_IGNORED_OVER_HTTP: the VM is reached over plain HTTP (above).
 * - RPC_404_NO_PLUGIN: OMV answers 404 for the service of a plugin that is not installed, and the
 *   shell asks whether the ZFS and RAID plugins are (a VM restored to a snapshot without them). The
 *   console line cannot say which call it was, so `rpcLog` records the calls answered 404, and the
 *   test fails when one of them is not a call of those plugins (PLUGIN_SERVICES).
 */
export const VM_ALLOWANCES: readonly ConsoleAllowance[] = [
  RPC_401,
  COOP_IGNORED_OVER_HTTP,
  RPC_404_NO_PLUGIN,
];

/** The services of the plugins the shell may ask about when they are not installed. */
export const PLUGIN_SERVICES: ReadonlySet<string> = new Set(["Zfs", "MdMgmt"]);

/** True when a call answered 404 is the "not installed" answer of a plugin the shell asks about. */
export function isPluginProbe(name: string): boolean {
  return PLUGIN_SERVICES.has(name.split(".")[0] ?? "");
}

/** The reads whose replies the test keeps, to compare with what the page shows. */
const KEPT_REPLIES = new Set([
  "System.getInformation",
  "UserMgmt.getUserByContext",
  "WebGui.getAutoLogoutSettings",
  "SSH.get",
]);

function callName(body: unknown): string {
  if (typeof body === "object" && body !== null) {
    const service: unknown = Reflect.get(body, "service");
    const method: unknown = Reflect.get(body, "method");
    if (typeof service === "string" && typeof method === "string") {
      return `${service}.${method}`;
    }
  }
  return "(not an RPC call)";
}

/** The calls the page made to rpc.php, by name, and the kept replies. */
export class RpcLog {
  readonly calls: string[] = [];
  /** The calls rpc.php answered with 404, by name. */
  readonly notFound: string[] = [];
  readonly #replies = new Map<string, unknown>();

  attach(page: Page, origin: string): void {
    const endpoint = `${origin}/rpc.php`;
    page.on("request", (request) => {
      if (request.url() === endpoint) {
        this.calls.push(callName(request.postDataJSON()));
      }
    });
    page.on("response", async (response) => {
      if (response.url() === endpoint && response.status() === 404) {
        this.notFound.push(callName(response.request().postDataJSON()));
        return;
      }
      if (response.url() !== endpoint || response.status() !== 200) {
        return;
      }
      const name = callName(response.request().postDataJSON());
      if (!KEPT_REPLIES.has(name)) {
        return;
      }
      try {
        const envelope: unknown = await response.json();
        if (typeof envelope === "object" && envelope !== null) {
          this.#replies.set(name, Reflect.get(envelope, "response"));
        }
      } catch {
        // The page was closed before the body arrived: the test that needed it fails on `reply`.
      }
    });
  }

  /** The last reply of a kept read, once it has arrived. */
  async reply(name: string): Promise<unknown> {
    await expect
      .poll(() => this.#replies.has(name), { message: `a reply to ${name}` })
      .toBe(true);
    return this.#replies.get(name);
  }

  /** The calls made after the first call named `from`, up to and not including the first `to`. */
  between(from: string, to: string): string[] {
    const start = this.calls.indexOf(from);
    const end = this.calls.indexOf(to, start + 1);
    if (start < 0 || end < 0) {
      throw new Error(`${from} then ${to} were not both called.`);
    }
    return this.calls.slice(start + 1, end);
  }
}

/** Press "Stay signed in" whenever the idle warning opens on `page`, as a person at the screen would. */
export async function staySignedIn(page: Page): Promise<void> {
  const warning = page.getByRole("dialog", { name: copy.idle.title });
  await page.addLocatorHandler(
    warning,
    async () => {
      await warning.getByRole("button", { name: copy.idle.stay }).click();
    },
    { noWaitAfter: true },
  );
}

interface WorkerFixtures {
  vm: VmTarget;
}

interface TestFixtures {
  rpcLog: RpcLog;
  observed: Observed;
  /**
   * Console errors a spec expects on top of VM_ALLOWANCES, each with its reason (`test.use`). Chromium
   * logs a 4xx or 5xx reply without saying which method it answered, so a spec that allows one also
   * checks the replies themselves (the disks pages: the RAID plugin's 404, the "no settings" 500).
   * The list is wrapped in an object: Playwright reads an array whose second item is an object as a
   * `[value, options]` tuple, so a bare list of two allowances would reach the fixture as its first.
   */
  extraAllowances: { readonly list: readonly ConsoleAllowance[] };
  /** Whether a person answers the idle warning (`staySignedIn`); on by default. */
  staySignedIn: boolean;
}

export const test = base.extend<TestFixtures, WorkerFixtures>({
  // What the welcome's preference store writes once it has been seen (src/stores/useWelcomeStore.ts,
  // WELCOME_STORAGE_KEY), set before the page loads.
  storageState: async ({ vm }, provide) => {
    await provide({
      cookies: [],
      origins: [
        {
          origin: vm.origin,
          localStorage: [
            {
              name: "atrium-ui.seen.dashboard-welcome",
              value: JSON.stringify({ state: { seen: true }, version: 1 }),
            },
          ],
        },
      ],
    });
  },

  vm: [
    async ({ browserName: _browser }, provide) => {
      if (target === null) {
        throw new Error("The VM suite runs only with an env file.");
      }
      await provide(target);
    },
    { scope: "worker" },
  ],

  rpcLog: [
    async ({ page, vm }, provide) => {
      const log = new RpcLog();
      log.attach(page, vm.origin);
      await provide(log);
    },
    { auto: true },
  ],

  extraAllowances: [{ list: [] }, { option: true }],

  staySignedIn: [true, { option: true }],

  page: async ({ page, staySignedIn: stay }, provide) => {
    if (stay) {
      await staySignedIn(page);
    }
    await provide(page);
  },

  observed: [
    async ({ page, vm, extraAllowances, rpcLog }, provide) => {
      const observed = await observe(page, vm.origin, [
        ...VM_ALLOWANCES,
        ...extraAllowances.list,
      ]);
      await provide(observed);
      expectNothingObserved(observed);
      expect
        .soft(
          rpcLog.notFound.filter((name) => !isPluginProbe(name)),
          "calls answered 404 that are not a plugin's probe",
        )
        .toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };
