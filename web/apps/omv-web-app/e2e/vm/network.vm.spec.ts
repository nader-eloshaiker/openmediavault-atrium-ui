// SPDX-License-Identifier: GPL-3.0-or-later
// The network slice on the test VM (phase 5 network design 18.2). The port names are the VM's own,
// read when the file starts: this page's port (the one holding the address the page was opened at)
// carries this page and SSH and is NEVER changed here; the extra ports are the other Ethernet ports
// with no settings and in no bond, on another network with its own DHCP server (tools/vm-provision
// gives the VM two). Each journey saves through the pages, applies from the band and reads the real
// result back:
// - read only: the Interfaces page shows this page's port with "This page uses it" and the connection
//   line in its Known form; the General page shows the name;
// - the first extra port set up with DHCP (its row then shows an address), its packet size changed, a
//   VLAN added on it and removed, its LED blinked for 5 seconds (or, on a port that has no LED to
//   blink, as a virtual one, the dialog saying so in OMV's words), its settings removed (back to "Not
//   set up here");
// - a bond of the two extra ports (Active-backup (failover), main port the first), its page listing
//   both ports, then removed;
// - the first extra port's settings removed and the removal undone from the band: 10.4's line in the
//   Undo confirmation and the forced apply of the queued jobs and the network; then removed for good;
// - the firewall: Allow TCP 22, then this page's port and the other web port (80 and 443) at the top,
//   Block everything else, applied, the page still loads; then every rule deleted and applied;
// - the proxy: a web proxy at a documentation address with a user and password, applied, "Password:
//   Set" on reopening; then off, the stored password removed, the address cleared, applied;
// - the name: a test name (the page is opened by address, so not affected), applied, shown in the top
//   bar; then the name it had, applied;
// - this page's own port moved through the change flow: skipped unless ATRIUM_UI_VM_NETWORK_MOVE=yes,
//   and run by hand last (design 18.2 #5).
//
// It refuses to start (beforeAll fails, and nothing is changed or cleaned) unless nothing is pending,
// the connection line names this page's port, no bond, VLAN or bridge of this test exists, no firewall
// rule exists (IPv4 or IPv6) and no proxy is set. A journey that needs an extra port the VM does not
// have is skipped and says so. Whatever
// happens, afterAll puts the VM back through the same pages: pending changes undone, the VLAN, the
// bond and the two ports' settings removed, every firewall rule deleted, the proxy off and empty, the
// name as it was, all applied. Host names, addresses and passwords come from the VM or are made for the
// run, and are never printed: comparisons with them report only whether they matched.
import type { Browser, Locator, Page, Response } from "@playwright/test";
import { randomBytes } from "node:crypto";
import copy from "../../src/locales/en/common.json" with { type: "json" };
import { expectDashboard } from "../support/shell.ts";
import { openBandConfirmation } from "./support/pendingBand.ts";
import { expect, staySignedIn, target, test } from "./support/vmFixtures.ts";
import type { Account, VmTarget } from "./support/vmTarget.ts";

test.skip(
  target === null,
  "No VM env file ($ATRIUM_UI_ENV); the VM suite is skipped.",
);

const BOND = "bond0";
const VLAN_ID = "10";

/** The VM's ports, read from the VM when the file starts (beforeAll). */
interface Ports {
  /** The port this page and SSH use: never changed here. */
  page: string;
  /** The other Ethernet ports, with no settings and in no bond, by name. */
  extra: readonly string[];
}

let ports: Ports | null = null;

function known(): Ports {
  if (ports === null) {
    throw new Error("The VM's ports were not read.");
  }
  return ports;
}

/** This page's port. */
const pagePort = () => known().page;
/** The `n`th extra port (0 or 1); a journey checks `needsExtraPorts` first. */
function extraPort(n: 0 | 1): string {
  const name = known().extra[n];
  if (name === undefined) {
    throw new Error("The VM has too few extra ports.");
  }
  return name;
}
const firstPort = () => extraPort(0);
const secondPort = () => extraPort(1);
const vlanOf = (port: string) => `${port}.${VLAN_ID}`;

/** Skip a journey the VM's extra ports cannot carry, saying why. */
function needsExtraPorts(count: 1 | 2) {
  test.skip(
    (ports?.extra.length ?? 0) < count,
    `The VM has fewer than ${String(count)} Ethernet port(s) without settings besides this page's (tools/vm-provision adds two).`,
  );
}

/** An address, as the page's origin may be opened at. */
const IPV4 = /^\d{1,3}(?:\.\d{1,3}){3}$/;
/** A packet size the extra port takes. */
const MTU = "1400";
/** A documentation address for the proxy; nothing answers there. */
const PROXY_HOST = "192.0.2.1";
const PROXY_PORT = "3128";
const PROXY_USER = "webui-test";
/** A name for the NAS during the name journey. */
const TEST_NAME = "nas-webui-test";

const SLOW = { timeout: 60_000 };
const APPLY = { timeout: 240_000 };

const escapeRegExp = (text: string) =>
  text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** A name that starts with `text`, as typed: "Active-backup (failover)" holds parentheses. */
const startsWith = (text: string) => new RegExp(`^${escapeRegExp(text)}`);

/** A sentence with names inside it, each optionally isolated (FSI and PDI) as the pages show them. */
const sentence = (text: string) =>
  new RegExp(
    `^${escapeRegExp(text)
      .replace(/\\\{\\\{(\w+)\\\}\\\}/g, "\\u2068?.+?\\u2069?")
      .replace(/<(\w+)><\/\1>/g, "\\u2068?.+?\\u2069?")}$`,
  );

function field(value: unknown, key: string): unknown {
  return typeof value === "object" && value !== null
    ? Reflect.get(value, key)
    : undefined;
}

