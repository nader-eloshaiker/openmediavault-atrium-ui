// SPDX-License-Identifier: GPL-3.0-or-later
// The network pictures (docs/design/redesign-network.md 1): the NAS's ports as sockets with their
// cables (`PortsPicture`), one interface as the path from this browser to the NAS, cut where a change
// will lose it (`NetPath`), and the firewall as three lanes of traffic (`FirewallLanes`). JSX from
// props (UI-2), no <style> inside, no external asset (UI-7); a place in the grid and a stagger go
// through the CSSOM as custom properties (UI-1). Each is one image to assistive technology, named by
// its label; the page's words say everything it shows. The motion follows visual foundation 7.2: the
// cable this page uses carries packets for as long as the page is open (a state that holds), nothing
// else moves. Development only (UI-11).
// A picture's lines are a fixed layout, so a line's place is its key.
import { Icon } from "@atrium-ui/react-ui-components";
import { Globe, Laptop, Monitor, Server, ShieldCheck } from "lucide-react";
import type { CSSProperties, ReactElement, ReactNode } from "react";
import { keyed } from "../../plugins/keyed.ts";
import type { Iface } from "./data.ts";

// ---- Small drawings --------------------------------------------------------------------------------

/** An RJ45 socket seen from the front: the opening with its latch notch, the link light at its corner. */
function Socket({
  plugged,
  tone,
}: {
  plugged: boolean;
  /** `current`: this page's port, or the one the page is about; `pending`: not applied yet. */
  tone?: "current" | "pending" | "dashed" | "faint";
}) {
  return (
    <svg
      className="np-socket"
      data-tone={tone}
      data-plugged={plugged || undefined}
      viewBox="0 0 44 36"
      aria-hidden="true"
    >
      <rect
        className="np-socket-body"
        x={1.5}
        y={1.5}
        width={41}
        height={33}
        rx={4}
      />
      <path className="np-socket-hole" d="M10 10h24v13h-6v4H16v-4h-6Z" />
      {plugged ? (
        <>
          <path className="np-plug" d="M12 8h20v14h-5v3H17v-3h-5Z" />
          <path
            className="np-pins"
            d="M15.5 11v4M19 11v4M22 11v4M25 11v4M28.5 11v4"
          />
        </>
      ) : null}
      <rect className="np-light" x={34} y={4.5} width={5} height={3.5} rx={1} />
    </svg>
  );
}

/** A port's or interface's glyph for a path and the tables: the kind's own library icon. */
export function KindIcon({
  kind,
  size = 24,
}: {
  kind: Iface["kind"];
  size?: 16 | 20 | 24;
}) {
  const name =
    kind === "wifi"
      ? "net-wifi"
      : kind === "bond"
        ? "net-bond"
        : kind === "bridge"
          ? "net-bridge"
          : kind === "vlan"
            ? "net-vlan"
            : "net-ethernet";
  return <Icon name={name} size={size} motion="none" />;
}

/** Packets riding a cable, both ways on two lanes (the cable this page uses). */
function Packets({ vertical = false }: { vertical?: boolean }) {
  return (
    <span
      className="np-packets"
      data-vertical={vertical || undefined}
      aria-hidden="true"
    >
      <span className="np-lane" data-way="there">
        <span className="np-packet" />
        <span className="np-packet" />
      </span>
      <span className="np-lane" data-way="back">
        <span className="np-packet" />
      </span>
    </span>
  );
}

// ---- PortsPicture (1.1) -------------------------------------------------------------------------------

interface Column {
  port: Iface;
  col: number;
}

interface Span {
  key: string;
  col: number;
  span: number;
  lines: readonly ReactNode[];
  /** A bracket joins the ports (a bond or a bridge). */
  bracket: boolean;
  tone?: "pending";
}

export interface PortsDraft {
  /** The ports the new interface takes, or the one port set up. */
  ports: readonly string[];
  /** Its name and what it gets: "bond1, 802.3ad", "DHCP". */
  lines: readonly string[];
  bracket: boolean;
}

/**
 * The NAS's network ports as sockets (1.1), the hero of the Interfaces page: a cable plugged into each
 * port with a link, the cable of the port this page uses running up to this browser with packets on
 * it, bonds and bridges as a bracket under their ports, a VLAN as a tag under its parent.
 */
