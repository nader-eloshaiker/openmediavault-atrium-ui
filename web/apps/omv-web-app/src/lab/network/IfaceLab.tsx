// SPDX-License-Identifier: GPL-3.0-or-later
// Prototype: an interface's page, redesigned (docs/design/redesign-network.md 4). The status, the values
// in use as one line with copy buttons, and the path picture; the settings edited in place, the value in
// use as "Now" under each changed one; one save bar that says what the change does to this page, whose
// "Review the change…" opens the change flow over the bar (2.4). Development only (UI-11): nothing is
// read or written (UI-4).
import {
  BreadcrumbItem,
  Breadcrumbs,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Disclosure,
  DisclosurePanel,
  DisclosureTrigger,
  Field,
  FieldLabel,
  type FieldWidth,
  Input,
  Page,
  PageSection,
  SegmentedChoice,
  Switch,
} from "@atrium-ui/react-ui-components";
import { Lightbulb, Trash2 } from "lucide-react";
import { useState } from "react";
import { ChoiceCards } from "../forms/parts.tsx";
import { ClassicLine } from "../services/servicePage.tsx";
import { type Iface, MANY_PORTS, type Method4 } from "./data.ts";
import {
  type Impact,
  NetHeader,
  NetSaveBar,
  type Note,
  NowLine,
  type Review,
  RowForm,
  Status,
  ThisPage,
  WarnLine,
} from "./parts.tsx";
import { KindIcon, NetPath, NowAfter } from "./pictures.tsx";
import { RECOVERY_MOVED, RECOVERY_UNKNOWN } from "./recovery.ts";

interface V4 {
  method: Method4;
  address: string;
  prefix: string;
  gateway: string;
  mtu: "standard" | "jumbo" | "other";
  wol: boolean;
}

const SAVED: V4 = {
  method: "Static",
  address: "192.0.2.10",
  prefix: "24",
  gateway: "192.0.2.1",
  mtu: "standard",
  wol: false,
};

function find(name: string): Iface {
  const found = MANY_PORTS.find((i) => i.name === name);
  if (!found) {
    throw new Error(name);
  }
  return found;
}

function start(state: string): { iface: Iface; draft: V4; saved: V4 } {
  switch (state) {
    case "moves":
    case "review":
      return {
        iface: find("enp2s0"),
        saved: SAVED,
        draft: { ...SAVED, address: "192.0.2.20" },
      };
    case "may-cut":
      return {
        iface: find("enp2s0"),
        saved: SAVED,
        draft: { ...SAVED, method: "DHCP" },
      };
    case "other": {
      const saved: V4 = { ...SAVED, method: "DHCP", address: "192.0.2.20" };
      return { iface: find("bond0"), saved, draft: { ...saved, mtu: "jumbo" } };
    }
    case "bond": {
      const saved: V4 = { ...SAVED, method: "DHCP", address: "192.0.2.20" };
      return { iface: find("bond0"), saved, draft: saved };
    }
    case "not-set-up":
      return { iface: find("enp6s0"), saved: SAVED, draft: SAVED };
    case "remove":
      return {
        iface: find("enp5s0"),
        saved: { ...SAVED, address: "192.0.2.30" },
        draft: { ...SAVED, address: "192.0.2.30" },
      };
    default:
      return { iface: find("enp2s0"), saved: SAVED, draft: SAVED };
  }
}

const KIND_WORD: Record<Iface["kind"], string> = {
  ethernet: "Ethernet",
  wifi: "Wi-Fi",
  bond: "Bond",
  bridge: "Bridge",
  vlan: "VLAN",
};