const callOf = (body: unknown) =>
  `${String(field(body, "service"))}.${String(field(body, "method"))}`;

/** The reads whose last reply the test keeps. Passwords are dropped before a reply is kept. */
const KEPT = new Set([
  "System.getInformation",
  "Network.getGeneralSettings",
  "Network.getInterfaceList",
  "Network.enumerateDevicesList",
  "Network.getProxy",
  "Iptables.getRules",
  "Iptables.getRules6",
]);

const withoutPasswords = (value: unknown): unknown =>
  typeof value === "object" && value !== null && !Array.isArray(value)
    ? Object.fromEntries(
        Object.entries(value).filter(([key]) => !/password|psk/i.test(key)),
      )
    : value;

/** The calls of the blink's background task: the start and the reads of its output. */
const BLINK_TASK = new Set([
  "Network.identify",
  "Exec.getOutput",
  "Exec.isRunning",
]);

interface Watch {
  /** Every call, in order, by name. */
  calls: string[];
  /** The parameters of each Config.applyChangesBg, in order (modules and force only). */
  applies: unknown[];
  replies: Map<string, unknown>;
  /** The calls rpc.php answered with a 5xx error, by name, in order. */
  failed: string[];
}

/** The calls the page makes and the last reply of each kept read. Nothing here is ever printed. */
function watch(page: Page): Watch {
  const seen: Watch = {
    calls: [],
    applies: [],
    replies: new Map(),
    failed: [],
  };
  page.on("request", (request) => {
    if (!request.url().endsWith("/rpc.php")) {
      return;
    }
    let body: unknown;
    try {
      body = request.postDataJSON();
    } catch {
      return;
    }
    const name = callOf(body);
    seen.calls.push(name);
    if (name === "Config.applyChangesBg") {
      const params = field(body, "params");
      seen.applies.push({
        modules: field(params, "modules"),
        force: field(params, "force"),
      });
    }
  });
  page.on("response", async (response: Response) => {
    if (response.url().endsWith("/rpc.php") && response.status() >= 500) {
      try {
        seen.failed.push(callOf(response.request().postDataJSON()));
      } catch {
        seen.failed.push("(not an RPC call)");
      }
      return;
    }
    if (!response.url().endsWith("/rpc.php") || response.status() !== 200) {
      return;
    }
    let name: string;
    try {
      name = callOf(response.request().postDataJSON());
    } catch {
      return;
    }
    if (!KEPT.has(name)) {
      return;
    }
    try {
      const envelope: unknown = await response.json();
      seen.replies.set(name, withoutPasswords(field(envelope, "response")));
    } catch {
      // The page went away before the body arrived.
    }
  });
  return seen;
}

/** The last reply of a kept read, once the page has made it. */
async function reply(seen: Watch, name: string): Promise<unknown> {
  await expect
    .poll(() => seen.replies.has(name), { message: `a reply to ${name}` })
    .toBe(true);
  return seen.replies.get(name);
}

const rows = (value: unknown): unknown[] => {
  const data = field(value, "data");
  return Array.isArray(data) ? data : Array.isArray(value) ? value : [];
};

const devicenames = (value: unknown): string[] =>
  rows(value).map((row) => String(field(row, "devicename")));

const pendingModules = (info: unknown): string[] => {
  const dirty = field(info, "dirtyModules");
  return Array.isArray(dirty)
    ? dirty.map(String)
    : typeof dirty === "object" && dirty !== null
      ? Object.keys(dirty)
      : [];
};

async function signIn(page: Page, account: Account) {
  await page.goto("/ui/");
  await page.getByLabel(copy.signIn.username).fill(account.username);
  await page
    .getByLabel(copy.signIn.password, { exact: true })
    .fill(account.password);
  await page.getByRole("button", { name: copy.signIn.submit }).click();
  await expectDashboard(page);
}

/** A page of its own, for beforeAll and afterAll (the test fixtures are not available there). */
async function openPage(browser: Browser, vm: VmTarget) {
  const context = await browser.newContext({
    baseURL: vm.origin,
    ignoreHTTPSErrors: vm.origin.startsWith("https:"),
  });
  const page = await context.newPage();
  // The test fixture's person at the screen, here too: the clean-up waits on several applies.
  await staySignedIn(page);
  return { page, close: () => context.close() };
}

// ---- The band ------------------------------------------------------------------------------------------

const band = (page: Page) =>
  page.getByRole("region", { name: copy.pending.label });

/**
 * Apply what is pending through the band's ordinary confirmation, and wait until the band has gone.
 * The band shrinks to the top bar's pill on a scrolled page; the helper opens it as a person would. A
 * typed confirmation means the network check sees a risk to this page: the test stops there rather
 * than type it.
 */
async function applyPending(page: Page) {
  await expect(band(page)).toBeVisible(SLOW);
  const { dialog, confirm } = await openBandConfirmation(page, "Apply");
  await expect(dialog.getByText(copy.netApply.checking)).toHaveCount(0, SLOW);
  await expect(dialog.getByRole("textbox")).toHaveCount(0);
  // The confirm stays disabled when the network check cannot answer: fail on it, do not wait.
  await expect(confirm).toBeEnabled(SLOW);
  await confirm.click();
  await expect(band(page)).toHaveCount(0, APPLY);
}

// ---- Interfaces ----------------------------------------------------------------------------------------

/**
 * The connection line (0.4): the sentence in the first status of the page's main region, which also
 * holds the connection's state and how many ports have a link.
 */
const connectionLine = (page: Page) =>
  page
    .getByRole("main")
    .getByRole("status")
    .first()
    .getByText(/^This page uses /);

const table = (page: Page) =>
  page.getByRole("region", { name: copy.interfaces.title }).getByRole("table");

/** An interface's row on the Interfaces page, by the link that leads to its page. */
const rowOf = (page: Page, name: string) =>
  table(page)
    .getByRole("row")
    .filter({ has: page.getByRole("link", { name, exact: true }) })
    .first();