export function PortsPicture({
  ifaces,
  thisPage,
  draft,
  label,
}: {
  ifaces: readonly Iface[];
  /** The port whose cable runs to this browser; null when this page cannot tell (network 0.4). */
  thisPage: string | null;
  /** Add an interface's rail: the new interface drawn as it will be, in the pending stroke. */
  draft?: PortsDraft;
  label: string;
}) {
  const byName = new Map(ifaces.map((i) => [i.name, i]));
  const columns: Column[] = [];
  const spans: Span[] = [];
  const tags: Span[] = [];
  const drafted = new Set(draft?.ports ?? []);
  let draftStart: number;

  const addressLines = (i: Iface): string[] => {
    const lines: string[] = [];
    if (i.address4) {
      lines.push(i.address4);
    }
    if (i.address6 && !i.linkLocal6) {
      lines.push(i.address6);
    }
    return lines;
  };

  for (const iface of ifaces) {
    if (iface.partOf || iface.kind === "vlan") {
      continue;
    }
    if (iface.kind === "bond" || iface.kind === "bridge") {
      const start = columns.length + 1;
      for (const p of iface.ports ?? []) {
        const port = byName.get(p);
        if (port) {
          columns.push({ port, col: columns.length + 1 });
        }
      }
      spans.push({
        key: iface.name,
        col: start,
        span: columns.length + 1 - start,
        bracket: true,
        lines: [
          <span key="n" className="np-span-name">
            <code>{iface.name}</code>{" "}
            {iface.kind === "bond" ? iface.mode : "Bridge"}
          </span>,
          ...addressLines(iface).map((a) => <code key={a}>{a}</code>),
        ],
      });
      continue;
    }
    if (drafted.has(iface.name) && draft?.bracket) {
      continue;
    }
    columns.push({ port: iface, col: columns.length + 1 });
    const lines = addressLines(iface);
    if (lines.length > 0 && !drafted.has(iface.name)) {
      spans.push({
        key: iface.name,
        col: columns.length,
        span: 1,
        bracket: false,
        lines: lines.map((a) => <code key={a}>{a}</code>),
      });
    }
  }
  // The free ports a draft takes but the list does not hold yet (Add an interface's rail).
  if (draft) {
    draftStart = columns.length + 1;
    for (const p of draft.ports) {
      if (!columns.some((c) => c.port.name === p)) {
        columns.push({
          port: {
            name: p,
            kind: "ethernet",
            link: "1 Gbit/s",
            setUp: false,
            mac: "",
            mtu: 1500,
          },
          col: columns.length + 1,
        });
      } else {
        draftStart = Math.min(
          draftStart,
          columns.find((c) => c.port.name === p)?.col ?? draftStart,
        );
      }
    }
    spans.push({
      key: "draft",
      col: draftStart,
      span: columns.length + 1 - draftStart,
      bracket: draft.bracket,
      tone: "pending",
      lines: draft.lines.map((l, n) =>
        n === 0 ? <code key={l}>{l}</code> : <span key={l}>{l}</span>,
      ),
    });
  }
  for (const vlan of ifaces.filter((i) => i.kind === "vlan")) {
    const parent = spans.find((s) => s.key === vlan.parent);
    if (parent) {
      tags.push({
        key: vlan.name,
        col: parent.col,
        span: parent.span,
        bracket: false,
        lines: [
          <span key="n" className="np-span-name">
            VLAN {vlan.vlanId} <code>{vlan.name}</code>
          </span>,
          ...addressLines(vlan).map((a) => <code key={a}>{a}</code>),
        ],
      });
    }
  }

  const known = thisPage !== null;
  const place = (col: number, span = 1) =>
    ({ "--c": col, "--s": span }) as CSSProperties;

  return (
    <figure className="np-ports" role="img" aria-label={label}>
      <div
        className="np-grid"
        style={{ "--n": columns.length } as CSSProperties}
      >
        <span className="np-box" aria-hidden="true">
          <span className="np-box-name">nas</span>
        </span>
        {!known ? (
          <span className="np-browser np-browser-apart" aria-hidden="true">
            <Laptop />
            <span className="np-browser-name">This browser</span>
          </span>
        ) : null}
        {columns.map(({ port, col }) => {
          const here = port.name === thisPage;
          const pending =
            port.pending || (drafted.has(port.name) && draft !== undefined);
          const tone = pending
            ? "pending"
            : here
              ? "current"
              : !port.setUp && !port.partOf
                ? "dashed"
                : undefined;
          return (
            <span
              key={port.name}
              className="np-col"
              style={place(col)}
              aria-hidden="true"
            >
              <span className="np-up" data-here={here || undefined}>
                {here ? (
                  <>
                    <span className="np-browser">
                      <Laptop />
                      <span className="np-browser-name">This browser</span>
                    </span>
                    <span className="np-cable" data-live="true">
                      <Packets vertical />
                    </span>
                  </>
                ) : port.link ? (
                  <span className="np-cable np-stub" />
                ) : null}
              </span>
              <span className="np-port">
                {port.kind === "wifi" ? (
                  <span className="np-antenna" data-tone={tone}>
                    <Icon name="net-wifi" size={24} motion="none" />
                  </span>
                ) : (
                  <Socket plugged={port.link !== null} tone={tone} />
                )}
                <code className="np-port-name" data-here={here || undefined}>
                  {port.name}
                </code>
                <span className="np-port-state" data-tone={tone}>
                  {port.pending
                    ? "Not applied yet"
                    : !port.setUp && !port.partOf && !drafted.has(port.name)
                      ? "Not set up"
                      : (port.link ?? "No link")}
                </span>
              </span>
            </span>
          );
        })}
        {spans.map((s) => (
          <span
            key={s.key}
            className="np-span"
            data-bracket={s.bracket || undefined}
            data-tone={s.tone}
            style={place(s.col, s.span)}
            aria-hidden="true"
          >
            {/* A picture's lines are a fixed layout: a line's place is its key. */}
            {keyed(s.lines, () => "line").map(({ item: line, key }) => (
              <span key={key} className="np-span-line">
                {line}
              </span>
            ))}
          </span>
        ))}
        {tags.map((t) => (
          <span
            key={t.key}
            className="np-tag"
            style={place(t.col, t.span)}
            aria-hidden="true"
          >
            <Icon name="net-vlan" size={16} motion="none" />
            <span className="np-tag-words">
              {keyed(t.lines, () => "line").map(({ item: line, key }) => (
                <span key={key} className="np-span-line">
                  {line}
                </span>
              ))}
            </span>
          </span>
        ))}
      </div>
    </figure>
  );
}

