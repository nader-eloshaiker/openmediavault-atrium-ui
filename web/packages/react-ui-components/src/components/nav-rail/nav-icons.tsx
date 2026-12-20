// SPDX-License-Identifier: GPL-3.0-or-later
import type * as React from "react";
import { cn } from "../../utils";

/**
 * The areas' icons on the navigation rail (design language 5): drawn for this interface on a 24 grid
 * in the panel-silkscreen style, a 1.5 stroke with square ends and mitred corners, small radii, and
 * one closed plane that takes the area's fill. Each draws the thing the area looks after, as it
 * looks on a NAS: a gauge, drive bays, a network socket, a folder that serves, people, faders, a
 * scope and a cartridge. Never the stock pictograms of generated interfaces (a grid of four squares,
 * a puzzle piece, a sparkle).
 *
 * Each drawing also has one small part that is its LED (`data-part="led"`, owner 2026-12-20: "a
 * single part of the icon with the accent"): the gauge's pivot, a bay's light, a socket's link light,
 * the share's signal, a person's presence, a lit fader knob, the trace's head, the badge's slot, a
 * cartridge's light. It is drawn unlit, and lights in Volt only where the reader is (the current
 * area's rail item and the index's masthead), so the accent stays scarce and says one thing.
 */
const DRAWINGS = {
  dashboard: (
    <>
      <path data-part="plane" d="M6 16a6 6 0 0 1 12 0Z" />
      <rect x={3} y={4.5} width={18} height={15} rx={2} />
      <path d="M6 16a6 6 0 0 1 12 0M13 14.85l2-2.35M12 10v1.25M7.75 11.75l.9.9" />
      <circle data-part="led" cx={12} cy={16} r={1.5} />
    </>
  ),
  storage: (
    <>
      <path data-part="plane" d="M3.5 9.25h17v5.5h-17Z" />
      <rect x={3.5} y={3.5} width={17} height={17} rx={1.5} />
      <path d="M3.5 9.25h17M3.5 14.75h17M16 6.4h1.5M16 17.6h1.5M6.5 6.4h4M6.5 12h4M6.5 17.6h4" />
      <rect data-part="led" x={15.25} y={11} width={3} height={2} />
    </>
  ),
  network: (
    <>
      <path data-part="plane" d="M7.5 8h9v6.5h-2V17h-5v-2.5h-2Z" />
      <rect x={3.5} y={3.5} width={17} height={17} rx={2} />
      <path d="M7.5 8h9v6.5h-2V17h-5v-2.5h-2ZM10 8v2.25M12 8v2.25M14 8v2.25" />
      <rect data-part="led" x={16.5} y={5.25} width={2} height={1.25} />
    </>
  ),
  services: (
    <>
      <path data-part="plane" d="M2.75 20.5V9.25h5.5l1.75 2.25h7v9Z" />
      <path d="M2.75 20.5V9.25h5.5l1.75 2.25h7v9ZM19 2.25a3.5 3.5 0 0 1 3.5 3.5M15.5 5.75A3.5 3.5 0 0 1 19 2.25" />
      <rect data-part="led" x={18} y={4.75} width={2} height={2} />
    </>
  ),
  users: (
    <>
      <path
        data-part="plane"
        d="M3 20.5v-2.25A3.75 3.75 0 0 1 6.75 14.5h4.5A3.75 3.75 0 0 1 15 18.25v2.25Z"
      />
      <circle cx={9} cy={8.25} r={3} />
      <circle cx={16} cy={6.25} r={2.5} />
      <path d="M3 20.5v-2.25A3.75 3.75 0 0 1 6.75 14.5h4.5A3.75 3.75 0 0 1 15 18.25v2.25ZM14.5 11.75h3.25A3.25 3.25 0 0 1 21 15v2.5" />
      <circle data-part="led" cx={20} cy={3.75} r={1.25} />
    </>
  ),
  system: (
    <>
      <path data-part="plane" d="M4 13h4v3.5H4ZM16 10.5h4V14h-4Z" />
      <path d="M6 3.5V13M6 16.5v4M12 3.5V6M12 9.5v11M18 3.5v7M18 14v6.5M4 13h4v3.5H4ZM16 10.5h4V14h-4Z" />
      <rect data-part="led" x={10} y={6} width={4} height={3.5} />
    </>
  ),
  diagnostics: (
    <>
      <rect data-part="plane" x={3} y={4} width={18} height={13.5} rx={1.5} />
      <rect x={3} y={4} width={18} height={13.5} rx={1.5} />
      <path d="M5.75 11.5h2.5l1.5-3.5 2.5 6 1.5-2.5h3M9 20.75h6M12 17.5v3.25" />
      <circle data-part="led" cx={17.5} cy={11.5} r={1.25} />
    </>
  ),
  account: (
    <>
      <circle data-part="plane" cx={12} cy={11} r={2.75} />
      <rect x={4.5} y={3} width={15} height={18} rx={1.5} />
      <circle cx={12} cy={11} r={2.75} />
      <path d="M7.75 18a4.25 4.25 0 0 1 8.5 0" />
      <rect data-part="led" x={10} y={5.25} width={4} height={1.5} />
    </>
  ),
  addOns: (
    <>
      <path data-part="plane" d="M4 8.5h16v12H4Z" />
      <path d="M4 8.5h16v12H4ZM8 8.5V4.5h8v4M10 4.5v2M12 4.5v2M14 4.5v2M7.5 12.5h9M7.5 16h5" />
      <rect data-part="led" x={14.5} y={15} width={2} height={2} />
    </>
  ),
} satisfies Record<string, React.ReactElement>;

type NavIconName = keyof typeof DRAWINGS;

/**
 * One area's icon. Decorative: the rail item's label or the index's heading names it. `rail` is
 * 28px (24px in the compact density); `masthead` is the large drawing over the index, its line kept
 * near the rail's weight rather than scaled up with it.
 */
function NavIcon({
  name,
  size = "rail",
  className,
}: {
  name: NavIconName;
  size?: "rail" | "masthead";
  className?: string;
}) {
  return (
    <svg
      data-slot="icon"
      data-nav-icon={name}
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={size === "masthead" ? 0.85 : 1.5}
      strokeLinecap="square"
      strokeLinejoin="miter"
      className={cn(
        size === "masthead" ? "size-14" : "size-7 compact:size-6",
        "shrink-0",
        className,
      )}
    >
      {DRAWINGS[name]}
    </svg>
  );
}

export { NavIcon };
export type { NavIconName };