async function openInterfaces(page: Page) {
  await page.goto("/ui/network/interfaces");
  await expect(rowOf(page, pagePort())).toBeVisible(SLOW);
}

/** Set up a port with the classic defaults (DHCP for IPv4), saved to the band. */
async function setUpPort(page: Page, port: string) {
  await openInterfaces(page);
  await page.getByRole("button", { name: copy.interfaces.add.label }).click();
  await page.getByRole("menuitem", { name: copy.interfaces.add.port }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: copy.ifaceForm.titleNew }),
  ).toBeVisible(SLOW);
  // The free ports as choice rows (redesign-network 5).
  await page
    .getByRole("radiogroup", { name: copy.ifaceForm.port })
    .getByRole("radio", { name: new RegExp(`^${port}`) })
    .click();
  const dhcp = page
    .getByRole("group", { name: copy.ifaceForm.ipv4.label })
    .getByRole("radio", { name: copy.ifaceForm.ipv4.dhcp });
  if (!(await dhcp.isChecked())) {
    await dhcp.click();
  }
  // Another interface than this page's: Not affected (VM fact 22 #2).
  await expect(page.getByText("This page keeps working.")).toBeVisible();
  // The action bar of Add an interface: "Add <port>" (redesign-network 5).
  await page.getByRole("button", { name: /^Add / }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: copy.interfaces.title }),
  ).toBeVisible(SLOW);
}

/** Remove an interface's settings from its page, through the destructive confirmation. */
async function removeSettings(page: Page, name: string) {
  await page.goto(`/ui/network/interfaces/${name}`);
  const section = page.getByRole("region", { name: copy.ifaceDelete.section });
  await section.getByRole("button", { name: copy.ifaceDelete.open }).click();
  const dialog = page.getByRole("alertdialog");
  await expect(dialog.getByRole("heading")).toHaveText(
    sentence(copy.ifaceDelete.title),
  );
  await dialog
    .getByRole("button", { name: copy.ifaceDelete.confirm, exact: true })
    .click();
  await expect(
    page.getByText(sentence(copy.ifaceDelete.done)).first(),
  ).toBeVisible(SLOW);
}

/** The port's IPv4 cell shows an address in use (a DHCP lease can take a moment: read again). */
async function expectAddress(page: Page, name: string) {
  const ipv4 = rowOf(page, name).getByRole("cell").nth(2);
  await expect(async () => {
    await page.reload();
    await expect(ipv4).toContainText(/\d+\.\d+\.\d+\.\d+\/\d+/, {
      timeout: 5_000,
    });
  }).toPass(SLOW);
}

// ---- Firewall ------------------------------------------------------------------------------------------

const rulesTable = (page: Page) =>
  page.getByRole("table", { name: copy.firewall.title });
/** The rules the list shows that are not deleted in the draft. */
const ruleRows = (page: Page) =>
  rulesTable(page).locator(
    '[data-slot="firewall-rule-row"]:not([data-deleted])',
  );

async function openFirewall(page: Page) {
  await page.goto("/ui/network/firewall");
  await expect(
    page.getByRole("heading", { level: 1, name: copy.firewall.title }),
  ).toBeVisible();
  await expect(
    rulesTable(page).or(page.getByText(copy.firewall.empty)),
  ).toBeVisible(SLOW);
}

/** The port list's entry for `port`, or "Another port or range…" with the port typed. */
async function choosePort(page: Page, dialog: Locator, port: number) {
  await dialog.getByRole("combobox", { name: copy.fwRule.port }).click();
  await expect(page.getByRole("listbox")).toBeVisible();
  const known = page.getByRole("option", {
    name: new RegExp(`^${String(port)} \\(`),
  });
  if ((await known.count()) > 0) {
    await known.click();
    return;
  }
  await page.getByRole("option", { name: copy.fwRule.otherPort }).click();
  await dialog
    .getByRole("textbox", { name: copy.fwRule.portField })
    .fill(String(port));
}

/**
 * Save the page's draft from its save bar (redesign-network 2.4): to the band, or through the change
 * flow when the bar asks for the review.
 */
/**
 * Save the firewall's draft. A change that touches this page goes through the change flow, which
 * applies it ("applied"); any other goes to the band ("saved"), to be applied from there.
 */
async function saveDraft(page: Page): Promise<"applied" | "saved"> {
  const save = page
    .getByRole("region", { name: copy.services.save.region })
    .getByRole("button", {
      name: /^(Save the change|Save \d+ changes|Review the change…)$/,
    });
  await expect(save).toBeVisible(SLOW);
  if ((await save.textContent())?.trim() === copy.netChange.review) {
    await save.click();
    await throughFirewallFlow(page);
    return "applied";
  }
  await save.click();
  await expect(page.getByText(copy.firewall.saved).first()).toBeVisible(SLOW);
  return "saved";
}

/** Add "Allow TCP to `port` from any address", at the top or at the end, and save it. */
async function allowPort(page: Page, port: number, atTop: boolean) {
  await page.getByRole("button", { name: copy.firewall.add }).first().click();
  const dialog = page.getByRole("dialog", { name: copy.fwRule.titleNew });
  await dialog
    .getByRole("radio", { name: copy.firewall.action.accept })
    .click();
  await choosePort(page, dialog, port);
  if (atTop) {
    await dialog
      .getByRole("combobox", { name: copy.fwRule.where.label })
      .click();
    await page.getByRole("option", { name: copy.fwRule.where.top }).click();
  }
  await dialog.getByRole("button", { name: copy.fwRule.add }).click();
  await expect(dialog).toHaveCount(0);
  await saveDraft(page);
}