// ---- NetPath (1.2) -----------------------------------------------------------------------------------

/** A join's state (1.2): packets, still, cut, unsure, a short pause, or no link. */
export type JoinState = "live" | "still" | "cut" | "unsure" | "pause" | "loose";

function Plug({ end }: { end: "start" | "end" }) {
  return (
    <svg
      className="nx-plug"
      data-end={end}
      viewBox="0 0 16 12"
      aria-hidden="true"
    >
      <g transform={end === "end" ? "matrix(-1 0 0 1 16 0)" : undefined}>
        <rect x={1} y={2.5} width={9} height={7} rx={1.25} />
        <path d="M3.5 2.5V1h3.5v1.5" />
        <path d="M10 4.5h5.25v3H10" />
      </g>
    </svg>
  );
}

function Join({ state, word }: { state: JoinState; word?: ReactNode }) {
  return (
    <span className="nx-join" data-state={state}>
      <span className="nx-link">
        <Plug end="start" />
        <span className="nx-cable">
          {state === "live" ? <Packets /> : null}
          {state === "cut" ? <span className="nx-cut" /> : null}
          {state === "unsure" ? <span className="nx-unsure">?</span> : null}
          {state === "pause" ? <span className="nx-pause" /> : null}
        </span>
        {state === "loose" ? null : <Plug end="end" />}
      </span>
      {word ? <span className="nx-word">{word}</span> : null}
    </span>
  );
}

function Step({
  icon,
  name,
  sub,
  current,
}: {
  icon: ReactElement;
  name: ReactNode;
  sub?: ReactNode;
  current?: boolean;
}) {
  return (
    <span className="nx-step" data-current={current || undefined}>
      <span className="nx-device">{icon}</span>
      <span className="nx-name">{name}</span>
      {sub ? <span className="nx-sub">{sub}</span> : null}
    </span>
  );
}

