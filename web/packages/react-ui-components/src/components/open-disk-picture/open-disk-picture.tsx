// SPDX-License-Identifier: GPL-3.0-or-later
// An opened 3.5" hard disk seen from above at a slight angle (owner, 2026-12-19): the sign-in page's
// picture, after the photograph of an opened disk behind openmediavault's own sign-in. Drawn, not
// photographed: the platter with its tracks, the spindle's clamp with its ring of screws, the head arm
// reaching across the platter from its pivot, the coil and magnet behind the pivot, the ramp the head
// parks on, the flex cable, and the case drawn from its edges only. The disk is the hero; the case is
// its outline and a wall. Seen in perspective (open-disk-picture-model.ts): the far end is smaller
// than the near end, as a camera sees it, not drawn parallel as a CAD view is.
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
import {
  BOARD,
  BOARD_AT,
  chipPins,
  CHIPS,
  HOLES,
  PASSIVES,
  TRACES,
} from "./open-disk-board";
import { DEBIAN_SWIRL, OMV_MARK } from "./open-disk-marks";
import {
  ARM_LENGTH,
  ARM_PARK_DEG,
  ARM_REST_DEG,
  armAngle,
  CASE_HEIGHT,
  circlePoints,
  compose,
  DISK_CASE,
  HEAD_TRACK,
  headAt,
  hull,
  type Matrix,
  matrixTransform,
  openDiskLayout,
  PARK_TRACK,
  pathThrough,
  pathThroughGaps,
  PIVOT,
  placed,
  PLATTER,
  type Point,
  roundedRect,
  sectorPath,
} from "./open-disk-picture-model";

const LAYOUT = openDiskLayout();

/** A small part drawn on the plan, placed by `place` and seen through the camera where it lies. */
function seen(at: Point, place?: Matrix, z?: number): string {
  const local = LAYOUT.localAt(at, z);
  return matrixTransform(place ? compose(local, place) : local);
}

/** Where `place` puts a point of a part on the plan. */
function on(m: Matrix, p: Point): Point {
  return { x: m.a * p.x + m.c * p.y + m.e, y: m.b * p.x + m.d * p.y + m.f };
}

/** An outline on the plan, projected point by point, at height `z` (the case's top by default). */
function outline(points: readonly Point[], z?: number): string {
  return pathThrough(points.map((p) => LAYOUT.project(p, z)));
}

/** One turn of the hub, as css-ui-style's open-disk.css runs it (`open-disk-spin`). */
const SPIN_MS = 9000;
const SPINDLE: Point = { x: PLATTER.cx, y: PLATTER.cy };
const SPINDLE_PLAN = SPINDLE;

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

/**
 * Where the arm is seen from: two fifths of the way from the pivot to the head at rest, so the pivot
 * and the head both land within about a unit of where the camera puts them as the arm swings.
 */
