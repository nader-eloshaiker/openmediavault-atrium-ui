// SPDX-License-Identifier: GPL-3.0-or-later
// Prototype: Interfaces, redesigned (docs/design/redesign-network.md 3). The status and the count, the
// ports picture as the answer at the column's width, then the table, problems first, whose whole row
// opens an interface. Development only (UI-11): nothing is read or written (UI-4).
import {
  Button,
  Menu,
  MenuContent,
  MenuItem,
  MenuTrigger,
  Page,
  PageAnswerHeadlineSkeleton,
  PageSection,
  PairStack,
  RowLink,
  Skeleton,
  StatusLabel,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableSkeletonRows,
  TableToolbar,
} from "@atrium-ui/react-ui-components";
import { Plus } from "lucide-react";
import { ClassicLine } from "../services/servicePage.tsx";
import { Address } from "../services/SmbLab.tsx";
import { type Iface, MANY_PORTS, ONE_PORT, VIRTUAL_COUNT } from "./data.ts";
import { NetHeader, type Note, Status, ThisPage, WarnLine } from "./parts.tsx";
import { KindIcon, PortsPicture } from "./pictures.tsx";

const ABOUT = (
  <p>
    Each interface gets its addresses from the settings saved here, once the
    changes are applied. A change to the interface this page uses goes through
    extra checks, because a wrong setting can cut this page off from the NAS.
  </p>
);

function kindWord(i: Iface): string {
  switch (i.kind) {
    case "bond":
      return `Bond ${i.mode ?? ""}`.trim();
    case "bridge":
      return "Bridge";
    case "vlan":
      return `VLAN ${String(i.vlanId)} on ${i.parent ?? ""}`;
    case "wifi":
      return "Wi-Fi";
    default:
      return i.partOf ? `Port of ${i.partOf}` : "Ethernet";
  }
}

/** Problems first (network 3.2), then by name, a bond's ports under it. */
function ordered(list: readonly Iface[]): Iface[] {
  const top = list.filter((i) => !i.partOf);
  const rank = (i: Iface) => (i.setUp && !i.link ? 0 : i.pending ? 1 : 2);
  const sorted = [...top].sort(
    (a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name),
  );
  return sorted.flatMap((i) => [
    i,
    ...(i.ports ?? [])
      .map((p) => list.find((x) => x.name === p))
      .filter((x): x is Iface => x !== undefined),
  ]);
}

export function InterfacesLab({
  state,
  onNote,
}: {
  state: string;
  onNote: Note;
}) {
  const list = state === "one" ? ONE_PORT : MANY_PORTS;
  const thisPage = state === "unknown" ? null : "enp2s0";

  if (state === "loading") {
    return (
      <Page className="max-w-6xl" aria-busy="true">
        <NetHeader icon={<KindIcon kind="ethernet" />} title="Interfaces">
          <p className="sr-only" role="status">
            Reading the interfaces…
          </p>
          <PageAnswerHeadlineSkeleton />
        </NetHeader>
        <Skeleton className="h-40 w-full max-w-xl" />
        <Table aria-label="Interfaces" frameLabel="Interfaces">
          <TableBody>
            <TableSkeletonRows rows={3} columns={5} />
          </TableBody>
        </Table>
      </Page>
    );
  }

  const linked = list.filter(
    (i) => (i.kind === "ethernet" || i.kind === "wifi") && i.link,
  ).length;
  const bonds = list.filter((i) => i.kind === "bond").length;
  const vlans = list.filter((i) => i.kind === "vlan").length;
  const count = [
    `${String(linked)} ${linked === 1 ? "port" : "ports"} with a link`,
    bonds ? `${String(bonds)} bond` : "",
    vlans ? `${String(vlans)} VLAN` : "",
  ]
    .filter(Boolean)
    .join(", ");

  const add = (
    <Menu>
      <MenuTrigger render={<Button variant="primary" />}>
        <Plus aria-hidden="true" />
        Add an interface
      </MenuTrigger>
      <MenuContent align="start">
        {["Ethernet port", "Wi-Fi", "Bond", "VLAN", "Bridge"].map((k) => (
          <MenuItem
            key={k}
            onClick={() => {
              onNote(`Opens Add an interface for a ${k}.`);
            }}
          >
            {k}
          </MenuItem>
        ))}
      </MenuContent>
    </Menu>
  );

  return (
    <Page className="max-w-6xl">
      <NetHeader
        icon={<KindIcon kind="ethernet" />}
        title="Interfaces"
        about={ABOUT}
      >
        <Status
          status="ok"
          word="Connected"
          after={
            <>
              {state === "many" ? (
                <WarnLine>
                  enp5s0 has a static address but no link. Its settings are not
                  applied yet.
                </WarnLine>
              ) : null}
              {thisPage === null ? (
                <p className="ls-cell-line">
                  This page reaches the NAS by its name, nas. It cannot tell
                  through which port.
                </p>
              ) : null}
            </>
          }
        >
          {count}
        </Status>
      </NetHeader>

      <div className="nl-hero">
        <PortsPicture
          ifaces={list}
          thisPage={thisPage}
          label={`The NAS's ports. ${count}.`}
        />
      </div>

      <PageSection id="ifaces" heading="Interfaces">
        <PairStack>
          <TableToolbar aria-label="Interfaces" className="lg-toolbar">
            {add}
          </TableToolbar>
          <Table aria-label="Interfaces" frameLabel="Interfaces">
            <TableHeader>
              <TableRow>
                <TableHead>Interface</TableHead>
                <TableHead>Link</TableHead>
                <TableHead>IPv4</TableHead>
                <TableHead>IPv6</TableHead>
                <TableHead>MAC address</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {ordered(list).map((i) => (
                <IfaceRow
                  key={i.name}
                  iface={i}
                  here={i.name === thisPage}
                  onNote={onNote}
                />
              ))}
            </TableBody>
          </Table>
          <p className="nl-footer">
            Also {VIRTUAL_COUNT} virtual interfaces, used by containers or VPNs,
            are not shown.
          </p>
          <ClassicLine
            link="Interfaces in the classic interface"
            href="/#/network/interfaces"
          />
        </PairStack>
      </PageSection>
    </Page>
  );
}

