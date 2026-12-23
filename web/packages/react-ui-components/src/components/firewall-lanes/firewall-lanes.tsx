// SPDX-License-Identifier: GPL-3.0-or-later
import { ShieldCheck } from "lucide-react";
import type * as React from "react";
import { cn } from "../../utils";
import { Icon } from "../icon/icon";
import { PictureName } from "../picture-parts/picture-name";

// The firewall drawn (redesign-network 1.3): up to three lanes of traffic come in from the start, pass
// the firewall (a wall with its shield) and go on to the NAS, or stop at it. A lane is this page's
// port, SSH, and the traffic no rule names. The check of network 11.5 decides each lane's state:
//
//   - `in`: let in for every computer. The lane runs in the area's colour through the wall to the NAS
//     with an arrow head, and packets ride it while the picture is in view (a state, so it loops).
//   - `blocked`: blocked for every computer. The lane stops at the wall with a bar across its end in
//     the critical ink; nothing goes on.
//   - `some`: let in for some computers only, and `unsure`: a rule the page cannot read decides. The
//     lane is dashed in the warning ink on both sides.
//
// Its words stay in the lane (the name, the port in mono, the result), so the picture reads without
// colour. One image to assistive technology, named by `label`. The motion is css-ui-style
// `src/firewall-lanes.css`; under reduced motion no packets show.

type FirewallLaneState = "in" | "blocked" | "some" | "unsure";

interface FirewallLane {
  id: string;
  /** "This page", "SSH", "Other traffic". */
  name: React.ReactNode;
  /** The NAS's port, shown in mono after the name: "80". */
  port?: string;
  state: FirewallLaneState;
  /** The result in words: "Let in", "Blocked", "Only 192.0.2.0/24". */
  result: React.ReactNode;
}

interface FirewallLanesProps extends Omit<
  React.ComponentProps<"figure">,
  "children" | "role"
> {
  lanes: readonly FirewallLane[];
  /** The NAS's name under it. */
  nasName: React.ReactNode;
  /** What the picture shows, in one sentence. */
  label: string;
}

const ROW = ["row-start-1", "row-start-2", "row-start-3"] as const;

function FirewallLanes({
  lanes,
  nasName,
  label,
  className,
  ...props
}: FirewallLanesProps) {
  const shown = lanes.slice(0, 3);
  return (
    <figure
      data-slot="firewall-lanes"
      role="img"
      aria-label={label}
      className={cn(
        "relative m-0 grid min-w-0 max-w-[34rem] items-center",
        "grid-cols-[minmax(6.5rem,auto)_minmax(1.5rem,1fr)_1.75rem_minmax(1.5rem,1fr)_4rem]",
        shown.length === 1
          ? "grid-rows-[2.75rem]"
          : shown.length === 2
            ? "grid-rows-[repeat(2,2.75rem)]"
            : "grid-rows-[repeat(3,2.75rem)]",
        className,
      )}
      {...props}
    >
      {shown.map((lane, n) => {
        const row = ROW[n] ?? "row-start-3";
        const warn = lane.state === "some" || lane.state === "unsure";
        const line = cn(
          "absolute inset-0 rounded-full",
          lane.state === "in"
            ? "bg-area"
            : warn
              ? "bg-[repeating-linear-gradient(to_right,var(--color-warning-stroke)_0_7px,transparent_7px_12px)]"
              : "bg-art-line",
        );
        return (
          <span
            key={lane.id}
            data-part="lane"
            data-state={lane.state}
            aria-hidden="true"
            className="contents"
          >
            <span
              className={cn(
                row,
                "col-start-1 flex min-w-0 flex-col pe-2.5 leading-tight",
              )}
            >
              <span className="text-sm font-medium whitespace-nowrap text-foreground">
                {lane.name}
                {lane.port === undefined ? null : (
                  <code className="font-mono font-regular text-muted-foreground">
                    {" "}
                    :{lane.port}
                  </code>
                )}
              </span>
              <span
                data-part="result"
                className={cn(
                  "text-caption [overflow-wrap:anywhere]",
                  lane.state === "blocked"
                    ? "text-critical-label"
                    : warn
                      ? "text-warning-label"
                      : "text-muted-foreground",
                )}
              >
                {lane.result}
              </span>
            </span>
            <span className={cn(row, "relative col-start-2 h-[3px]")}>
              <span className={line} />
              {lane.state === "blocked" ? (
                <span className="absolute end-0 top-1/2 h-[1.125rem] w-[3px] -translate-y-1/2 rounded-sm bg-critical-stroke" />
              ) : null}
            </span>
            <span className={cn(row, "relative col-start-4 me-1.5 h-[3px]")}>
              {lane.state === "blocked" ? null : (
                <>
                  <span className={line} />
                  {lane.state === "in" ? (
                    <>
                      <span className="absolute -end-0.5 top-1/2 size-2 -translate-y-1/2 rotate-45 border-e-[3px] border-t-[3px] border-area rtl:-rotate-[135deg]" />
                      <span className="pointer-events-none absolute inset-x-0 -top-1.5 h-[15px] overflow-hidden text-area">
                        {[0, 1].map((p) => (
                          <span
                            key={p}
                            data-part="packet"
                            className="absolute inset-y-0 left-0 w-[calc(100%-10px)]"
                          >
                            <span className="absolute top-1/2 left-0 size-1.5 -translate-y-1/2 rounded-[1px] bg-current" />
                          </span>
                        ))}
                      </span>
                    </>
                  ) : null}
                </>
              )}
            </span>
          </span>
        );
      })}
      <span
        aria-hidden="true"
        className="relative col-start-3 row-span-full row-start-1 -my-1.5 w-2 self-stretch justify-self-center rounded-[3px] bg-art-line"
      >
        <ShieldCheck className="absolute -top-7 left-1/2 size-[1.375rem] -translate-x-1/2 text-area" />
      </span>
      <span
        aria-hidden="true"
        className="col-start-5 row-span-full row-start-1 flex flex-col items-center gap-0.5 text-area"
      >
        <Icon name="nas" size={24} motion="none" />
        <span className="max-w-full text-caption text-muted-foreground [overflow-wrap:anywhere]">
          {typeof nasName === "string" ? (
            <PictureName name={nasName} />
          ) : (
            nasName
          )}
        </span>
      </span>
    </figure>
  );
}

export { FirewallLanes };
export type { FirewallLane, FirewallLanesProps, FirewallLaneState };
