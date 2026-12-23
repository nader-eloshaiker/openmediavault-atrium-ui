// SPDX-License-Identifier: GPL-3.0-or-later
import { Laptop } from "lucide-react";
import type * as React from "react";
import { cn } from "../../utils";
import { Icon } from "../icon/icon";
import { PictureName } from "../picture-parts/picture-name";

// How the NAS is connected (redesign-network 1.1): the NAS's network ports as sockets in a row, seen
// from the back, the hero of the Interfaces page. A cable is plugged into each port that has a link.
// The cable of the port this page uses runs up to this browser, and packets travel along it while the
// page is open: the one loop in the picture (visual foundation 7.2). A bond or a bridge is a bracket
// under its ports, with its name and address; a VLAN (or a bridge over a bond) is a tag under the
// interface it runs on. A port not applied yet has the pending stroke; a port with no settings is
// drawn in a dashed line.
//
// It carries no words of its own: every name, state and label comes in as props from the app and is
// rendered as text (UI-2). The ports are drawn in the order given; a group spans from its first port
// to its last, so the caller puts a group's ports next to each other. One image to assistive
// technology, named by `label`; the page's words say everything it shows. The motion is css-ui-style
// `src/ports-picture.css`. Narrower than 30rem the sockets shrink, the states and the single
// addresses are left out (the table under it has them), and a group keeps its name only.

type PortTone = "current" | "pending" | "dashed";

interface PortsPicturePort {
  id: string;
  /** A network port, or a Wi-Fi device (an antenna). */
  kind: "ethernet" | "wifi";
  /** Its name under the socket, in mono. */
  name: React.ReactNode;
  /** A cable is plugged in and its light is on. */
  link: boolean;
  /** The word under the name: "1 Gbit/s", "No link", "Not set up", "Not applied yet". */
  state: React.ReactNode;
  /** `pending`: not applied yet; `dashed`: no settings here. This page's port is `thisPort`. */
  tone?: Exclude<PortTone, "current">;
  /** The addresses it has now, under it, when it is in no group. */
  addresses?: readonly React.ReactNode[];
}

interface PortsPictureGroup {
  id: string;
  /** The port ids it joins, next to each other in `ports`. */
  ports: readonly string[];
  /** Its name and kind: "bond0 802.3ad". */
  title: React.ReactNode;
  /** Its addresses, or what it gets: under the title. */
  lines?: readonly React.ReactNode[];
  /** Not applied yet, or a draft on Add an interface: the pending stroke. */
  pending?: boolean;
}

interface PortsPictureTag {
  id: string;
  /** The group or port id it runs on. */
  on: string;
  /** "vlan" draws the VLAN tag; "bridge" the bridge's mark. */
  kind: "vlan" | "bridge";
  title: React.ReactNode;
  lines?: readonly React.ReactNode[];
  /** Not applied yet, or a draft on Add an interface: the pending label. */
  pending?: boolean;
}

interface PortsPictureProps extends Omit<
  React.ComponentProps<"figure">,
  "children" | "role"
> {
  ports: readonly PortsPicturePort[];
  groups?: readonly PortsPictureGroup[];
  tags?: readonly PortsPictureTag[];
  /** The port whose cable runs to this browser; null when this page cannot tell which. */
  thisPort: string | null;
  /** "This browser". */
  browserLabel: React.ReactNode;
  /** The NAS's name at the corner of its back: "nas". */
  hostLabel: React.ReactNode;
  /** The whole picture as one sentence. */
  label: string;
  /** Packets travel on this page's cable. Off on a form's rail, where the picture is a plan. */
  live?: boolean;
}