/**
 * The change flow for a firewall change: other pending changes applied first when it asks (R1), then
 * firewall typed, saved and applied, and the new rules kept.
 */
async function throughFirewallFlow(page: Page) {
  const others = page.getByRole("button", { name: copy.netChange.applyOthers });
  const typed = page.getByRole("textbox", {
    name: copy.netChange.typeFirewall,
  });
  await expect(others.or(typed)).toBeVisible(SLOW);
  if (await others.isVisible()) {
    await others.click();
  }
  await typed.fill("firewall", APPLY);
  await page.getByRole("button", { name: copy.netChange.confirm }).click();
  await page.getByRole("button", { name: copy.netChange.keep }).click(APPLY);
}

/** The number of IPv4 rules, once the list (or its empty state) is shown. */
async function ruleCount(page: Page): Promise<number> {
  await expect(
    rulesTable(page).or(page.getByText(copy.firewall.empty)),
  ).toBeVisible(SLOW);
  return (await rulesTable(page).isVisible())
    ? await ruleRows(page).count()
    : 0;
}

/**
 * Delete every rule of the IPv4 list in one draft, from the bottom, save it (through the review when
 * the bar asks for one), then apply what went to the band.
 */
async function deleteEveryRule(page: Page) {
  await openFirewall(page);
  const count = await ruleCount(page);
  for (let n = count; n > 0; n -= 1) {
    await page
      .getByRole("button", { name: `Delete rule ${String(n)}` })
      .click();
  }
  if (count > 0) {
    // A saved draft is on the band once the save answers: wait for it rather than look once.
    if ((await saveDraft(page)) === "saved") {
      await applyPending(page);
    }
    await expect.poll(() => ruleCount(page), SLOW).toBe(0);
  }
  if (await band(page).isVisible()) {
    await applyPending(page);
  }
}

// ---- Proxy ---------------------------------------------------------------------------------------------

/** A proxy's card by its heading, exactly: "HTTP" is also the start of "HTTPS". */
const proxyCard = (page: Page, kind: string) =>
  page
    .locator("[data-proxy]")
    .filter({ has: page.getByRole("heading", { name: kind, exact: true }) });

const proxyBar = (page: Page) =>
  page.getByRole("region", { name: copy.services.save.region });

/** In the save bar: remove every stored password the save asks for (redesign-network 8). */
async function removeStoredPasswords(page: Page) {
  const removes = proxyBar(page).getByRole("button", {
    name: /^Remove the .+ proxy password$/,
  });
  for (let n = await removes.count(); n > 0; n -= 1) {
    await removes.first().click();
  }
}

/** Save from the page's save bar, to the band. */
async function saveProxy(page: Page) {
  await proxyBar(page)
    .getByRole("button", { name: /^(Save the change|Save \d+ changes)$/ })
    .click();
  await expect(page.getByText(copy.proxy.saved).first()).toBeVisible(SLOW);
}

async function openProxy(page: Page) {
  await page.goto("/ui/network/proxy");
  await expect(
    proxyCard(page, copy.proxy.http).getByRole("switch"),
  ).toBeVisible(SLOW);
}

// ---- What the VM had -----------------------------------------------------------------------------------

interface Before {
  hostname: string;
  domainname: string;
  /** The proxy as read, passwords dropped. */
  proxy: unknown;
}

let before: Before | null = null;

/**
 * The VM's ports from its replies: this page's port is the Ethernet port holding the address the page
 * was opened at ("" when it was opened by name); the extra ports are the other Ethernet ports with no
 * stored settings, not in a bond, in name order.
 */
function portsOf(devices: unknown, stored: unknown, host: string): Ports {
  const ethernet = rows(devices).filter(
    (row) => field(row, "type") === "ethernet",
  );
  const holder = IPV4.test(host)
    ? ethernet.find((row) => field(row, "address") === host)
    : undefined;
  if (IPV4.test(host) && holder === undefined) {
    throw new Error(
      "No Ethernet port holds the address the page was opened at.",
    );
  }
  const page = holder === undefined ? "" : String(field(holder, "devicename"));
  const set = new Set(devicenames(stored));
  const enslaved = new Set(
    rows(stored).flatMap((row) => {
      const slaves = field(row, "slaves");
      return Array.isArray(slaves) ? slaves.map(String) : [];
    }),
  );
  const extra = ethernet
    .map((row) => String(field(row, "devicename")))
    .filter((name) => name !== page && !set.has(name) && !enslaved.has(name))
    .sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
  return { page, extra };
}

/** Read the VM's state through the pages; refuse when it is not the state this test starts from. */
async function readPreconditions(page: Page, vm: VmTarget): Promise<Before> {
  const seen = watch(page);
  await page.goto("/ui/network/interfaces");
  await expect(connectionLine(page)).toHaveText(
    sentence(copy.network.connection.known),
    SLOW,
  );
  const info = await reply(seen, "System.getInformation");
  expect(pendingModules(info), "nothing is pending").toEqual([]);
  ports = portsOf(
    await reply(seen, "Network.enumerateDevicesList"),
    await reply(seen, "Network.getInterfaceList"),
    new URL(vm.origin).hostname,
  );
  if (ports.page === "") {
    // Opened by name: this page's port is the one the connection line names.
    const row = table(page)
      .getByRole("row")
      .filter({ hasText: copy.interfaces.thisPage })
      .first();
    ports = {
      ...ports,
      page: ((await row.getByRole("link").first().textContent()) ?? "").trim(),
    };
  }
  await expect(connectionLine(page)).toContainText(pagePort());
  const ours = [BOND, ...ports.extra.map(vlanOf), ...ports.extra];
  const stored = devicenames(await reply(seen, "Network.getInterfaceList"));
  expect(
    stored.filter((name) => ours.includes(name) || /^(bond|br)\d+$/.test(name)),
    "no bond, VLAN or bridge of this test",
  ).toEqual([]);

  await openFirewall(page);
  const rules4 = await reply(seen, "Iptables.getRules");
  // The IPv6 list is read when its tab is opened.
  await page.getByRole("button", { name: copy.firewall.tab.ipv6 }).click();
  const rules6 = await reply(seen, "Iptables.getRules6");
  expect(rows(rules4).length + rows(rules6).length, "no firewall rule").toBe(0);

  await openProxy(page);
  const proxy = await reply(seen, "Network.getProxy");
  for (const kind of ["http", "https", "ftp"]) {
    expect(
      field(proxy, `${kind}enable`) === false &&
        field(proxy, `${kind}host`) === "",
      `the ${kind} proxy is off and empty`,
    ).toBe(true);
  }

  await page.goto("/ui/network/general");
  const general = await reply(seen, "Network.getGeneralSettings");
  const hostname = field(general, "hostname");
  const domainname = field(general, "domainname");
  if (typeof hostname !== "string" || typeof domainname !== "string") {
    throw new Error("The name of the NAS could not be read.");
  }
  return { hostname, domainname, proxy };
}