const ARM_SEEN = ((head: Point) => ({
  x: PIVOT.x + (head.x - PIVOT.x) * 0.4,
  y: PIVOT.y + (head.y - PIVOT.y) * 0.4,
}))(headAt(HEAD_TRACK));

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
  const plan = (r: number, deg: number): Point => ({
    x: PLATTER.cx + r * Math.cos(deg * rad),
    y: PLATTER.cy + r * Math.sin(deg * rad),
  });
  // Out to `outer`, or as far as the camera can draw on that side (the field's near side).
  const reach = (deg: number) => {
    let r = outer;
    while (r > inner && LAYOUT.projectNear(plan(r, deg)) === null) {
      r *= 0.97;
    }
    return r;
  };
  return Array.from({ length: SHEEN_STEPS }, (_, i) => {
    const from = (i * 360) / SHEEN_STEPS;
    const to = ((i + 1) * 360) / SHEEN_STEPS;
    const facing = ((from + to) / 2 - SHEEN_FACING) * rad;
    const lobe = (1 + Math.cos(2 * facing)) / 2;
    const far = Math.cos(facing) < 0;
    const r = Math.min(reach(from), reach(to));
    return {
      key: i,
      d: outline([
        plan(inner, from),
        plan(r, from),
        plan(r, (2 * from + to) / 3),
        plan(r, (from + 2 * to) / 3),
        plan(r, to),
        plan(inner, to),
      ]),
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
const FIELD = Array.from({ length: 30 }, (_, k) => {
  const r = PLATTER.r + 12 + 10 * k + 0.9 * k * k;
  return {
    r,
    d: pathThroughGaps(
      circlePoints(PLATTER.cx, PLATTER.cy, r, 180).map((p) =>
        LAYOUT.projectNear(p),
      ),
    ),
    brand: k % 5 === 4,
    opacity: Math.max(0.1, 0.6 - k * 0.02),
  };
});

const PLATTER_SHEEN = sheen(15, PLATTER.r, true);
const FIELD_SHEEN_REACH = (FIELD.at(-1)?.r ?? PLATTER.r) * 0.8;
const FIELD_SHEEN = sheen(PLATTER.r, FIELD_SHEEN_REACH, false);

/** The swirl on the hub, centred on the spindle, 13 units tall. */
const SWIRL_SCALE = 13 / DEBIAN_SWIRL.height;
const SWIRL_PLACE = `translate(${(-(DEBIAN_SWIRL.width * SWIRL_SCALE) / 2).toFixed(2)} -6.5) scale(${SWIRL_SCALE.toFixed(4)})`;

/** The lid, set down under the disk to its left, and its label: the mark, the name and a barcode. */
const LID_PLACE = placed(-58, -12, -6);
const LABEL = { x: 5, y: 14, width: 48, height: 30 } as const;
const LID = roundedRect(0, 0, DISK_CASE.w, DISK_CASE.l, DISK_CASE.r).map((p) =>
  on(LID_PLACE, p),
);
/**
 * The lid as a drive's top cover is pressed (owner, 2026-12-20: "not typically flat"): a raised top
 * inside a flat rim, pockets where the screws sink below it, a shallow ring pressed over the platter
 * and a dome over the actuator, the spindle's and the pivot's screws on top. The label stays on the
 * top where it was.
 */
const LID_RISE = 3;
const LID_TOP_PLAN = roundedRect(
  4,
  4,
  DISK_CASE.w - 8,
  DISK_CASE.l - 8,
  DISK_CASE.r - 3,
);
const LID_TOP = LID_TOP_PLAN.map((p) => on(LID_PLACE, p));
const LID_STEP = pathThrough(
  hull([
    ...LID_TOP.map((p) => LAYOUT.project(p, 0)),
    ...LID_TOP.map((p) => LAYOUT.project(p, LID_RISE)),
  ]),
);
const LID_RINGS = [
  { at: SPINDLE_PLAN, r: 44 },
  { at: PIVOT, r: 13 },
].map(({ at, r }) => ({
  r,
  d: outline(
    circlePoints(at.x, at.y, r).map((p) => on(LID_PLACE, p)),
    LID_RISE,
  ),
}));
const LID_SCREWS = [SPINDLE_PLAN, PIVOT];

/** The heads' small board on the flex cable beside the pivot, a little proud of the floor (open-disk-board.ts). */
const BOARD_PLACE = placed(BOARD_AT.x, BOARD_AT.y, BOARD_AT.deg);
const BOARD_RISE = CASE_HEIGHT + 0.8;
const boardPlan = (p: readonly [number, number]) =>
  on(BOARD_PLACE, { x: p[0], y: p[1] });
/** A shape on the board, projected point by point onto its top. */
const onBoard = (
  points: readonly (readonly [number, number])[],
  closed = true,
) =>
  pathThrough(
    points.map((p) => LAYOUT.project(boardPlan(p), BOARD_RISE)),
    closed,
  );
const BOARD_OUTLINE = roundedRect(0, 0, BOARD.w, BOARD.l, BOARD.r).map((p) =>
  on(BOARD_PLACE, p),
);
const BOARD_EDGE = pathThrough(
  hull([
    ...BOARD_OUTLINE.map((p) => LAYOUT.project(p, CASE_HEIGHT)),
    ...BOARD_OUTLINE.map((p) => LAYOUT.project(p, BOARD_RISE)),
  ]),
);
const BOARD_TOP = outline(BOARD_OUTLINE, BOARD_RISE);
const rectOn = (x: number, y: number, w: number, l: number) =>
  onBoard([
    [x, y],
    [x + w, y],
    [x + w, y + l],
    [x, y + l],
  ]);
const BOARD_CHIPS = CHIPS.map((chip) => ({
  key: `${String(chip.x)} ${String(chip.y)}`,
  body: rectOn(chip.x, chip.y, chip.w, chip.l),
  pins: chipPins(chip)
    .map((pin) => onBoard(pin, false))
    .join(" "),
}));
const BOARD_PASSIVES = PASSIVES.map(([x, y, across]) =>
  across ? rectOn(x, y, 2.8, 1.4) : rectOn(x, y, 1.4, 2.8),
).join(" ");
const BOARD_TRACES = TRACES.map((trace) => onBoard(trace, false)).join(" ");
const BOARD_VIAS = TRACES.map((trace) => trace.at(-1) ?? [0, 0]);

/** The flex: from the actuator to the board's far end, and from its near end to the connector. */
const FLEX = [
  outline([
    { x: PIVOT.x - 3, y: PIVOT.y + 6 },
    { x: PIVOT.x - 6, y: PIVOT.y + 9 },
    boardPlan([BOARD.w - 3, 3]),
  ]).replace(/ Z$/, ""),
  outline([
    boardPlan([1.5, BOARD.l - 3]),
    { x: 36, y: DISK_CASE.l - 14 },
    { x: 30, y: DISK_CASE.l - 12 },
  ]).replace(/ Z$/, ""),
].join(" ");
/** The connector the flex ends at, through the case's end. */
const CONNECTOR = outline(roundedRect(14, DISK_CASE.l - 13, 18, 6, 1.5, 3));

const LABEL_PLACE = compose(LID_PLACE, placed(LABEL.x, LABEL.y, 0));
const LABEL_CENTRE = on(LABEL_PLACE, {
  x: LABEL.width / 2,
  y: LABEL.height / 2,
});

/** The case's top, its lip, the platter and its tracks, projected point by point. */
const CASE_TOP = outline(
  roundedRect(0, 0, DISK_CASE.w, DISK_CASE.l, DISK_CASE.r),
);
const CASE_LIP = outline(
  roundedRect(2.5, 2.5, DISK_CASE.w - 5, DISK_CASE.l - 5, DISK_CASE.r - 2.5),
);
const CASE_WALL = pathThrough(LAYOUT.shell);
const PLATTER_RIM = outline(circlePoints(PLATTER.cx, PLATTER.cy, PLATTER.r));
const TRACKS = [40, 33, 26, 20].map((r) => ({
  r,
  d: outline(circlePoints(PLATTER.cx, PLATTER.cy, r)),
}));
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
  const { width, height } = LAYOUT;
  const seekRef = React.useRef<SVGGElement>(null);
  // The mask's ids: unique on the page, and plain enough for `url(#…)`.
  const uid = `open-disk-${React.useId().replace(/[^a-zA-Z0-9-]/g, "")}`;
  const angleRef = React.useRef(0);
  const spinRef = React.useRef<SVGGElement>(null);

  // The hub's turn keeps time with the page, not with this drawing: every open disk on the page is at
  // the same angle, so one that stands in for another (the loading screen over the sign-in page) does
  // not jump. Its delay goes through the CSSOM (UI-1); under reduced motion the hub does not turn.
  React.useLayoutEffect(() => {
    const spin = spinRef.current;
    if (spin) {
      spin.style.animationDelay = `-${String(Math.round(performance.now() % SPIN_MS))}ms`;
    }
  }, []);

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
        <g data-part="field">
          <defs>
            <radialGradient
              id={`${uid}-fade`}
              gradientUnits="userSpaceOnUse"
              gradientTransform={seen(SPINDLE)}
              cx={PLATTER.cx}
              cy={PLATTER.cy}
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
              x={-4 * FIELD_SHEEN_REACH}
              y={-4 * FIELD_SHEEN_REACH}
              width={8 * FIELD_SHEEN_REACH}
              height={8 * FIELD_SHEEN_REACH}
            >
              <rect
                x={-4 * FIELD_SHEEN_REACH}
                y={-4 * FIELD_SHEEN_REACH}
                width={8 * FIELD_SHEEN_REACH}
                height={8 * FIELD_SHEEN_REACH}
                fill={`url(#${uid}-fade)`}
              />
            </mask>
          </defs>
          <g
            data-part="field-sheen"
            mask={`url(#${uid}-reach)`}
            className="opacity-20 dark:opacity-25"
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
            <path
              key={ring.r}
              d={ring.d}
              strokeWidth={1}
              strokeOpacity={ring.brand ? ring.opacity * 0.5 : ring.opacity}
              className={ring.brand ? "stroke-brand" : "stroke-art-faint"}
            />
          ))}
        </g>
      ) : null}
      {field ? (
        <g data-part="lid" className="max-lg:hidden">
          <path
            d={outline(LID, 0)}
            className="fill-art-metal stroke-art-line"
          />
          <path
            data-part="lid-step"
            d={LID_STEP}
            className="fill-art-metal-shade stroke-art-line"
          />
          <path
            data-part="lid-top"
            d={outline(LID_TOP, LID_RISE)}
            className="fill-art-metal stroke-art-line"
          />
          {LID_RINGS.map((ring) => (
            <path
              key={ring.r}
              data-part="lid-press"
              d={ring.d}
              strokeWidth={0.75}
              className="stroke-art-line"
            />
          ))}
          {CASE_SCREWS.map(([x, y]) => (
            <g
              key={`${String(x)} ${String(y)}`}
              data-part="lid-screw"
              transform={seen(on(LID_PLACE, { x, y }), LID_PLACE, LID_RISE)}
            >
              <circle
                cx={x}
                cy={y}
                r={3.4}
                strokeWidth={1}
                className="fill-art-metal-shade stroke-art-line"
              />
              <circle
                cx={x}
                cy={y + 0.8}
                r={1.6}
                strokeWidth={1}
                className="fill-art-metal stroke-art-line"
              />
            </g>
          ))}
          {LID_SCREWS.map(({ x, y }) => (
            <circle
              key={`${String(x)} ${String(y)}`}
              transform={seen(on(LID_PLACE, { x, y }), LID_PLACE, LID_RISE)}
              cx={x}
              cy={y}
              r={2.6}
              strokeWidth={1}
              className="fill-art-metal stroke-art-line"
            />
          ))}
          <g
            data-part="label"
            transform={seen(LABEL_CENTRE, LABEL_PLACE, LID_RISE)}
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
      ) : null}
      {/* The wall: the case seen whole, top and foot; the top is drawn over it. */}
      <path
        data-part="wall"
        d={CASE_WALL}
        className="fill-art-metal-shade stroke-art-line"
      />
      <g>
        {/* The case's top and the lip inside it. */}
        <path
          data-part="case"
          d={CASE_TOP}
          className="fill-art-metal stroke-art-line"
        />
        <path
          data-part="lip"
          d={CASE_LIP}
          strokeWidth={1}
          className="stroke-art-faint"
        />
        {CASE_SCREWS.map(([x, y]) => (
          <circle
            key={`${String(x)} ${String(y)}`}
            data-part="case-screw"
            transform={seen({ x, y })}
            cx={x}
            cy={y}
            r={1.6}
            strokeWidth={1}
            className="stroke-art-line"
          />
        ))}

        {/* The flex cable from the actuator to the heads' board, and on to the connector at the end of the case. */}
        <path
          data-part="cable"
          d={FLEX}
          strokeWidth={2.5}
          className="stroke-art-board"
        />
        <path
          data-part="connector"
          d={CONNECTOR}
          className="fill-art-metal-shade stroke-art-line"
        />
        {/* The small board that drives the heads. */}
        <g data-part="board">
          <path
            d={BOARD_EDGE}
            strokeWidth={1}
            className="fill-art-board stroke-art-line"
          />
          <path
            d={BOARD_TOP}
            strokeWidth={1}
            className="fill-art-board stroke-art-line"
          />
          <path
            data-part="traces"
            d={BOARD_TRACES}
            strokeWidth={0.5}
            className="stroke-art-trace"
          />
          {BOARD_VIAS.map(([x, y]) => (
            <circle
              key={`${String(x)} ${String(y)}`}
              transform={seen(boardPlan([x, y]), BOARD_PLACE, BOARD_RISE)}
              cx={x}
              cy={y}
              r={0.6}
              strokeWidth={0.4}
              className="fill-art-board stroke-art-trace"
            />
          ))}
          {HOLES.map(([x, y]) => (
            <circle
              key={`${String(x)} ${String(y)}`}
              transform={seen(boardPlan([x, y]), BOARD_PLACE, BOARD_RISE)}
              cx={x}
              cy={y}
              r={1.1}
              strokeWidth={0.8}
              className="fill-art-metal-shade stroke-art-pin"
            />
          ))}
          <path d={BOARD_PASSIVES} className="fill-art-pin" />
          {BOARD_CHIPS.map((chip) => (
            <g key={chip.key} data-part="chip">
              <path
                d={chip.pins}
                strokeWidth={0.5}
                className="stroke-art-pin"
              />
              <path
                d={chip.body}
                strokeWidth={0.6}
                className="fill-art-chip stroke-art-line"
              />
            </g>
          ))}
        </g>

        {/* The magnet the coil swings over. */}
        <path
          data-part="magnet"
          transform={seen(PIVOT)}
          d={MAGNET}
          strokeWidth={1}
          className="stroke-art-line"
        />

        {/* The platter, its tracks, and the spindle's clamp with its screws. */}
        <path
          data-part="platter"
          d={PLATTER_RIM}
          strokeWidth={2}
          className="fill-art-platter stroke-brand"
        />
        <g data-part="sheen" className="dark:opacity-90">
          {PLATTER_SHEEN.map((part) => (
            <path
              key={part.key}
              d={part.d}
              style={sheenStyle(part.volt, part.weight)}
            />
          ))}
        </g>
        {TRACKS.map((track) => (
          <path
            key={track.r}
            data-part="track"
            d={track.d}
            strokeWidth={1}
            className="stroke-art-faint"
          />
        ))}
        {/* The hub: the clamp, its screws and the swirl on the spindle, turning as the disk spins. */}
        <g transform={seen(SPINDLE, placed(PLATTER.cx, PLATTER.cy, 0))}>
          <g ref={spinRef} data-part="spin">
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
        <g transform={seen(PARK, placed(PARK.x, PARK.y, RAMP_DEG))}>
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
        <g transform={seen(ARM_SEEN, placed(PIVOT.x, PIVOT.y, 0))}>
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