/** An RJ45 socket seen from the front: the opening with its latch notch, the light at its corner. */
function Socket({ plugged, tone }: { plugged: boolean; tone?: PortTone }) {
  const edge =
    tone === "current"
      ? "stroke-area"
      : tone === "pending"
        ? "stroke-pending-stroke"
        : "stroke-art-line";
  return (
    <svg
      data-part="socket"
      className="h-12 w-[58px] overflow-visible @max-[30rem]:h-[30px] @max-[30rem]:w-9"
      viewBox="0 0 44 36"
      aria-hidden="true"
    >
      <rect
        x={1.5}
        y={1.5}
        width={41}
        height={33}
        rx={4}
        strokeWidth={1.5}
        strokeDasharray={tone === "dashed" ? "3 3" : undefined}
        className={cn(
          edge,
          tone === "dashed" ? "fill-transparent" : "fill-art-surface",
        )}
      />
      <path
        d="M10 10h24v13h-6v4H16v-4h-6Z"
        strokeWidth={1.25}
        strokeDasharray={tone === "dashed" ? "3 3" : undefined}
        className={cn(edge, "fill-page")}
      />
      {plugged ? (
        <>
          <path
            d="M12 8h20v14h-5v3H17v-3h-5Z"
            className={tone === "current" ? "fill-area" : "fill-art-line"}
            opacity={tone === "current" ? 1 : 0.55}
          />
          <path
            d="M15.5 11v4M19 11v4M22 11v4M25 11v4M28.5 11v4"
            fill="none"
            strokeWidth={1.2}
            className="stroke-art-surface"
          />
        </>
      ) : null}
      <rect
        x={34}
        y={4.5}
        width={5}
        height={3.5}
        rx={1}
        className={plugged ? "fill-area" : "fill-art-faint"}
      />
    </svg>
  );
}

/** Packets up and down this page's cable: down to the NAS on one lane, back up on the other. */
function Packets() {
  return (
    <span
      data-part="packets"
      className="pointer-events-none absolute inset-y-0 -inset-x-[7px] overflow-hidden text-area"
    >
      {(["there", "back"] as const).map((way) => (
        <span
          key={way}
          data-part="lane"
          data-way={way}
          className={cn(
            "absolute inset-y-0 w-1.5",
            way === "there" ? "start-0" : "end-0",
          )}
        >
          {Array.from({ length: way === "there" ? 2 : 1 }, (_, n) => (
            <span
              key={n}
              data-part="packet"
              className="absolute inset-x-0 top-0 h-[calc(100%-6px)] before:block before:size-1.5 before:rounded-[1.5px] before:bg-current"
            />
          ))}
        </span>
      ))}
    </span>
  );
}

const place = (col: number, span = 1) =>
  ({ "--c": col, "--s": span }) as React.CSSProperties;

const lineClass = "block @max-[30rem]:whitespace-nowrap";