/**
 * Put the VM back as it was, through the pages; each step is tried on its own so one failure does
 * not leave the rest undone. Returns the steps that failed, by name only.
 */
async function restore(page: Page, was: Before): Promise<string[]> {
  const failed: string[] = [];
  const step = async (name: string, run: () => Promise<void>) => {
    try {
      await run();
    } catch {
      failed.push(name);
    }
  };
  const seen = watch(page);

  await step("undo what is pending", async () => {
    await page.goto("/ui/network/interfaces");
    await expect(rowOf(page, pagePort())).toBeVisible(SLOW);
    if (!(await band(page).isVisible())) {
      return;
    }
    await (await openBandConfirmation(page, "Undo")).confirm.click();
    // A removal this page did not see: 10.4's line offers the forced apply; one it saw runs it.
    const queued = page.getByRole("button", {
      name: copy.netApply.applyQueued,
    });
    await expect(async () => {
      if (await queued.isVisible()) {
        await queued.click();
      }
      await expect(band(page)).toHaveCount(0, { timeout: 5_000 });
    }).toPass(APPLY);
  });

  await step("remove the interfaces of this test", async () => {
    await page.goto("/ui/network/interfaces");
    await expect(rowOf(page, pagePort())).toBeVisible(SLOW);
    const stored = devicenames(await reply(seen, "Network.getInterfaceList"));
    // VLANs first, then the bond, then the ports.
    const extra = known().extra.slice(0, 2);
    for (const name of [...extra.map(vlanOf), BOND, ...extra]) {
      if (stored.includes(name)) {
        await removeSettings(page, name);
      }
    }
    if (await band(page).isVisible()) {
      await applyPending(page);
    }
  });

  await step("delete the firewall rules", () => deleteEveryRule(page));

  await step("turn the proxy off", async () => {
    await openProxy(page);
    const proxy = await reply(seen, "Network.getProxy");
    const kinds = [
      ["http", copy.proxy.http],
      ["https", copy.proxy.https],
      ["ftp", copy.proxy.ftp],
    ] as const;
    let changed = false;
    for (const [kind, title] of kinds) {
      const card = proxyCard(page, title);
      const use = card.getByRole("switch");
      const wasHost = field(was.proxy, `${kind}host`);
      if (field(proxy, `${kind}host`) !== wasHost) {
        if (!(await use.isChecked())) {
          await use.click();
        }
        await card
          .getByRole("textbox", { name: copy.proxy.host })
          .fill(String(wasHost));
        await card
          .getByRole("textbox", { name: copy.proxy.user })
          .fill(String(field(was.proxy, `${kind}username`)));
        await card
          .getByRole("textbox", { name: copy.proxy.port })
          .fill(String(field(was.proxy, `${kind}port`)));
        changed = true;
      }
      if (await use.isChecked()) {
        await use.click();
        changed = true;
      }
    }
    if (changed) {
      await removeStoredPasswords(page);
      await saveProxy(page);
      await applyPending(page);
    }
  });

  await step("give the NAS its name back", async () => {
    await page.goto("/ui/network/general");
    const general = await reply(seen, "Network.getGeneralSettings");
    if (field(general, "hostname") === was.hostname) {
      return;
    }
    await page
      .getByRole("textbox", { name: copy.netGeneral.name, exact: true })
      .fill(was.hostname);
    // The page's one save bar (redesign-network 2.4): one change.
    await page
      .getByRole("region", { name: copy.services.save.region })
      .getByRole("button", { name: copy.services.save.save_one, exact: true })
      .click();
    await applyPending(page);
  });

  await step("apply what is left", async () => {
    await page.goto("/ui/network/interfaces");
    await expect(rowOf(page, pagePort())).toBeVisible(SLOW);
    if (await band(page).isVisible()) {
      await applyPending(page);
    }
  });
  return failed;
}

// ---- The journeys --------------------------------------------------------------------------------------

