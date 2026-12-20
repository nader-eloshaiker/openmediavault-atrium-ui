// SPDX-License-Identifier: GPL-3.0-or-later
// An opened 3.5" hard disk seen from above at a slight angle (owner, 2026-12-19): the sign-in page's
// picture, after the photograph of an opened disk behind openmediavault's own sign-in. Drawn, not
// photographed: the platter with its tracks, the spindle's clamp with its ring of screws, the head arm
// reaching across the platter from its pivot, the coil and magnet behind the pivot, the ramp the head
// parks on, the flex cable, and the case drawn from its edges only. The disk is the hero; the case is
// its outline and a wall.
//
// Inks: the mechanism in Racing blue (`brand`) over the mirror of the platter (`art-platter`), the case
// and its parts in brushed metal (`art-metal`, the wall a shade darker, `art-metal-shade`; owner,
// 2026-12-20: white on white read washed out), the secondary lines in the picture inks (`art-line`,
// `art-faint`). All opaque, so what is behind the drawing stays behind it. JSX from constants, no
// string of SVG (UI-2). Decorative: `aria-hidden`.
//
// On arrival the head arm swings in once from its park position on the ramp to its track (an event
// plays once, foundation 7.2). The motion is css-ui-style's `src/open-disk.css`, keyed on `data-slot`
// and `data-part`; the park angle is geometry, set through React's `style` (the CSSOM, never markup,
// UI-1). Under reduced motion the arm is on its track from the start.
//
// The sign-in scene (owner, 2026-12-20: "some kind of modern gradient … NAS themed and playful"): the
// light on the platter is a sheen, two broad lobes round the spindle that run from Racing blue into
// Volt, as light lies on a spinning disk; with `field` it carries on across the page under the tracks,
// fading outwards. The hub turns, with Debian's swirl on it, and with `field` the disk's lid lies under
// it, in metal with a paper label (`surface`, words in `foreground`) carrying
// openmediavault's mark (open-disk-marks.ts), solid enough to read beside the disk. The spin is the disk's state, so it loops; it
// stops under reduced motion.
import * as React from "react";
import { cn } from "../../utils";
import { animateElement, curveAt, durationAt } from "../motion/motion-tokens";
import { reducedMotionAt } from "../motion/reduced-motion";
import { DEBIAN_SWIRL, OMV_MARK } from "./open-disk-marks";
import {
  ARM_LENGTH,
  ARM_PARK_DEG,
  ARM_REST_DEG,
  armAngle,
  DISK_CASE,
  HEAD_TRACK,
  headAt,
  matrixTransform,
  openDiskLayout,
  PARK_TRACK,
  PIVOT,
  PLATTER,
  sectorPath,
  WALL_DEPTH,
} from "./open-disk-picture-model";

const LAYOUT = openDiskLayout();
const PLAN = matrixTransform(LAYOUT.matrix);

/** The screws round the case's rim: the corners and the middle of each long side. */
const CASE_SCREWS: readonly [number, number][] = [
  [5.5, 5.5],
  [DISK_CASE.w - 5.5, 5.5],
  [5.5, DISK_CASE.l - 5.5],
  [DISK_CASE.w - 5.5, DISK_CASE.l - 5.5],
  [4.5, 104],
  [DISK_CASE.w - 4.5, 70],
];

/** The clamp's screws, six round the spindle. */
const CLAMP_SCREWS = Array.from({ length: 6 }, (_, i) => {
  const t = ((i * 60 + 30) * Math.PI) / 180;
  return [PLATTER.cx + 9.5 * Math.cos(t), PLATTER.cy + 9.5 * Math.sin(t)];
});

/** The ramp the head parks on, just off the platter's rim, along the radius. */
const PARK = headAt(PARK_TRACK);
const RAMP_DEG =
  (Math.atan2(PARK.y - PLATTER.cy, PARK.x - PLATTER.cx) * 180) / Math.PI;

/** The coil swings over the magnet: the magnet spans the coil's whole sweep. */
const COIL_REACH = 17;
const COIL_HALF_DEG = 32;
const MAGNET = sectorPath(
  7.5,
  COIL_REACH + 3,
  ARM_REST_DEG + 180 + ARM_PARK_DEG - COIL_HALF_DEG - 6,
  ARM_REST_DEG + 180 + COIL_HALF_DEG + 6,
);