export function IfaceLab({ state, onNote }: { state: string; onNote: Note }) {
  const begin = start(state);
  const { iface } = begin;
  const [saved, setSaved] = useState<V4>(begin.saved);
  const [draft, setDraft] = useState<V4>(begin.draft);
  const [removing, setRemoving] = useState(state === "remove");
  const here = iface.name === "enp2s0";
  const setUp = iface.setUp;

  const changed = (Object.keys(draft) as (keyof V4)[]).filter(
    (k) =>
      draft[k] !== saved[k] &&
      (draft.method === "Static" ||
        !["address", "prefix", "gateway"].includes(k)),
  );
  const words = changed
    .map((k) =>
      k === "method"
        ? `IPv4 to ${draft.method}`
        : k === "address"
          ? "the address"
          : k === "prefix"
            ? "the prefix"
            : k === "gateway"
              ? "the gateway"
              : k === "mtu"
                ? "the MTU"
                : "Wake-on-LAN",
    )
    .join(", ");

  // What the change does to this page (network 0.5).
  let impact: Impact = { class: "none" };
  let others: string[] = [];
  let review: Review | undefined;
  if (changed.length > 0) {
    if (!here) {
      impact = { class: "brief" };
    } else if (changed.includes("method") && draft.method === "DHCP") {
      impact = {
        class: "mayCut",
        text: "Your router chooses the NAS's new address, and this page cannot know it in advance. If it changes, this page loses the NAS.",
      };
      others = [
        "Computers that reach the NAS at 192.0.2.10 may have to use a new address.",
      ];
    } else if (changed.includes("address")) {
      impact = {
        class: "moves",
        text: `This page stops working at ${saved.address}. The NAS will be at ${draft.address}.`,
      };
      others = [
        `Computers that reach the NAS at ${saved.address} must use ${draft.address}: SMB and NFS clients, bookmarks, Rsync jobs.`,
        `Your router may still hand out ${draft.address} to another device. Reserve it there for the NAS.`,
      ];
    } else if (
      changed.some((k) => k === "gateway" || k === "prefix" || k === "mtu")
    ) {
      impact = { class: "mayCut" };
    } else {
      impact = { class: "brief" };
    }
  }
  if (here && (impact.class === "moves" || impact.class === "mayCut")) {
    const moves = impact.class === "moves";
    const dhcp = draft.method === "DHCP";
    review = {
      title: "Review the change to enp2s0",
      picture: (
        <NowAfter
          now={
            <NetPath
              from="browser"
              port="enp2s0"
              kind="ethernet"
              toPort="live"
              address={saved.address}
              label={`Now: this browser reaches nas at ${saved.address} through enp2s0`}
            />
          }
          after={
            <NetPath
              from="browser"
              port="enp2s0"
              kind="ethernet"
              toPort={moves ? "cut" : "unsure"}
              word={moves ? `Stops at ${saved.address}` : "The router chooses"}
              oldAddress={moves ? saved.address : undefined}
              address={
                moves ? draft.address : dhcp ? "From DHCP" : saved.address
              }
              label={
                moves
                  ? `After: this page stops working at ${saved.address}; the NAS is at ${draft.address}`
                  : "After: this page may lose the NAS"
              }
            />
          }
        />
      ),
      rows: [
        { label: "IPv4", now: saved.method, after: draft.method },
        {
          label: "Address",
          now: `${saved.address}/${saved.prefix}`,
          after: dhcp ? "From DHCP" : `${draft.address}/${draft.prefix}`,
        },
        {
          label: "Gateway",
          now: saved.gateway,
          after: dhcp ? "From DHCP" : draft.gateway,
        },
      ],
      confirmText: moves ? draft.address : "enp2s0",
      confirmPrompt: moves
        ? `Type the new address to confirm it: ${draft.address}`
        : "Type enp2s0 to confirm.",
      current: `enp2s0: IPv4 static ${saved.address}/${saved.prefix}, gateway ${saved.gateway}, DNS 192.0.2.1, MTU 1500. IPv6 off.`,
      recovery: moves ? RECOVERY_MOVED : RECOVERY_UNKNOWN,
      movedTo: moves ? `http://${draft.address}/ui/` : null,
    };
  }

  const set = (patch: Partial<V4>) => {
    setDraft((d) => ({ ...d, ...patch }));
  };

  const path = here ? (
    <NetPath
      from="browser"
      port={iface.name}
      kind={iface.kind}
      toPort="live"
      address={saved.address}
      label={`This browser reaches nas at ${saved.address} through ${iface.name}`}
    />
  ) : (
    <NetPath
      from="others"
      port={iface.name}
      kind={iface.kind}
      toPort={iface.link ? "still" : "loose"}
      word={iface.link ? undefined : "No link"}
      address={
        iface.link
          ? (iface.address4?.split("/")[0] ?? "No address")
          : "No address"
      }
      label={`${iface.name}: ${iface.link ? "connected" : "no link"}`}
    />
  );

  return (
    <Page className="max-w-5xl">
      <NetHeader
        before={
          <Breadcrumbs aria-label="Breadcrumb">
            <BreadcrumbItem
              href="#interfaces"
              onClick={(event) => {
                event.preventDefault();
                onNote("Opens Interfaces.");
              }}
            >
              Interfaces
            </BreadcrumbItem>
          </Breadcrumbs>
        }
        icon={<KindIcon kind={iface.kind} />}
        title={iface.name}
        mono
        term={
          iface.kind === "bond"
            ? `Bond ${iface.mode ?? ""}`
            : KIND_WORD[iface.kind]
        }
        about={
          here ? (
            <p>
              This page reaches the NAS through this interface. A change here
              that can cut this page off asks you to review it before it is
              applied.
            </p>
          ) : (
            <p>Its settings take effect when you apply the changes.</p>
          )
        }
        picture={setUp ? path : undefined}
      >
        <Status
          status={!setUp ? "unknown" : iface.link ? "ok" : "warning"}
          word={!setUp ? "Not set up" : iface.link ? "Connected" : "No link"}
          after={here ? <ThisPage /> : null}
        >
          {iface.link ? `at ${iface.link}` : null}
        </Status>
        {setUp ? (
          <NowLine
            values={[
              ...(iface.address4
                ? [{ label: "IPv4", value: iface.address4 }]
                : []),
              ...(iface.gateway4
                ? [{ label: "Gateway", value: iface.gateway4 }]
                : []),
              ...(iface.address6
                ? [{ label: "IPv6", value: iface.address6 }]
                : []),
              { label: "MAC address", value: iface.mac },
              { label: "MTU", value: String(iface.mtu), copy: false },
            ]}
          />
        ) : null}
      </NetHeader>

      {!setUp ? (
        <PageSection id="setup" heading="Settings">
          <div className="ls-section-body">
            <p className="nl-network">
              <code>{iface.name}</code> has no settings, so it gets no address.
            </p>
            <div>
              <Button
                variant="primary"
                onClick={() => {
                  onNote("Opens the settings in place with DHCP chosen.");
                }}
              >
                Set up this port
              </Button>
            </div>
          </div>
        </PageSection>
      ) : (
        <PageSection id="settings" heading="Settings">
          <div className="ls-settings">
            {iface.kind === "bond" ? (
              <>
                <Statement
                  label="Ports"
                  value="enp3s0 and enp4s0, each 1 Gbit/s"
                  onNote={onNote}
                />
                <Statement
                  label="Mode"
                  value="802.3ad (needs a switch that supports LACP)"
                  onNote={onNote}
                />
              </>
            ) : null}
            <div className="nl-setting-block">
              <span className="ls-setting-label">IPv4</span>
              <ChoiceCards<Method4>
                label="IPv4"
                name="ipv4"
                value={draft.method}
                onChange={(method) => {
                  set(
                    method === "Static" && saved.method !== "Static"
                      ? {
                          method,
                          address: "192.0.2.20",
                          prefix: "24",
                          gateway: "192.0.2.1",
                        }
                      : { method },
                  );
                }}
                options={[
                  {
                    value: "DHCP",
                    title: "DHCP",
                    line: "The router gives the address.",
                  },
                  {
                    value: "Static",
                    title: "Static",
                    line: "An address you choose.",
                  },
                  {
                    value: "Off",
                    title: "Off",
                    line: "No IPv4 on this interface.",
                    unavailable: here
                      ? "This page uses IPv4 through enp2s0. Turning it off would cut this page off."
                      : undefined,
                  },
                ]}
              />
              {draft.method === "Static" ? (
                <>
                  <div className="nl-fields">
                    <AddressField
                      label="Address"
                      width="address"
                      value={draft.address}
                      was={
                        saved.method === "Static" ? saved.address : undefined
                      }
                      onChange={(address) => {
                        set({ address });
                      }}
                    />
                    <AddressField
                      label="Prefix"
                      width="code"
                      value={draft.prefix}
                      was={saved.method === "Static" ? saved.prefix : undefined}
                      onChange={(prefix) => {
                        set({ prefix });
                      }}
                    />
                    <AddressField
                      label="Gateway"
                      width="address"
                      value={draft.gateway}
                      was={
                        saved.method === "Static" ? saved.gateway : undefined
                      }
                      onChange={(gateway) => {
                        set({ gateway });
                      }}
                    />
                  </div>
                  <p className="nl-network">
                    Network <code>192.0.2.0/{draft.prefix}</code>, 254
                    addresses.
                  </p>
                </>
              ) : null}
            </div>
            <Statement
              label="IPv6"
              value={iface.method6 ?? "Off"}
              onNote={onNote}
            />
            <Statement
              label="DNS servers"
              value={
                iface.dns ?? (draft.method === "DHCP" ? "From DHCP" : "None")
              }
              onNote={onNote}
            />
            <div className="nl-setting-block">
              <Disclosure defaultOpen={state === "other"}>
                <DisclosureTrigger>
                  More options: MTU, Wake-on-LAN, MAC address, comment
                </DisclosureTrigger>
                <DisclosurePanel>
                  <div className="ls-settings">
                    <div className="ls-setting">
                      <div className="ls-setting-words">
                        <span className="ls-setting-label">MTU</span>
                        {draft.mtu !== saved.mtu ? (
                          <p className="nl-was">
                            Now: <code>1500</code>
                          </p>
                        ) : null}
                      </div>
                      <SegmentedChoice
                        aria-label="MTU"
                        value={draft.mtu}
                        onValueChange={(mtu) => {
                          set({ mtu });
                        }}
                        options={[
                          { value: "standard", label: "1500" },
                          { value: "jumbo", label: "9000" },
                          { value: "other", label: "Other" },
                        ]}
                      />
                    </div>
                    <div className="ls-setting">
                      <div className="ls-setting-words">
                        <span className="ls-setting-label">Wake-on-LAN</span>
                      </div>
                      <Switch
                        aria-label="Wake-on-LAN"
                        checked={draft.wol}
                        onCheckedChange={(wol) => {
                          set({ wol });
                        }}
                      />
                    </div>
                  </div>
                </DisclosurePanel>
              </Disclosure>
            </div>
          </div>
        </PageSection>
      )}

      <div className="flex flex-col">
        {iface.kind === "ethernet" ? (
          <RowForm
            icon={<Lightbulb className="size-5" />}
            title="Blink its LED"
            line="The LED beside the socket blinks, so you can find the right cable."
            action={
              <Button
                variant="neutral"
                onClick={() => {
                  onNote("Opens the blink dialog: 5, 10, 15 or 30 seconds.");
                }}
              >
                Blink its LED…
              </Button>
            }
          />
        ) : null}
        {setUp ? (
          <>
            <hr className="nl-divider" />
            <RowForm
              icon={<Trash2 className="size-5" />}
              title={`Remove the settings of ${iface.name}`}
              refused={here}
              line={
                here
                  ? "This page uses enp2s0. Removing its settings would cut this page off. Connect through another interface first."
                  : `After the changes are applied, ${iface.name} has no address.`
              }
              action={
                here ? undefined : (
                  <Button
                    variant="neutral"
                    onClick={() => {
                      setRemoving(true);
                    }}
                  >
                    Remove settings…
                  </Button>
                )
              }
            />
          </>
        ) : null}
        <ClassicLine
          link="Interfaces in the classic interface"
          href="/#/network/interfaces"
        />
      </div>

      <NetSaveBar
        count={changed.length}
        words={words.charAt(0).toUpperCase() + words.slice(1)}
        impact={impact}
        others={others}
        review={review}
        reviewOpen={state === "review"}
        onDiscard={() => {
          setDraft(saved);
        }}
        onSaved={() => {
          setSaved(draft);
          onNote("Saved. The change waits in the band until it is applied.");
        }}
      />

      <Dialog open={removing} onOpenChange={setRemoving}>
        <DialogContent className="ls-dialog">
          <DialogHeader>
            <DialogTitle>Remove the settings of {iface.name}?</DialogTitle>
            <DialogDescription>
              After the changes are applied, {iface.name} has no address, and
              the NAS cannot be reached through it.
            </DialogDescription>
          </DialogHeader>
          <NetPath
            from="others"
            port={iface.name}
            kind={iface.kind}
            toPort="cut"
            oldAddress={saved.address}
            address="No address"
            label={`${iface.name} loses its address ${saved.address}`}
          />
          <WarnLine>
            Its static address {saved.address} is free for other devices.
          </WarnLine>
          <DialogFooter>
            <Button
              variant="neutral"
              onClick={() => {
                setRemoving(false);
              }}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                setRemoving(false);
                onNote(
                  "Removed. The change waits in the band until it is applied.",
                );
              }}
            >
              Remove settings
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Page>
  );
}

function AddressField({
  label,
  width,
  value,
  was,
  onChange,
}: {
  label: string;
  width: FieldWidth;
  value: string;
  was?: string;
  onChange: (value: string) => void;
}) {
  return (
    <Field>
      <FieldLabel>{label}</FieldLabel>
      <Input
        width={width}
        className="font-mono"
        value={value}
        onChange={(event) => {
          onChange(event.target.value);
        }}
      />
      {was !== undefined && was !== value ? (
        <p className="nl-was">
          Now: <code>{was}</code>
        </p>
      ) : null}
    </Field>
  );
}

function Statement({
  label,
  value,
  onNote,
}: {
  label: string;
  value: string;
  onNote: Note;
}) {
  return (
    <div className="ls-setting">
      <div className="ls-setting-words">
        <span className="ls-setting-label">{label}</span>
        <span className="nl-mono">{value}</span>
      </div>
      <Button
        variant="plain"
        onClick={() => {
          onNote(`Opens ${label} in place.`);
        }}
      >
        Change
      </Button>
    </div>
  );
}