test.describe.serial("network on the VM", () => {
  test.beforeAll(async ({ browser, vm }) => {
    test.setTimeout(120_000);
    const { page, close } = await openPage(browser, vm);
    try {
      await signIn(page, vm.admin);
      before = await readPreconditions(page, vm);
    } finally {
      await close();
    }
  });

  test.afterAll(async ({ browser, vm }) => {
    // Only when the start was checked: a refused start changes nothing, and cleans nothing.
    if (before === null) {
      return;
    }
    test.setTimeout(900_000);
    const { page, close } = await openPage(browser, vm);
    try {
      await signIn(page, vm.admin);
      const failed = await restore(page, before);
      expect(failed, "the VM is back as it was").toEqual([]);
    } finally {
      await close();
    }
  });

  test("shows this page's port as its own, Known, and the NAS's name", async ({
    page,
    vm,
  }) => {
    const seen = watch(page);
    await signIn(page, vm.admin);
    await openInterfaces(page);
    await expect(rowOf(page, pagePort())).toContainText(
      copy.interfaces.thisPage,
    );
    await expect(connectionLine(page)).toHaveText(
      sentence(copy.network.connection.known),
    );
    for (const name of known().extra) {
      await expect(rowOf(page, name)).toContainText(
        copy.interfaces.how.notSetUp,
      );
    }

    await page.goto("/ui/network/general");
    const name = page.getByRole("textbox", {
      name: copy.netGeneral.name,
      exact: true,
    });
    await expect(name).not.toHaveValue("", SLOW);
    const general = await reply(seen, "Network.getGeneralSettings");
    expect(
      (await name.inputValue()) === field(general, "hostname"),
      "the field shows the stored name",
    ).toBe(true);
    // Read only: nothing was written.
    expect(
      seen.calls.filter((c) => /\.(set|delete|apply|revert)/.test(c)),
    ).toEqual([]);
  });

  // A port with no LED (a virtual one) cannot blink: OMV's background task fails, and its reply is a
  // 500, which the browser logs as a console error. The test lets that line through and checks below
  // that every failed reply is that task's, and only when the dialog says the port has no LED.
  test.describe("an extra port", () => {
    test.use({
      extraAllowances: {
        list: [
          {
            reason: "a blink on a port with no LED fails (checked in the test)",
            matches: (message, origin) =>
              message.location().url === `${origin}/rpc.php` &&
              message
                .text()
                .startsWith(
                  "Failed to load resource: the server responded with a status of 500",
                ),
          },
        ],
      },
    });

    test("sets up an extra port with DHCP, changes its packet size, adds and removes a VLAN, blinks it, removes its settings", async ({
      page,
      vm,
    }) => {
      needsExtraPorts(1);
      test.setTimeout(900_000);
      const port = firstPort();
      const vlan = vlanOf(port);
      const seen = watch(page);
      await signIn(page, vm.admin);

      // Set up with DHCP: after apply, its row shows the address the router gave.
      await setUpPort(page, port);
      await applyPending(page);
      await openInterfaces(page);
      await expect(rowOf(page, port)).toContainText(copy.interfaces.how.dhcp);
      await expectAddress(page, port);

      // The packet size.
      await page.goto(`/ui/network/interfaces/${port}`);
      // The settings are edited in place (redesign-network 4).
      await expect(page.getByRole("group", { name: "IPv4" })).toBeVisible(SLOW);
      await page.getByRole("button", { name: copy.ifaceForm.advanced }).click();
      await page.getByRole("radio", { name: copy.ifaceForm.mtu.other }).click();
      await page
        .getByRole("textbox", {
          name: startsWith(copy.ifaceForm.mtu.size),
        })
        .fill(MTU);
      await page
        .getByRole("region", { name: copy.services.save.region })
        .getByRole("button", { name: copy.services.save.save_one, exact: true })
        .click();
      await expect(
        page.getByText(sentence(copy.ifaceForm.saved)).first(),
      ).toBeVisible(SLOW);
      await applyPending(page);
      await page.goto(`/ui/network/interfaces/${port}`);
      // The Now line gives the MTU as a number under its own label.
      await expect(
        page.getByRole("region", { name: copy.iface.now }),
      ).toContainText(`${copy.iface.fact.mtu}${MTU}`, SLOW);

      // A VLAN on it: another interface than this page's, so not affected.
      await page.goto("/ui/network/interfaces/add/vlan");
      await page
        .getByRole("radiogroup", { name: "Runs on" })
        .getByRole("radio", { name: new RegExp(`^${port}\\b`) })
        .click();
      await page.getByRole("textbox", { name: "VLAN ID" }).fill(VLAN_ID);
      await expect(page.getByText(/^The NAS names it/)).toHaveText(
        sentence(`The NAS names it ${vlan}.`),
      );
      await page
        .getByRole("group", { name: copy.ifaceForm.ipv4.label })
        .getByRole("radio", { name: copy.ifaceForm.ipv4.dhcp })
        .click();
      await expect(page.getByText("This page keeps working.")).toBeVisible();
      await page.getByRole("button", { name: /^Add / }).click();
      await expect(
        page.getByRole("heading", { level: 1, name: copy.interfaces.title }),
      ).toBeVisible(SLOW);
      expect(seen.calls).toContain("Network.setVlanIface");
      await applyPending(page);
      await openInterfaces(page);
      await expect(rowOf(page, vlan)).toBeVisible(SLOW);
      await removeSettings(page, vlan);
      await applyPending(page);
      await openInterfaces(page);
      await expect(
        table(page).getByRole("link", { name: vlan, exact: true }),
      ).toHaveCount(0, SLOW);

      // Blink its light for 5 seconds.
      await page.goto(`/ui/network/interfaces/${port}`);
      await page.getByRole("button", { name: "Blink its LED…" }).click();
      const blink = page.getByRole("dialog");
      await blink
        .getByRole("radio", { name: "5 seconds", exact: true })
        .click();
      await blink.getByRole("button", { name: "Blink", exact: true }).click();
      // A port with an LED blinks it; one with none, such as a virtual port, cannot, and the dialog
      // says so with OMV's reason ("Operation not supported").
      const blinked = blink.getByText(copy.ifaceBlink.done);
      const cannot = blink.getByText(
        new RegExp(
          `^${escapeRegExp(copy.ifaceBlink.failed.split("<message>")[0] ?? "")}.*not supported`,
          "i",
        ),
      );
      await expect(blinked.or(cannot)).toBeVisible(SLOW);
      const ledBlinked = await blinked.isVisible();
      test.info().annotations.push({
        type: "LED",
        description: ledBlinked ? "blinked" : "the port has no LED to blink",
      });
      await blink.getByRole("button", { name: "Close" }).click();
      expect(seen.calls).toContain("Network.identify");
      expect(await page.content()).not.toContain("/tmp/bgstatus");

      // Remove its settings: back to Not set up here.
      await removeSettings(page, port);
      await applyPending(page);
      await openInterfaces(page);
      await expect(rowOf(page, port)).toContainText(
        copy.interfaces.how.notSetUp,
        SLOW,
      );

      // The console let a 500 through: only the blink's task may have failed, and only without an LED.
      expect(
        seen.failed.filter((name) => ledBlinked || !BLINK_TASK.has(name)),
        "no failed reply but a blink's on a port with no LED",
      ).toEqual([]);
    });
  });

  test("makes a bond of the two extra ports, shows both ports, and removes it", async ({
    page,
    vm,
  }) => {
    needsExtraPorts(2);
    test.setTimeout(600_000);
    const port = firstPort();
    const otherPort = secondPort();
    const seen = watch(page);
    await signIn(page, vm.admin);
    await page.goto("/ui/network/interfaces/add/bond");
    const members = page.getByRole("group", { name: "Ports in the bond" });
    await expect(
      members.getByRole("checkbox", {
        name: new RegExp(`^${pagePort()}\\b`),
      }),
    ).toHaveAttribute("aria-disabled", "true", SLOW);
    await members
      .getByRole("checkbox", { name: new RegExp(`^${port}\\b`) })
      .click();
    await members
      .getByRole("checkbox", { name: new RegExp(`^${otherPort}\\b`) })
      .click();
    await expect(page.getByText(/^The NAS names it/)).toHaveText(
      sentence(`The NAS names it ${BOND}.`),
    );
    await page
      .getByRole("radio", {
        name: startsWith(copy.iface.set.mode.backup),
      })
      .click();
    await page.getByRole("combobox", { name: "Primary port" }).click();
    await page.getByRole("option", { name: new RegExp(`^${port}$`) }).click();
    await page.getByRole("button", { name: /^Add / }).click();
    await expect(
      page.getByText("Saved. Apply the changes to use them.").first(),
    ).toBeVisible(SLOW);
    expect(seen.calls).toContain("Network.setBondIface");
    await applyPending(page);

    await page.goto(`/ui/network/interfaces/${BOND}`);
    const now = page.getByRole("region", { name: copy.iface.now });
    await expect(
      now.getByRole("link", { name: port, exact: true }),
    ).toBeVisible(SLOW);
    await expect(
      now.getByRole("link", { name: otherPort, exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("region", { name: copy.iface.settings, exact: true }),
    ).toContainText(copy.iface.set.mode.backup);

    await removeSettings(page, BOND);
    await expect(
      page.getByRole("heading", { level: 1, name: copy.interfaces.title }),
    ).toBeVisible(SLOW);
    await applyPending(page);
    await openInterfaces(page);
    await expect(
      table(page).getByRole("link", { name: BOND, exact: true }),
    ).toHaveCount(0, SLOW);
    await expect(rowOf(page, port)).toContainText(copy.interfaces.how.notSetUp);
    await expect(rowOf(page, otherPort)).toContainText(
      copy.interfaces.how.notSetUp,
    );
  });

  test("undoes the removal of an extra port's settings from the band: 10.4's line and the forced apply", async ({
    page,
    vm,
  }) => {
    needsExtraPorts(1);
    test.setTimeout(600_000);
    const port = firstPort();
    const seen = watch(page);
    await signIn(page, vm.admin);
    await setUpPort(page, port);
    await applyPending(page);

    await removeSettings(page, port);
    await expect(band(page)).toBeVisible(SLOW);
    const { dialog, confirm } = await openBandConfirmation(page, "Undo");
    await expect(dialog).toContainText(/A queued job still turns/);
    const applies = seen.applies.length;
    await confirm.click();
    // The queued jobs and the network are applied at once, forced (10.4).
    await expect
      .poll(() => seen.applies.length, { timeout: 60_000 })
      .toBeGreaterThan(applies);
    expect(seen.applies.at(-1)).toEqual({
      modules: ["task", "systemd-networkd"],
      force: true,
    });
    expect(seen.calls.lastIndexOf("Config.revertChangesBg")).toBeLessThan(
      seen.calls.lastIndexOf("Config.applyChangesBg"),
    );
    await expect(band(page)).toHaveCount(0, APPLY);
    await openInterfaces(page);
    await expect(rowOf(page, port)).toContainText(
      copy.interfaces.how.dhcp,
      SLOW,
    );

    // Then removed for good.
    await removeSettings(page, port);
    await applyPending(page);
    await openInterfaces(page);
    await expect(rowOf(page, port)).toContainText(
      copy.interfaces.how.notSetUp,
      SLOW,
    );
  });

  test("adds firewall rules, blocks everything else, still loads, and deletes every rule", async ({
    page,
    vm,
  }) => {
    test.setTimeout(900_000);
    const seen = watch(page);
    await signIn(page, vm.admin);
    await openFirewall(page);
    await expect(page.getByText(copy.firewall.empty)).toBeVisible();

    const pagePort = vm.origin.startsWith("https:") ? 443 : 80;
    const otherWebPort = pagePort === 443 ? 80 : 443;
    await allowPort(page, 22, false);
    await allowPort(page, otherWebPort, true);
    await allowPort(page, pagePort, true);
    await expect(ruleRows(page)).toHaveCount(3, SLOW);
    await expect(ruleRows(page).first()).toContainText(String(pagePort));
    await expect(page.getByText(copy.firewall.answer.letIn)).toBeVisible();

    await page.getByRole("button", { name: copy.firewall.blockRest }).click();
    const block = page.getByRole("alertdialog", {
      name: "Block all other incoming traffic",
    });
    await block.getByRole("button", { name: "Add the three rules" }).click();
    await expect(ruleRows(page)).toHaveCount(6, SLOW);
    if ((await saveDraft(page)) === "saved" || (await band(page).isVisible())) {
      await applyPending(page);
    }
    expect(seen.calls).toContain("Config.applyChangesBg");

    // The page still loads and reads, under the rules.
    await page.reload();
    await openFirewall(page);
    await expect(ruleRows(page)).toHaveCount(6, SLOW);
    await expect(page.getByText(copy.firewall.answer.letIn)).toBeVisible();

    await deleteEveryRule(page);
    await page.reload();
    await openFirewall(page);
    await expect(page.getByText(copy.firewall.empty)).toBeVisible(SLOW);
    const rules = await reply(seen, "Iptables.getRules");
    expect(rows(rules)).toHaveLength(0);
    // Nothing of the firewall is left pending for the next journey.
    await expect(band(page)).toHaveCount(0);
  });

  test("sets a web proxy with a password, shows it as set, then turns it off with the password removed", async ({
    page,
    vm,
  }) => {
    test.setTimeout(600_000);
    const password = `pw-${randomBytes(12).toString("base64url")}`;
    const seen = watch(page);
    await signIn(page, vm.admin);
    await openProxy(page);
    let http = proxyCard(page, copy.proxy.http);
    await http.getByRole("switch").click();
    await http.getByRole("textbox", { name: copy.proxy.host }).fill(PROXY_HOST);
    await http.getByRole("textbox", { name: copy.proxy.port }).fill(PROXY_PORT);
    await http.getByRole("textbox", { name: copy.proxy.user }).fill(PROXY_USER);
    await http.locator('input[type="password"]').fill(password);
    await saveProxy(page);
    expect(await page.content()).not.toContain(password);
    await applyPending(page);

    await openProxy(page);
    http = proxyCard(page, copy.proxy.http);
    await expect(http.getByText(copy.proxy.passwordSet)).toBeVisible(SLOW);
    await expect(http.getByRole("switch")).toBeChecked();
    await expect(
      http.getByRole("textbox", { name: copy.proxy.host }),
    ).toHaveValue(PROXY_HOST);
    expect(await page.content()).not.toContain(password);

    // Off: the address and user cleared, the port as it was, the stored password removed.
    await http.getByRole("textbox", { name: copy.proxy.host }).fill("");
    await http.getByRole("textbox", { name: copy.proxy.user }).fill("");
    await http
      .getByRole("textbox", { name: copy.proxy.port })
      .fill(String(field(before?.proxy, "httpport") ?? PROXY_PORT));
    await http.getByRole("switch").click();
    await removeStoredPasswords(page);
    await saveProxy(page);
    await applyPending(page);

    await openProxy(page);
    http = proxyCard(page, copy.proxy.http);
    await expect(http.getByRole("switch")).not.toBeChecked(SLOW);
    // Off: its fields stay in view, disabled and empty (slice 18, a switch only switches).
    const host = http.getByRole("textbox", { name: copy.proxy.host });
    await expect(host).toBeDisabled();
    await expect(host).toHaveValue("");
    const proxy = await reply(seen, "Network.getProxy");
    expect(field(proxy, "httpenable")).toBe(false);
    expect(field(proxy, "httphost")).toBe("");
  });

  test("changes the NAS's name, shows it in the top bar once applied, and changes it back", async ({
    page,
    vm,
  }) => {
    test.setTimeout(600_000);
    // Opened by address, a new name does not move this page (0.5); opened by name it would.
    test.skip(
      !/^[0-9.]+(:\d+)?$/.test(new URL(vm.origin).host),
      "The VM is opened by name: a new name would move this page.",
    );
    if (before === null) {
      throw new Error("The start was not checked.");
    }
    const was = before;
    await signIn(page, vm.admin);
    await page.goto("/ui/network/general");
    const name = page.getByRole("textbox", {
      name: copy.netGeneral.name,
      exact: true,
    });
    await expect(name).not.toHaveValue("", SLOW);
    await name.fill(TEST_NAME);
    // The page's one save bar (redesign-network 2.4): one change.
    await page
      .getByRole("region", { name: copy.services.save.region })
      .getByRole("button", { name: copy.services.save.save_one, exact: true })
      .click();
    await expect(
      page.getByText("Saved. Apply the changes to use them.").first(),
    ).toBeVisible(SLOW);
    await applyPending(page);
    await expect(page.getByRole("banner")).toContainText(TEST_NAME, SLOW);

    await page.goto("/ui/network/general");
    await expect(name).toHaveValue(TEST_NAME, SLOW);
    await name.fill(was.hostname);
    // The page's one save bar (redesign-network 2.4): one change.
    await page
      .getByRole("region", { name: copy.services.save.region })
      .getByRole("button", { name: copy.services.save.save_one, exact: true })
      .click();
    await applyPending(page);
    await expect(page.getByRole("banner")).not.toContainText(TEST_NAME, SLOW);
    expect((await name.inputValue()) === was.hostname, "the name is back").toBe(
      true,
    );
  });

  // Design 18.2 #5: this page's own port changed through the change flow, through the second adapter,
  // with the hypervisor's console ready, ending with a revert to the snapshot. The coordinator runs it
  // by hand, last; it never runs in this file's ordinary run.
  test("moves this page's own port through the change flow (by hand, design 18.2 #5)", () => {
    test.skip(
      process.env.ATRIUM_UI_VM_NETWORK_MOVE !== "yes",
      "Changes this page's own port, which carries SSH too: run by hand, last (design 18.2 #5).",
    );
    test.skip(
      true,
      "Not automated: follow design 18.2 #5 at the console, then revert the VM to its snapshot.",
    );
  });
});
