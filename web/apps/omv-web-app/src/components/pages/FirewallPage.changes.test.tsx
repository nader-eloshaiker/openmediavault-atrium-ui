// SPDX-License-Identifier: GPL-3.0-or-later
// Changing the firewall (phase 5 network design 11.4, 11.6, 11.7, 11.8; redesign-network 7) through
// the whole app on the network mock's stories, every write held to the contract. Every change goes
// into one draft counted by the page's save bar, and nothing is written until Save: a rule added at
// the end (setRule -1) and at the top (setRules), a refused draft with "Allow this page first", a
// draft that may cut this page through the change flow in a dialog, Block everything else, moves that
// keep focus, the re-read before saving, deletions struck through with Undo, and the leave
// confirmation.
import { screen, waitFor, within } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import {
  checkLine,
  firewall,
  LONG,
  ruleRows,
} from "../../test/firewallPage.ts";
import {
  holdNetworkWritesToContract,
  networkStateOf,
} from "../../test/networkAnswers.ts";
import { seenCalls } from "../../test/server.ts";

const paramsOf = (call: string) =>
  seenCalls.filter((c) => c.call === call).map((c) => c.params);
const wroteRules = () =>
  seenCalls.some((c) => c.call.startsWith("Iptables.set"));

/** The page's one save bar (redesign-network 2.4). */
const bar = () => screen.getByRole("region", { name: "Changes not saved" });
const saveButton = () =>
  within(bar()).getByRole("button", {
    name: /^(Save the change|Save \d+ changes|Review the change…)$/u,
  });

async function addDialog(user: UserEvent) {
  await user.click(
    (
      await screen.findAllByRole("button", { name: "Add a rule" }, LONG)
    )[0] as HTMLElement,
  );
  return screen.findByRole("dialog", { name: "Add a firewall rule" }, LONG);
}

async function choosePort(user: UserEvent, dialog: HTMLElement, name: string) {
  await user.click(within(dialog).getByRole("combobox", { name: "Port" }));
  await user.click(await screen.findByRole("option", { name }));
}

async function rejectPage(user: UserEvent, network?: string) {
  const dialog = await addDialog(user);
  await user.click(within(dialog).getByRole("radio", { name: "Reject" }));
  await choosePort(user, dialog, "80 (this web interface)");
  if (network !== undefined) {
    await user.click(within(dialog).getByRole("radio", { name: "A network" }));
    await user.type(
      within(dialog).getByRole("textbox", { name: "Network" }),
      network,
    );
  }
  return dialog;
}