/** The NAS's network ports as sockets, their cables, and this page's cable to this browser. */
function PortsPicture({
  ports,
  groups = [],
  tags = [],
  thisPort,
  browserLabel,
  hostLabel,
  label,
  live = true,
  className,
  ...props
}: PortsPictureProps) {
  const column = new Map(ports.map((p, n) => [p.id, n + 1]));
  const grouped = new Set(groups.flatMap((g) => g.ports));
  const spanOf = (ids: readonly string[]) => {
    const cols = ids
      .map((id) => column.get(id))
      .filter((c): c is number => c !== undefined);
    if (cols.length === 0) {
      return null;
    }
    const start = Math.min(...cols);
    return { col: start, span: Math.max(...cols) - start + 1 };
  };
  const known = thisPort !== null && column.has(thisPort);

  return (
    <figure
      data-slot="ports-picture"
      data-live={live ? "true" : "false"}
      role="img"
      aria-label={label}
      className={cn("@container m-0 min-w-0", className)}
      {...props}
    >
      <div
        className="relative grid grid-cols-[repeat(var(--n),minmax(4.75rem,8rem))] grid-rows-[92px_auto_auto_auto] justify-start gap-x-1 gap-y-2.5 px-3.5 @max-[30rem]:grid-cols-[repeat(var(--n),minmax(3.1rem,1fr))] @max-[30rem]:grid-rows-[80px_auto_auto_auto] @max-[30rem]:gap-x-0.5 @max-[30rem]:px-2"
        style={{ "--n": ports.length + (known ? 0 : 1) } as React.CSSProperties}
      >
        {/* The NAS's back, drawn from its edges: a line round the ports, its name at the corner. */}
        <span
          aria-hidden="true"
          className="relative row-start-2 -mx-3.5 rounded-[10px] border-[1.5px] border-art-line [grid-column:1/span_var(--s)] @max-[30rem]:-mx-2"
          style={place(1, ports.length)}
        >
          <span className="absolute end-3 top-0 -translate-y-1/2 bg-page px-1.5 font-mono text-caption text-tertiary-foreground">
            {hostLabel}
          </span>
        </span>
        {known ? null : (
          // Not known which port this page uses: this browser stands in a column of its own past
          // the last port. A dashed line joins it to the side of the NAS, not to a port: it reaches
          // the NAS, by a way this page cannot see.
          <span
            aria-hidden="true"
            data-part="browser-apart"
            className="row-span-2 row-start-1 grid grid-rows-subgrid [grid-column:var(--c)]"
            style={place(ports.length + 1)}
          >
            <span className="flex flex-col items-center justify-end gap-0.5 text-foreground [&_svg]:size-10 [&_svg]:[stroke-width:1.4]">
              <Laptop />
              <span className="text-caption whitespace-nowrap text-muted-foreground">
                {browserLabel}
              </span>
            </span>
            <span className="relative">
              <span
                data-part="browser-lead"
                className="absolute -top-2 start-2.5 end-1/2 bottom-1/2 rounded-ee-[1.25rem] border-e-[1.5px] border-b-[1.5px] border-dashed border-art-line @max-[30rem]:start-1.5"
              />
            </span>
          </span>
        )}
        {ports.map((port) => {
          const col = column.get(port.id) ?? 1;
          const here = known && port.id === thisPort;
          const tone: PortTone | undefined =
            port.tone ?? (here ? "current" : undefined);
          return (
            <span key={port.id} className="contents" aria-hidden="true">
              <span
                className="row-start-1 flex min-w-0 flex-col items-center justify-end [grid-column:var(--c)]"
                style={place(col)}
              >
                {here ? (
                  <>
                    <span className="flex flex-col items-center gap-0.5 text-foreground [&_svg]:size-10 [&_svg]:[stroke-width:1.4]">
                      <Laptop />
                      <span className="text-caption whitespace-nowrap text-muted-foreground">
                        {browserLabel}
                      </span>
                    </span>
                    <span
                      data-part="cable"
                      className="relative -mb-3 mt-1 w-[3px] flex-1 rounded-sm bg-area"
                    >
                      {live ? <Packets /> : null}
                    </span>
                  </>
                ) : port.link ? (
                  <span className="relative -mb-3 mt-1 w-[3px] flex-[0_0_34px] rounded-sm bg-art-line" />
                ) : null}
              </span>
              <span
                className="row-start-2 flex min-w-0 flex-col items-center gap-1 py-3 text-center [grid-column:var(--c)]"
                style={place(col)}
              >
                {port.kind === "wifi" ? (
                  <span
                    className={cn(
                      "grid h-12 w-[58px] place-items-center text-art-line [&_svg]:size-11 @max-[30rem]:h-[30px] @max-[30rem]:w-9 @max-[30rem]:[&_svg]:size-7",
                      tone === "dashed" && "opacity-60",
                      tone === "pending" && "text-pending-stroke",
                      tone === "current" && "text-area",
                    )}
                  >
                    <Icon name="net-wifi" size={24} motion="none" />
                  </span>
                ) : (
                  <Socket plugged={port.link} tone={tone} />
                )}
                <span
                  className={cn(
                    "font-mono text-sm font-semibold [overflow-wrap:anywhere] @max-[30rem]:text-caption",
                    here ? "text-area" : "text-foreground",
                  )}
                >
                  {typeof port.name === "string" ? (
                    <PictureName name={port.name} />
                  ) : (
                    port.name
                  )}
                </span>
                <span
                  className={cn(
                    "text-caption leading-tight @max-[30rem]:hidden",
                    tone === "pending"
                      ? "text-pending-label"
                      : "text-muted-foreground",
                  )}
                >
                  {port.state}
                </span>
              </span>
              {!grouped.has(port.id) && (port.addresses?.length ?? 0) > 0 ? (
                <span
                  className="row-start-3 flex min-w-0 flex-col items-center gap-0.5 text-center font-mono text-caption text-foreground [grid-column:var(--c)/span_var(--s)] [overflow-wrap:anywhere] @max-[30rem]:hidden"
                  style={place(col)}
                >
                  {port.addresses?.map((a, n) => (
                    <span key={n} className={lineClass}>
                      {a}
                    </span>
                  ))}
                </span>
              ) : null}
            </span>
          );
        })}
        {groups.map((group) => {
          const at = spanOf(group.ports);
          if (at === null) {
            return null;
          }
          return (
            <span
              key={group.id}
              aria-hidden="true"
              data-part="bracket"
              className={cn(
                "row-start-3 -mt-4 flex min-w-0 flex-col items-center gap-0.5 rounded-b-[1.25rem] border-[1.5px] border-t-0 px-1 pt-2.5 pb-1.5 text-center text-caption [grid-column:var(--c)/span_var(--s)]",
                group.pending
                  ? "border-pending-stroke text-pending-label"
                  : "border-art-line text-muted-foreground",
              )}
              style={place(at.col, at.span)}
            >
              <span
                className={cn(
                  lineClass,
                  "font-semibold",
                  group.pending ? "text-pending-label" : "text-foreground",
                )}
              >
                {group.title}
              </span>
              {group.lines?.map((line, n) => (
                <span
                  key={n}
                  className={cn(
                    lineClass,
                    "font-mono [overflow-wrap:anywhere] @max-[30rem]:hidden",
                    group.pending ? "text-pending-label" : "text-foreground",
                  )}
                >
                  {typeof line === "string" ? (
                    <PictureName name={line} />
                  ) : (
                    line
                  )}
                </span>
              ))}
            </span>
          );
        })}
        {tags.map((tag) => {
          const owner = groups.find((g) => g.id === tag.on);
          const at = spanOf(owner === undefined ? [tag.on] : owner.ports);
          if (at === null) {
            return null;
          }
          return (
            <span
              key={tag.id}
              aria-hidden="true"
              data-pending={tag.pending || undefined}
              className={cn(
                "row-start-4 flex min-w-0 items-start justify-center gap-1.5 text-center text-caption [grid-column:var(--c)/span_var(--s)]",
                tag.pending ? "text-pending-stroke" : "text-area",
              )}
              style={place(at.col, at.span)}
            >
              <Icon
                name={tag.kind === "vlan" ? "net-vlan" : "net-bridge"}
                size={16}
                motion="none"
              />
              <span className="flex min-w-0 flex-col items-start text-muted-foreground">
                <span
                  className={cn(
                    lineClass,
                    "font-semibold",
                    tag.pending ? "text-pending-label" : "text-foreground",
                  )}
                >
                  {tag.title}
                </span>
                {tag.lines?.map((line, n) => (
                  <span
                    key={n}
                    className={cn(
                      lineClass,
                      "font-mono text-foreground [overflow-wrap:anywhere] @max-[30rem]:hidden",
                    )}
                  >
                    {typeof line === "string" ? (
                      <PictureName name={line} />
                    ) : (
                      line
                    )}
                  </span>
                ))}
              </span>
            </span>
          );
        })}
      </div>
    </figure>
  );
}

export { PortsPicture };
export type {
  PortsPictureGroup,
  PortsPicturePort,
  PortsPictureProps,
  PortsPictureTag,
};
