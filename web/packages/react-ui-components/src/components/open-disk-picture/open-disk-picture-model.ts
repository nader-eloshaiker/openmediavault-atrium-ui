// SPDX-License-Identifier: GPL-3.0-or-later
// The geometry of the opened hard disk (sign-in, owner 2026-12-19), apart from the drawing so it can be
// checked: the parts are laid out on the plan of a 3.5" drive in millimetres (101.6 by 147mm, rounded),
// then the plan is turned a little and tilted away from the reader, so the drive is seen from above at
// a slight angle. The tilt is one affine matrix on the plan's group; the case's side wall is the plan's
// outline again a few units lower, and the two lines where the wall's sides turn out of view.

/** A point on the plan or on the drawing. */
export interface Point {
  x: number;
  y: number;
}

/** The case's outline on the plan: a 3.5" drive's top, with its rounded corners. */
export const DISK_CASE = { w: 102, l: 146, r: 7 } as const;

/** The platter: 95mm across, towards the top end of the case, as in the drive. */
export const PLATTER = { cx: 51, cy: 53, r: 46 } as const;

/** The actuator's pivot, below the platter at the side, and the arm's length to the head. */
export const PIVOT: Point = { x: 76, y: 114 };
export const ARM_LENGTH = 60;

/** Where the head rests on the platter (its distance from the spindle) and where it parks off it. */
export const HEAD_TRACK = 29;
export const PARK_TRACK = PLATTER.r + 5;

/** The plan turned this many degrees and tilted to this share of its depth. */
const TURN_DEG = -14;
const TILT = 0.84;
/** The case's side wall, in the drawing's units under the top's outline. */
export const WALL_DEPTH = 9;
/** Space round the drawing inside its box, in the drawing's units. */
const MARGIN = 4;

const RAD = Math.PI / 180;

/**
 * Where the head lies when it is `track` from the spindle: the arm's end on the circle round the
 * pivot that meets the circle of that track, on the side away from the pivot's edge of the case.
 */
export function headAt(track: number): Point {
  const dx = PLATTER.cx - PIVOT.x;
  const dy = PLATTER.cy - PIVOT.y;
  const d = Math.hypot(dx, dy);
  const a = (ARM_LENGTH ** 2 - track ** 2 + d ** 2) / (2 * d);
  const h = Math.sqrt(Math.max(0, ARM_LENGTH ** 2 - a ** 2));
  const ux = dx / d;
  const uy = dy / d;
  const bx = PIVOT.x + a * ux;
  const by = PIVOT.y + a * uy;
  const one = { x: bx - h * uy, y: by + h * ux };
  const other = { x: bx + h * uy, y: by - h * ux };
  return one.x < other.x ? one : other;
}

/** The arm's direction from the pivot to `head`, in degrees (clockwise on the plan from +x). */
export function armAngle(head: Point): number {
  return Math.atan2(head.y - PIVOT.y, head.x - PIVOT.x) / RAD;
}

/** The arm at rest on its track, and how far it turns from its park position to get there. */
export const ARM_REST_DEG = armAngle(headAt(HEAD_TRACK));
export const ARM_PARK_DEG = armAngle(headAt(PARK_TRACK)) - ARM_REST_DEG;

/** An affine matrix as SVG writes it: x' = a x + c y + e, y' = b x + d y + f. */
export interface Matrix {
  a: number;
  b: number;
  c: number;
  d: number;
  e: number;
  f: number;
}

/** The turn and the tilt, about the case's centre, before the drawing is moved into its box. */
function linear(): Omit<Matrix, "e" | "f"> {
  const cos = Math.cos(TURN_DEG * RAD);
  const sin = Math.sin(TURN_DEG * RAD);
  return { a: cos, b: TILT * sin, c: -sin, d: TILT * cos };
}

function apply(m: Omit<Matrix, "e" | "f">, p: Point): Point {
  return { x: m.a * p.x + m.c * p.y, y: m.b * p.x + m.d * p.y };
}

/** Points round the case's outline on the plan, corner arcs included, `steps` per corner. */
export function caseOutline(steps = 12): Point[] {
  const { w, l, r } = DISK_CASE;
  const corners: [number, number, number][] = [
    [w - r, r, -90],
    [w - r, l - r, 0],
    [r, l - r, 90],
    [r, r, 180],
  ];
  const points: Point[] = [];
  for (const [cx, cy, start] of corners) {
    for (let i = 0; i <= steps; i++) {
      const t = (start + (90 * i) / steps) * RAD;
      points.push({ x: cx + r * Math.cos(t), y: cy + r * Math.sin(t) });
    }
  }
  return points;
}

/** Everything the drawing needs from the projection. */
export interface OpenDiskLayout {
  /** The plan's matrix, the drawing's box moved in. */
  matrix: Matrix;
  /** The box: `0 0 width height`. */
  width: number;
  height: number;
  /** The two lines where the side wall turns out of view, from the top's outline down. */
  wallEdges: [Point, Point][];
}

/** The projection and the box it fills: the top's outline, the wall under it, and the margin. */
export function openDiskLayout(): OpenDiskLayout {
  const m = linear();
  const outline = caseOutline().map((p) => apply(m, p));
  const xs = outline.map((p) => p.x);
  const ys = outline.map((p) => p.y);
  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  const e = MARGIN - minX;
  const f = MARGIN - minY;
  const width = Math.max(...xs) - minX + 2 * MARGIN;
  const height = Math.max(...ys) - minY + WALL_DEPTH + 2 * MARGIN;
  const left = outline.reduce((best, p) => (p.x < best.x ? p : best));
  const right = outline.reduce((best, p) => (p.x > best.x ? p : best));
  const edge = (p: Point): [Point, Point] => [
    { x: p.x + e, y: p.y + f },
    { x: p.x + e, y: p.y + f + WALL_DEPTH },
  ];
  return {
    matrix: { ...m, e, f },
    width,
    height,
    wallEdges: [edge(left), edge(right)],
  };
}

/** An SVG `transform` for a matrix, rounded to what can be seen. */
export function matrixTransform(m: Matrix): string {
  const n = (v: number) => String(Math.round(v * 10000) / 10000);
  return `matrix(${n(m.a)} ${n(m.b)} ${n(m.c)} ${n(m.d)} ${n(m.e)} ${n(m.f)})`;
}

/**
 * A ring sector round the pivot on the plan, from `from` to `to` degrees, between two radii: the
 * magnet the actuator's coil swings over.
 */
export function sectorPath(
  inner: number,
  outer: number,
  from: number,
  to: number,
): string {
  const at = (r: number, deg: number) => {
    const x = PIVOT.x + r * Math.cos(deg * RAD);
    const y = PIVOT.y + r * Math.sin(deg * RAD);
    return `${x.toFixed(2)} ${y.toFixed(2)}`;
  };
  const large = to - from > 180 ? 1 : 0;
  return [
    `M${at(outer, from)}`,
    `A${String(outer)} ${String(outer)} 0 ${String(large)} 1 ${at(outer, to)}`,
    `L${at(inner, to)}`,
    `A${String(inner)} ${String(inner)} 0 ${String(large)} 0 ${at(inner, from)}`,
    "Z",
  ].join(" ");
}