/**
 * One interface as the path from this browser (or other computers) through the port to the NAS at its
 * address (1.2). `toPort` is the cable from the browser to the port; the port to the NAS is always
 * whole.
 */
export function NetPath({
  from,
  port,
  kind,
  toPort,
  word,
  address,
  oldAddress,
  label,
  host = "nas",
}: {
  from: "browser" | "others";
  port: string;
  kind: Iface["kind"];
  toPort: JoinState;
  word?: ReactNode;
  address: ReactNode;
  /** The address the page loses, struck through (Moves). */
  oldAddress?: string;
  label: string;
  host?: string;
}) {
  return (
    <div className="nx-frame">
      <figure className="nx-path" role="img" aria-label={label}>
        <Step
          icon={from === "browser" ? <Laptop /> : <Monitor />}
          name={from === "browser" ? "This browser" : "Other computers"}
        />
        <Join state={toPort} word={word} />
        <Step
          icon={<KindIcon kind={kind} size={24} />}
          name={<code>{port}</code>}
          current
        />
        <Join state={toPort === "loose" ? "still" : "still"} />
        <Step
          icon={<Icon name="nas" size={24} motion="none" />}
          name={host}
          sub={
            <>
              {oldAddress ? <s className="nx-old">{oldAddress}</s> : null}
              <code data-new={oldAddress ? true : undefined}>{address}</code>
            </>
          }
        />
      </figure>
    </div>
  );
}

/** Now and After, one above the other (1.2), for the save bar's review and the change flow. */
export function NowAfter({ now, after }: { now: ReactNode; after: ReactNode }) {
  return (
    <div className="nx-now-after">
      <div className="nx-when">
        <span className="nx-when-word">Now</span>
        {now}
      </div>
      <div className="nx-when">
        <span className="nx-when-word">After</span>
        {after}
      </div>
    </div>
  );
}

// ---- FirewallLanes (1.3) -------------------------------------------------------------------------

export type LaneState = "in" | "blocked" | "some" | "unsure";

export interface Lane {
  id: string;
  name: string;
  port?: string;
  state: LaneState;
  /** The result in words: "Let in", "Blocked", "Only 192.0.2.0/24". */
  result: string;
}

/** Three lanes of traffic through the firewall to the NAS (1.3), the check of network 11.5 drawn. */
export function FirewallLanes({
  lanes,
  label,
}: {
  lanes: readonly Lane[];
  label: string;
}) {
  return (
    <figure className="nf-lanes" role="img" aria-label={label}>
      {lanes.map((lane, n) => (
        <span
          key={lane.id}
          className="nf-lane"
          data-state={lane.state}
          style={{ "--r": n + 1 } as CSSProperties}
          aria-hidden="true"
        >
          <span className="nf-lane-words">
            <span className="nf-lane-name">
              {lane.name}
              {lane.port ? <code> :{lane.port}</code> : null}
            </span>
            <span className="nf-lane-result" data-state={lane.state}>
              {lane.result}
            </span>
          </span>
          <span className="nf-before">
            <span className="nf-line" />
          </span>
          <span className="nf-after">
            <span className="nf-line" />
            {lane.state === "in" ? <Packets /> : null}
          </span>
        </span>
      ))}
      <span className="nf-wall" aria-hidden="true">
        <ShieldCheck />
      </span>
      <span className="nf-nas" aria-hidden="true">
        <Icon name="nas" size={24} motion="none" />
        <span className="nf-nas-name">nas</span>
      </span>
    </figure>
  );
}

// ---- The proxy cable (1.4) ------------------------------------------------------------------------

export function ProxyPath({
  proxy,
  label,
}: {
  /** "proxy.example.org:8080", or null when the NAS goes direct. */
  proxy: string | null;
  label: string;
}) {
  return (
    <div className="nx-frame">
      <figure className="nx-path" role="img" aria-label={label}>
        <Step
          icon={<Icon name="nas" size={24} motion="none" />}
          name="nas"
          current
        />
        {proxy ? (
          <>
            <Join state="live" />
            <Step icon={<Server />} name="Proxy" sub={<code>{proxy}</code>} />
            <Join state="live" />
          </>
        ) : (
          <Join state="still" word="Direct" />
        )}
        <Step icon={<Globe />} name="Internet" />
      </figure>
    </div>
  );
}