describe("adding a rule (11.4)", () => {
  it("at the end: Then is required, the rule goes into the draft, and Save writes setRule with rulenum -1", async () => {
    const { user, mock } = await firewall("firewallNone");
    holdNetworkWritesToContract(mock);
    const dialog = await addDialog(user);
    // None preselected (D10).
    expect(
      within(dialog).getByRole("radio", { name: "Accept" }),
    ).not.toBeChecked();
    await user.click(
      within(dialog).getByRole("button", { name: "Add to the list" }),
    );
    expect(
      await within(dialog).findByText("Choose an action."),
    ).toBeInTheDocument();
    await user.click(within(dialog).getByRole("radio", { name: "Accept" }));
    await choosePort(user, dialog, "873 (Rsync server)");
    await user.click(
      within(dialog).getByRole("button", { name: "Add to the list" }),
    );
    // In the draft, marked New, and nothing written yet.
    const rows = await ruleRows();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toHaveTextContent("New");
    expect(bar()).toHaveTextContent("1 change not saved");
    expect(bar()).toHaveTextContent("1 rule added.");
    expect(wroteRules()).toBe(false);
    await user.click(saveButton());
    await screen.findByText("Saved. Apply the changes to use them.", {}, LONG);
    expect(paramsOf("Iptables.setRule")).toEqual([
      expect.objectContaining({
        rulenum: -1,
        family: "inet",
        chain: "INPUT",
        action: "ACCEPT",
        protocol: "tcp",
        dport: "873",
        source: "",
      }),
    ]);
    const ipv4 = networkStateOf(mock).config.rules.filter(
      (rule) => rule.family === "inet",
    );
    expect(ipv4.at(-1)).toMatchObject({ dport: "873", action: "ACCEPT" });
    await waitFor(
      () =>
        expect(
          screen.queryByRole("region", { name: "Changes not saved" }),
        ).toBeNull(),
      LONG,
    );
    expect(await screen.findByText("Not applied", {}, LONG)).toBeVisible();
  }, 30_000);

  it("refuses a draft that blocks this page for every computer; Allow this page first puts an Accept at the top", async () => {
    const { user } = await firewall("firewallNone");
    const dialog = await rejectPage(user);
    expect(
      within(dialog).getByText(
        "These rules block this page for every computer.",
      ),
    ).toBeInTheDocument();
    await user.click(
      within(dialog).getByRole("button", { name: "Add to the list" }),
    );
    expect(bar()).toHaveAttribute("data-refused", "true");
    expect(bar()).toHaveTextContent(
      "These rules block this page for every computer.",
    );
    expect(
      within(bar()).getByRole("button", { name: "Save the change" }),
    ).toHaveAttribute("aria-disabled", "true");
    expect(await checkLine()).toHaveTextContent("Blocked for every computer");
    await user.click(
      within(bar()).getByRole("button", { name: "Allow this page first" }),
    );
    const rows = await ruleRows();
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveTextContent("Accept");
    expect(rows[0]).toHaveTextContent("192.0.2.0/24");
    expect(bar()).not.toHaveAttribute("data-refused");
    expect(wroteRules()).toBe(false);
  });

  it("a draft that may cut this page goes through the review in a dialog; Back keeps the draft", async () => {
    const { user, mock } = await firewall("firewallNone");
    holdNetworkWritesToContract(mock);
    const dialog = await rejectPage(user, "203.0.113.0/24");
    expect(dialog).toHaveTextContent(
      "These rules block this page for 203.0.113.0/24 (256 addresses).",
    );
    await user.click(
      within(dialog).getByRole("button", { name: "Add to the list" }),
    );
    await user.click(saveButton());
    const review = await screen.findByRole(
      "dialog",
      { name: "Review the change" },
      LONG,
    );
    expect(
      within(review).getByRole("heading", {
        name: "Review the change to the firewall rules",
      }),
    ).toBeInTheDocument();
    expect(review).toHaveTextContent("Type firewall to confirm");
    expect(review).toHaveTextContent("Rule 1");
    await user.click(within(review).getByRole("button", { name: "Back" }));
    expect(await ruleRows()).toHaveLength(1);
    expect(wroteRules()).toBe(false);
    await user.click(saveButton());
    await user.type(
      await screen.findByRole(
        "textbox",
        { name: /Type firewall to confirm/u },
        LONG,
      ),
      "firewall",
    );
    await user.click(screen.getByRole("button", { name: "Save and apply" }));
    await waitFor(
      () =>
        expect(paramsOf("Iptables.setRule")).toEqual([
          expect.objectContaining({
            rulenum: -1,
            action: "REJECT",
            dport: "80",
            source: "203.0.113.0/24",
          }),
        ]),
      LONG,
    );
  }, 30_000);

  it("on the IPv6 list, at the top, writes the IPv6 list whole", async () => {
    const { user, mock } = await firewall("firewallSome");
    holdNetworkWritesToContract(mock);
    await ruleRows();
    await user.click(screen.getByRole("button", { name: "IPv6" }));
    await waitFor(async () => expect(await ruleRows()).toHaveLength(2), LONG);
    const dialog = await addDialog(user);
    await user.click(within(dialog).getByRole("radio", { name: "Accept" }));
    await user.click(
      within(dialog).getByRole("radio", { name: "One address" }),
    );
    await user.type(
      within(dialog).getByRole("textbox", { name: "Address" }),
      "2001:db8::20",
    );
    await user.click(
      within(dialog).getByRole("combobox", { name: "Position" }),
    );
    await user.click(await screen.findByRole("option", { name: "At the top" }));
    await user.click(
      within(dialog).getByRole("button", { name: "Add to the list" }),
    );
    await user.click(saveButton());
    await screen.findByText("Saved. Apply the changes to use them.", {}, LONG);
    const [list] = paramsOf("Iptables.setRules6") as {
      family: string;
      source: string;
      rulenum: number;
    }[][];
    expect(list?.map((r) => [r.rulenum, r.family, r.source])).toEqual([
      [0, "inet6", "2001:db8::20"],
      [1, "inet6", "2001:db8::/32"],
      [2, "inet6", "2001:db8::7"],
    ]);
  }, 30_000);

  it("checks the address against the list's family", async () => {
    const { user } = await firewall("firewallNone");
    const dialog = await addDialog(user);
    await user.click(within(dialog).getByRole("radio", { name: "Accept" }));
    await user.click(
      within(dialog).getByRole("radio", { name: "One address" }),
    );
    await user.type(
      within(dialog).getByRole("textbox", { name: "Address" }),
      "2001:db8::1",
    );
    await user.click(
      within(dialog).getByRole("button", { name: "Add to the list" }),
    );
    expect(
      await within(dialog).findByText(
        "Write an IPv4 address, a network such as 192.0.2.0/24, or a range.",
      ),
    ).toBeInTheDocument();
  });
});