/** The coil's fan behind the pivot and its window, in the arm's own frame (the arm along +x). */
function fan(inner: number, outer: number, halfDeg: number): string {
  const t = (halfDeg * Math.PI) / 180;
  const at = (r: number, side: number) =>
    `${(-r * Math.cos(t)).toFixed(2)} ${(side * r * Math.sin(t)).toFixed(2)}`;
  const ri = String(inner);
  const ro = String(outer);
  return `M${at(inner, -1)} L${at(outer, -1)} A${ro} ${ro} 0 0 0 ${at(outer, 1)} L${at(inner, 1)} A${ri} ${ri} 0 0 1 ${at(inner, -1)} Z`;
}
const COIL = fan(6.5, COIL_REACH, COIL_HALF_DEG);
const COIL_WINDOW = fan(9.5, COIL_REACH - 3.5, COIL_HALF_DEG - 12);

/** The arm, from the pivot to the head, tapering, with its slot and the slider at its end. */
const HEAD = ARM_LENGTH;
const ARM_BODY = `M5 -5.6 L${String(HEAD - 14)} -2.4 Q${String(HEAD - 11)} 0 ${String(HEAD - 14)} 2.4 L5 5.6 Z`;
const ARM_SLOT = `M15 -1.9 L${String(HEAD - 26)} -1 A1 1 0 0 1 ${String(HEAD - 26)} 1 L15 1.9 A1.9 1.9 0 0 1 15 -1.9 Z`;
const SUSPENSION = `M${String(HEAD - 13)} -1.3 L${String(HEAD - 1.5)} -0.7 M${String(HEAD - 13)} 1.3 L${String(HEAD - 1.5)} 0.7`;

/**
 * The tracks the head seeks to, one per keystroke, in turn: spread over the platter so each seek is a
 * visible move, never two alike in a row. Radii in the platter's own units, inside its tracked band.
 */
const SEEK_TRACKS = [34, 23, 38, 27, 21, 36, 31, 25, 39] as const;

/** The arm's turn from its rest track to the track for `seek` (0: the rest track). */
function seekAngle(seek: number): number {
  const track =
    seek <= 0 ? HEAD_TRACK : SEEK_TRACKS[(seek - 1) % SEEK_TRACKS.length];
  return armAngle(headAt(track ?? HEAD_TRACK)) - ARM_REST_DEG;
}

/**
 * The sheen: a ring round the spindle cut into narrow sectors, each lit by where it faces. Light on a
 * spinning platter lies in two lobes opposite each other, the Racing blue one the brighter. With
 * `volt`, the far lobe is a narrow Volt highlight instead, as on the platter itself; on the page it
 * stays blue, because a faint lime over a dark ground turns olive. Never a blend of the two (that
 * passes through teal). `weight` is how lit a sector is, 0 to 1.
 */
const SHEEN_FACING = -38;
const SHEEN_STEPS = 240;
function sheen(inner: number, outer: number, volt: boolean) {
  const rad = Math.PI / 180;
  const at = (r: number, deg: number) =>
    `${(r * Math.cos(deg * rad)).toFixed(2)} ${(r * Math.sin(deg * rad)).toFixed(2)}`;
  return Array.from({ length: SHEEN_STEPS }, (_, i) => {
    const from = (i * 360) / SHEEN_STEPS;
    const to = ((i + 1) * 360) / SHEEN_STEPS;
    const facing = ((from + to) / 2 - SHEEN_FACING) * rad;
    const lobe = (1 + Math.cos(2 * facing)) / 2;
    const far = Math.cos(facing) < 0;
    const o = String(outer);
    const n = String(inner);
    return {
      key: i,
      d: `M${at(inner, from)} L${at(outer, from)} A${o} ${o} 0 0 1 ${at(outer, to)} L${at(inner, to)} A${n} ${n} 0 0 0 ${at(inner, from)} Z`,
      volt: volt && far,
      weight:
        volt && far
          ? lobe ** 12 * 0.85
          : lobe ** 2.6 * (far ? 0.55 : 1) * (volt ? 0.5 : 1),
    };
  });
}

/** The sheen's colour and strength for one sector, through the CSSOM (React's `style`, UI-1). */
function sheenStyle(volt: boolean, weight: number): React.CSSProperties {
  return {
    fill: volt ? "var(--theme-action)" : "var(--theme-brand)",
    fillOpacity: weight.toFixed(3),
  };
}

/**
 * The disk's tracks carried out past its case across the page, on the platter's own plane (owner,
 * 2026-12-20: the sign-in page "looks very barren, it needs some kind of background"). Each ring a
 * little wider apart than the last; every fifth in the brand's line, the rest faint, fading outwards.
 */
const FIELD = Array.from({ length: 30 }, (_, k) => ({
  r: PLATTER.r + 12 + 10 * k + 0.9 * k * k,
  brand: k % 5 === 4,
  opacity: Math.max(0.15, 0.9 - k * 0.028),
}));