function IfaceRow({
  iface: i,
  here,
  onNote,
}: {
  iface: Iface;
  here: boolean;
  onNote: Note;
}) {
  const v4 =
    i.method4 === undefined ? null : (
      <span className="nl-addr">
        <span className="nl-addr-method">{i.method4}</span>
        {i.address4 ? (
          <Address
            text={i.address4}
            label={`Copy the IPv4 address of ${i.name}`}
          />
        ) : i.method4 !== "Off" ? (
          <span className="nl-addr-method">No address now</span>
        ) : null}
      </span>
    );
  const v6 =
    i.method6 === undefined ? null : (
      <span className="nl-addr">
        <span className="nl-addr-method">{i.method6}</span>
        {i.address6 && !i.linkLocal6 ? (
          <Address
            text={i.address6}
            label={`Copy the IPv6 address of ${i.name}`}
          />
        ) : null}
      </span>
    );
  return (
    <TableRow className="lzp-row">
      <TableCell narrow="title">
        <span
          className="nl-iface-cell"
          data-member={i.partOf ? true : undefined}
        >
          <span className="nl-iface-plate" aria-hidden="true">
            <KindIcon kind={i.kind} />
          </span>
          <span className="nl-iface-words">
            <RowLink
              href={`#${i.name}`}
              onClick={(event) => {
                event.preventDefault();
                onNote(`Opens the page of ${i.name}.`);
              }}
            >
              <code className="nl-iface-name">{i.name}</code>
            </RowLink>
            <span className="nl-iface-kind">
              {kindWord(i)}
              {i.pending ? (
                <span className="lzs-pending ms-2">Not applied yet</span>
              ) : null}
            </span>
            {here ? <ThisPage /> : null}
          </span>
        </span>
      </TableCell>
      <TableCell label="Link">
        {!i.setUp && !i.partOf ? (
          <StatusLabel status="unknown">Not set up</StatusLabel>
        ) : i.link ? (
          <StatusLabel status="ok">{i.link}</StatusLabel>
        ) : (
          <StatusLabel status="warning">No link</StatusLabel>
        )}
      </TableCell>
      <TableCell label="IPv4" narrow={v4 ? "line" : "hidden"}>
        {v4}
      </TableCell>
      <TableCell label="IPv6" narrow={v6 ? "line" : "hidden"}>
        {v6}
      </TableCell>
      <TableCell label="MAC address">
        <code className="nl-mono">{i.mac}</code>
      </TableCell>
    </TableRow>
  );
}