describe("Block everything else (11.6)", () => {
  it("says nothing above accepts this page; Accept this page fills the dialog; the three rules join the draft", async () => {
    const { user } = await firewall("firewallNone");
    await user.click(
      await screen.findByRole(
        "button",
        { name: "Block everything else…" },
        LONG,
      ),
    );
    let block = await screen.findByRole(
      "alertdialog",
      { name: "Block all other incoming traffic" },
      LONG,
    );
    expect(
      within(block).getByText(
        "No rule above accepts this page. Accept it first.",
      ),
    ).toBeInTheDocument();
    await user.click(
      within(block).getByRole("button", {
        name: /^Accept this page for\s*192\.0\.2\.0\/24\s*…$/u,
      }),
    );
    const dialog = await screen.findByRole(
      "dialog",
      { name: "Add a firewall rule" },
      LONG,
    );
    expect(within(dialog).getByRole("radio", { name: "Accept" })).toBeChecked();
    expect(
      within(dialog).getByRole("textbox", { name: "Network" }),
    ).toHaveValue("192.0.2.0/24");
    expect(
      within(dialog).getByRole("combobox", { name: "Port" }),
    ).toHaveTextContent("80 (this web interface)");
    expect(
      within(dialog).getByRole("combobox", { name: "Position" }),
    ).toHaveTextContent("At the top");
    await user.click(
      within(dialog).getByRole("button", { name: "Add to the list" }),
    );
    await user.click(
      await screen.findByRole(
        "button",
        { name: "Block everything else…" },
        LONG,
      ),
    );
    block = await screen.findByRole(
      "alertdialog",
      { name: "Block all other incoming traffic" },
      LONG,
    );
    expect(block).toHaveTextContent(
      "This computer is one if it is on 192.0.2.0/24.",
    );
    await user.click(
      within(block).getByRole("button", { name: "Add the three rules" }),
    );
    expect(await ruleRows()).toHaveLength(4);
    expect(bar()).toHaveTextContent("4 rules added.");
    expect(saveButton()).toHaveAccessibleName("Review the change…");
    expect(
      screen.queryByRole("button", { name: "Block everything else…" }),
    ).toBeNull();
    expect(wroteRules()).toBe(false);
  }, 30_000);
});