const PLATTER_SHEEN = sheen(15, PLATTER.r, true);
const FIELD_SHEEN_REACH = (FIELD.at(-1)?.r ?? PLATTER.r) * 0.8;
const FIELD_SHEEN = sheen(PLATTER.r, FIELD_SHEEN_REACH, false);

/** The swirl on the hub, centred on the spindle, 13 units tall. */
const SWIRL_SCALE = 13 / DEBIAN_SWIRL.height;
const SWIRL_PLACE = `translate(${(-(DEBIAN_SWIRL.width * SWIRL_SCALE) / 2).toFixed(2)} -6.5) scale(${SWIRL_SCALE.toFixed(4)})`;

/** The lid, set down under the disk to its left, and its label: the mark, the name and a barcode. */
const LID_PLACE = "translate(-58 -12) rotate(-6)";
const LABEL = { x: 5, y: 14, width: 48, height: 30 } as const;
const MARK_SCALE = 0.3;
const BARCODE = [
  1, 0.5, 0.5, 1.5, 0.5, 1, 0.5, 0.5, 1.5, 1, 0.5, 0.5, 1, 1.5, 0.5, 1,
].reduce<{ x: number; w: number }[]>((bars, w, i) => {
  const last = bars.at(-1);
  const x = last ? last.x + last.w + (i % 3 === 0 ? 1 : 0.7) : 0;
  return [...bars, { x, w }];
}, []);

type OpenDiskPictureProps = Omit<React.ComponentProps<"svg">, "children"> & {
  /** The disk's tracks continued across what is behind the picture, as a backdrop. */
  field?: boolean;
  /**
   * Counts the keys typed beside the picture: each new value moves the head to another track and
   * settles it there, as a disk seeks when it writes; 0 brings it back to its rest track.
   */
  seek?: number;
};