describe("order (11.7)", () => {
  it("moves keep focus and are marked; Save writes the whole list", async () => {
    const { user, mock } = await firewall("firewallMany");
    holdNetworkWritesToContract(mock);
    await ruleRows();
    await checkLine();
    const up = screen.getByRole("button", { name: "Move rule 2 up" });
    up.focus();
    await user.keyboard("{Enter}");
    await waitFor(() =>
      expect(document.activeElement).toHaveAccessibleName("Move rule 1 up"),
    );
    expect(screen.getByText("Rule moved to position 1.")).toBeInTheDocument();
    expect(bar()).toHaveTextContent("1 rule moved.");
    const rows = await ruleRows();
    expect(rows[0]).toHaveTextContent("Rule 2");
    expect(rows[0]).toHaveTextContent("Moved");
    await user.click(saveButton());
    // findByText fails when the toast never appears; the toast may be re-rendered just after.
    await screen.findByText(
      "Saved. Apply the changes to use them.",
      {},
      // 200 rules re-read, checked and written: slow when the whole suite runs at once.
      { timeout: 45_000 },
    );
    const [request] = paramsOf("Iptables.setRules") as {
      rulenum: number;
      comment: string;
    }[][];
    expect(request?.slice(0, 2).map((r) => [r.rulenum, r.comment])).toEqual([
      [0, "Rule 2"],
      [1, "Rule 1"],
    ]);
  }, 90_000);

  it("Discard puts the stored order back", async () => {
    const { user } = await firewall("firewallMany");
    await ruleRows();
    await user.click(screen.getByRole("button", { name: "Move rule 1 down" }));
    await user.click(within(bar()).getByRole("button", { name: "Discard" }));
    expect((await ruleRows())[0]).toHaveTextContent("Rule 1");
    expect(
      screen.queryByRole("region", { name: "Changes not saved" }),
    ).toBeNull();
  }, 30_000);

  it("re-reads before saving: when the rules changed meanwhile, nothing is written", async () => {
    const { user, mock } = await firewall("firewallMany");
    await ruleRows();
    await user.click(screen.getByRole("button", { name: "Move rule 1 down" }));
    const state = networkStateOf(mock);
    const first = state.config.rules[0];
    if (first === undefined) {
      throw new Error("no rule");
    }
    state.config.rules[0] = { ...first, comment: "Changed elsewhere" };
    await user.click(saveButton());
    expect(
      await screen.findByText(
        "The rules changed since you opened them. Check them and try again.",
        {},
        LONG,
      ),
    ).toBeInTheDocument();
    expect(paramsOf("Iptables.setRules")).toEqual([]);
  }, 30_000);

  it("leaving with a draft asks first", async () => {
    const { user } = await firewall("firewallMany");
    await ruleRows();
    await user.click(screen.getByRole("button", { name: "Move rule 1 down" }));
    await user.click(screen.getByRole("link", { name: "Dashboard" }));
    expect(
      await screen.findByRole("alertdialog", { name: "Leave without saving?" }),
    ).toBeInTheDocument();
  }, 30_000);
});

describe("deleting a rule (11.8)", () => {
  it("strikes the rule through in its place, with Undo; the draft may cut this page", async () => {
    const { user } = await firewall("firewallSome");
    await ruleRows();
    await user.click(screen.getByRole("button", { name: "Delete rule 2" }));
    const rows = await ruleRows();
    expect(rows).toHaveLength(4);
    expect(rows[1]).toHaveTextContent("Deleted:");
    expect(rows[1]).toHaveTextContent("Incoming, TCP to port 445 (SMB)");
    expect(rows[2]).toHaveTextContent("2");
    expect(bar()).toHaveTextContent("Rule 2 deleted.");
    expect(saveButton()).toHaveAccessibleName("Review the change…");
    await user.click(
      within(rows[1] as HTMLElement).getByRole("button", {
        name: "Undo deleting rule 2",
      }),
    );
    expect(
      screen.queryByRole("region", { name: "Changes not saved" }),
    ).toBeNull();
    expect(wroteRules()).toBe(false);
  }, 30_000);

  it("saves a deletion as deleteRule when the page is not affected", async () => {
    const { user, mock } = await firewall("firewallMany");
    holdNetworkWritesToContract(mock);
    await ruleRows();
    await checkLine();
    await user.click(screen.getByRole("button", { name: "Delete rule 3" }));
    await user.click(saveButton());
    await screen.findByText("Saved. Apply the changes to use them.", {}, LONG);
    expect(paramsOf("Iptables.deleteRule")).toHaveLength(1);
    expect(paramsOf("Iptables.setRules")).toEqual([]);
    await waitFor(
      async () => expect((await ruleRows())[2]).toHaveTextContent("Rule 4"),
      LONG,
    );
  }, 30_000);

  it("refuses to save without the Accept that lets this page in above Block everything else", async () => {
    const { user } = await firewall("firewallAllowlist");
    await ruleRows();
    await user.click(screen.getByRole("button", { name: "Delete rule 1" }));
    expect(bar()).toHaveAttribute("data-refused", "true");
    expect(bar()).toHaveTextContent(
      "These rules block this page for every computer.",
    );
    expect(
      within(bar()).getByRole("button", { name: "Save the change" }),
    ).toHaveAttribute("aria-disabled", "true");
    expect(
      within(bar()).getByRole("button", { name: "Allow this page first" }),
    ).toBeVisible();
  }, 30_000);
});