/** The opened hard disk. Decorative; give it its column's width through `className`. */
function OpenDiskPicture({
  className,
  field = false,
  seek = 0,
  ...props
}: OpenDiskPictureProps) {
  const { width, height, wallEdges } = LAYOUT;
  const seekRef = React.useRef<SVGGElement>(null);
  // The mask's ids: unique on the page, and plain enough for `url(#…)`.
  const uid = `open-disk-${React.useId().replace(/[^a-zA-Z0-9-]/g, "")}`;
  const angleRef = React.useRef(0);

  // A seek is an event: the head moves on the settle curve from where it is to its new track. Under
  // reduced motion it does not move.
  React.useEffect(() => {
    const group = seekRef.current;
    if (!group || reducedMotionAt(group)) {
      return;
    }
    const from = angleRef.current;
    const to = seekAngle(seek);
    angleRef.current = to;
    if (from === to) {
      return;
    }
    animateElement(
      group,
      [{ rotate: `${from.toFixed(2)}deg` }, { rotate: `${to.toFixed(2)}deg` }],
      {
        duration: durationAt(group, "--duration-base"),
        easing: curveAt(group, "--ease-settle"),
        fill: "forwards",
      },
    );
  }, [seek]);

  return (
    <svg
      aria-hidden="true"
      data-slot="open-disk-picture"
      viewBox={`0 0 ${width.toFixed(2)} ${height.toFixed(2)}`}
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={1.5}
      className={cn(
        "block h-auto w-full",
        field && "overflow-visible",
        className,
      )}
      {...props}
    >
      {field ? (
        <g data-part="field" transform={PLAN}>
          <defs>
            <radialGradient
              id={`${uid}-fade`}
              gradientUnits="userSpaceOnUse"
              cx={0}
              cy={0}
              r={FIELD_SHEEN_REACH}
            >
              <stop
                offset={0.05}
                className="[stop-color:#fff]"
                stopOpacity={1}
              />
              <stop
                offset={0.35}
                className="[stop-color:#fff]"
                stopOpacity={0.45}
              />
              <stop offset={1} className="[stop-color:#fff]" stopOpacity={0} />
            </radialGradient>
            <mask
              id={`${uid}-reach`}
              maskUnits="userSpaceOnUse"
              x={-FIELD_SHEEN_REACH}
              y={-FIELD_SHEEN_REACH}
              width={FIELD_SHEEN_REACH * 2}
              height={FIELD_SHEEN_REACH * 2}
            >
              <circle r={FIELD_SHEEN_REACH} fill={`url(#${uid}-fade)`} />
            </mask>
          </defs>
          <g
            data-part="field-sheen"
            transform={`translate(${String(PLATTER.cx)} ${String(PLATTER.cy)})`}
            mask={`url(#${uid}-reach)`}
            className="opacity-30 dark:opacity-40"
          >
            {FIELD_SHEEN.map((part) => (
              <path
                key={part.key}
                d={part.d}
                style={sheenStyle(part.volt, part.weight)}
              />
            ))}
          </g>
          {FIELD.map((ring) => (
            <circle
              key={ring.r}
              cx={PLATTER.cx}
              cy={PLATTER.cy}
              r={ring.r}
              strokeWidth={1}
              strokeOpacity={ring.brand ? ring.opacity * 0.5 : ring.opacity}
              className={ring.brand ? "stroke-brand" : "stroke-art-faint"}
            />
          ))}
        </g>
      ) : null}
      {field ? (
        <g data-part="lid" transform={PLAN} className="max-lg:hidden">
          <g transform={LID_PLACE}>
            <rect
              width={DISK_CASE.w}
              height={DISK_CASE.l}
              rx={DISK_CASE.r}
              className="fill-art-metal stroke-art-line"
            />
            <rect
              x={2.5}
              y={2.5}
              width={DISK_CASE.w - 5}
              height={DISK_CASE.l - 5}
              rx={DISK_CASE.r - 2.5}
              strokeWidth={1}
              className="stroke-art-line"
            />
            {CASE_SCREWS.map(([x, y]) => (
              <circle
                key={`${String(x)} ${String(y)}`}
                cx={x}
                cy={y}
                r={1.6}
                strokeWidth={1}
                className="stroke-art-line"
              />
            ))}
            <g
              data-part="label"
              transform={`translate(${String(LABEL.x)} ${String(LABEL.y)})`}
            >
              <rect
                width={LABEL.width}
                height={LABEL.height}
                rx={1.5}
                strokeWidth={1}
                className="fill-surface stroke-art-line"
              />
              <g
                data-part="omv-mark"
                transform={`translate(4 4) scale(${String(MARK_SCALE)})`}
              >
                <rect
                  width={OMV_MARK.frame.width}
                  height={OMV_MARK.frame.height}
                  rx={OMV_MARK.frame.r}
                  strokeWidth={1.25}
                  className="stroke-brand"
                />
                {OMV_MARK.bays.map((bay) => (
                  <g key={bay.y}>
                    <rect
                      x={bay.x}
                      y={bay.y}
                      width={bay.width}
                      height={bay.height}
                      rx={bay.r}
                      className="fill-brand"
                    />
                    <circle
                      cx={bay.lamp.cx}
                      cy={bay.lamp.cy}
                      r={bay.lamp.r}
                      className="fill-surface"
                    />
                  </g>
                ))}
              </g>
              <g data-part="barcode" transform="translate(21 5)">
                {BARCODE.map((bar) => (
                  <rect
                    key={bar.x}
                    x={bar.x}
                    width={bar.w}
                    height={10}
                    className="fill-foreground"
                  />
                ))}
              </g>
              <text
                x={4}
                y={25}
                fontSize={5.2}
                fontWeight={600}
                className="fill-foreground"
              >
                openmediavault
              </text>
            </g>
          </g>
        </g>
      ) : null}
      {/* The wall: the case's outline again, lower, and the two lines where its sides turn away. */}
      <g transform={`translate(0 ${String(WALL_DEPTH)})`}>
        <g transform={PLAN}>
          <rect
            data-part="wall"
            width={DISK_CASE.w}
            height={DISK_CASE.l}
            rx={DISK_CASE.r}
            className="fill-art-metal-shade stroke-art-line"
          />
        </g>
      </g>
      {wallEdges.map(([top, bottom]) => (
        <line
          key={`${top.x.toFixed(2)}`}
          data-part="wall-edge"
          x1={top.x}
          y1={top.y}
          x2={bottom.x}
          y2={bottom.y}
          className="stroke-art-line"
        />
      ))}
      <g transform={PLAN}>
        {/* The case's top and the lip inside it. */}
        <rect
          data-part="case"
          width={DISK_CASE.w}
          height={DISK_CASE.l}
          rx={DISK_CASE.r}
          className="fill-art-metal stroke-art-line"
        />
        <rect
          data-part="lip"
          x={2.5}
          y={2.5}
          width={DISK_CASE.w - 5}
          height={DISK_CASE.l - 5}
          rx={DISK_CASE.r - 2.5}
          strokeWidth={1}
          className="stroke-art-faint"
        />
        {CASE_SCREWS.map(([x, y]) => (
          <circle
            key={`${String(x)} ${String(y)}`}
            data-part="case-screw"
            cx={x}
            cy={y}
            r={1.6}
            strokeWidth={1}
            className="stroke-art-line"
          />
        ))}

        {/* The flex cable from the actuator to its connector at the end of the case. */}
        <path
          data-part="cable"
          d={`M${String(PIVOT.x - 4)} ${String(PIVOT.y + 8)} C${String(PIVOT.x - 10)} ${String(PIVOT.y + 22)} 52 ${String(PIVOT.y + 8)} 44 ${String(DISK_CASE.l - 12)}`}
          strokeWidth={4}
          className="stroke-art-faint"
        />
        <rect
          data-part="connector"
          x={34}
          y={DISK_CASE.l - 13}
          width={20}
          height={6}
          rx={1.5}
          className="fill-art-metal-shade stroke-art-line"
        />

        {/* The magnet the coil swings over. */}
        <path
          data-part="magnet"
          d={MAGNET}
          strokeWidth={1}
          className="stroke-art-line"
        />

        {/* The platter, its tracks, and the spindle's clamp with its screws. */}
        <circle
          data-part="platter"
          cx={PLATTER.cx}
          cy={PLATTER.cy}
          r={PLATTER.r}
          strokeWidth={2}
          className="fill-art-platter stroke-brand"
        />
        <g
          data-part="sheen"
          transform={`translate(${String(PLATTER.cx)} ${String(PLATTER.cy)})`}
          className="dark:opacity-90"
        >
          {PLATTER_SHEEN.map((part) => (
            <path
              key={part.key}
              d={part.d}
              style={sheenStyle(part.volt, part.weight)}
            />
          ))}
        </g>
        {[40, 33, 26, 20].map((r) => (
          <circle
            key={r}
            data-part="track"
            cx={PLATTER.cx}
            cy={PLATTER.cy}
            r={r}
            strokeWidth={1}
            className="stroke-art-faint"
          />
        ))}
        {/* The hub: the clamp, its screws and the swirl on the spindle, turning as the disk spins. */}
        <g transform={`translate(${String(PLATTER.cx)} ${String(PLATTER.cy)})`}>
          <g data-part="spin">
            <circle
              data-part="clamp"
              r={14}
              className="fill-art-metal stroke-brand"
            />
            {CLAMP_SCREWS.map(([x = 0, y = 0]) => (
              <circle
                key={`${x.toFixed(2)} ${y.toFixed(2)}`}
                data-part="clamp-screw"
                cx={x - PLATTER.cx}
                cy={y - PLATTER.cy}
                r={1.5}
                strokeWidth={1.25}
                className="stroke-brand"
              />
            ))}
            <path
              data-part="swirl"
              transform={SWIRL_PLACE}
              d={DEBIAN_SWIRL.d}
              className="fill-brand"
            />
          </g>
        </g>

        {/* The ramp the head parks on, at the rim. */}
        <g
          transform={`translate(${PARK.x.toFixed(2)} ${PARK.y.toFixed(2)}) rotate(${RAMP_DEG.toFixed(2)})`}
        >
          <rect
            data-part="ramp"
            x={-3}
            y={-4}
            width={8}
            height={8}
            rx={1.5}
            className="fill-art-metal-shade stroke-art-line"
          />
        </g>

        {/* The arm about its pivot: it swings in from the ramp on arrival (open-disk.css). */}
        <g transform={`translate(${String(PIVOT.x)} ${String(PIVOT.y)})`}>
          <g
            data-part="arm"
            style={
              {
                "--open-disk-park": `${ARM_PARK_DEG.toFixed(2)}deg`,
              } as React.CSSProperties
            }
          >
            <g ref={seekRef} data-part="seek">
              <g transform={`rotate(${ARM_REST_DEG.toFixed(2)})`}>
                <path d={COIL} className="fill-art-metal stroke-brand" />
                <path
                  d={COIL_WINDOW}
                  strokeWidth={1}
                  className="stroke-brand"
                />
                <path d={ARM_BODY} className="fill-art-metal stroke-brand" />
                <path d={ARM_SLOT} strokeWidth={1} className="stroke-brand" />
                <path
                  d={SUSPENSION}
                  strokeWidth={1.25}
                  className="stroke-brand"
                />
                <rect
                  data-part="head"
                  x={HEAD - 2.5}
                  y={-2}
                  width={5}
                  height={4}
                  rx={1}
                  className="fill-brand stroke-brand"
                />
                <circle r={6.5} className="fill-art-metal stroke-brand" />
                <circle r={2.5} strokeWidth={1.25} className="stroke-brand" />
              </g>
            </g>
          </g>
        </g>
      </g>
    </svg>
  );
}

export { OpenDiskPicture };
export type { OpenDiskPictureProps };
