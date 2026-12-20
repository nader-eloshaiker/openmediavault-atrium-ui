// SPDX-License-Identifier: GPL-3.0-or-later
// The geometry of the opened hard disk (sign-in, owner 2026-12-19), apart from the drawing so it can be
// checked: the parts are laid out on the plan of a 3.5" drive in millimetres (101.6 by 147mm, rounded),
// then seen through a camera above it: the plan turned a little, tilted away from the reader, and
// drawn in perspective, so the far parts are smaller. The large outlines (the case, its wall, the
// platter, the tracks) are projected point by point; a small part is drawn on the plan inside a group
// that carries the camera's slope at its place (`localAt`), which keeps it true to within a fraction
// of a unit and lets it turn on the plan (the hub, the arm).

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

/** The plan turned this many degrees, seen from this far above the table, from this far away. */
const TURN_DEG = -14;
const ELEVATION = Math.asin(0.84);
/**
 * The camera's distance from the case's centre, in the plan's units (owner, 2026-12-20: the parallel
 * view "is basically a 3D CAD rendering"; it needs a perspective that makes the far parts smaller).
 * The far end of the case is drawn about four fifths as wide as the near end.
 */
const DISTANCE = 400;
/**
 * The camera stands to the left of the case's centre, so the case's left side wall faces it and
 * shows its depth (owner, 2026-12-20: from straight in front, that wall was edge-on and its top and
 * foot fell on one line).
 */
const CAMERA_ACROSS = -70;
/** The case's side wall, in the drawing's units under the top's outline. */
export const WALL_DEPTH = 9;
/** The case's height on the plan's scale, so its wall shows `WALL_DEPTH` deep. */
export const CASE_HEIGHT = WALL_DEPTH / Math.cos(ELEVATION);
/** How near the camera a point may lie, as a share of its distance, before it is not drawn. */
const NEAR_LIMIT = 0.75;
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

/** A point on the drawing, and how far it lies towards the camera from the case's centre. */
interface Seen extends Point {
  toward: number;
}

/** The camera, before the drawing is moved into its box: the turn, the tilt and the distance. */
function look(p: Point, z: number): Seen {
  const x = p.x - DISK_CASE.w / 2;
  const y = p.y - DISK_CASE.l / 2;
  const cos = Math.cos(TURN_DEG * RAD);
  const sin = Math.sin(TURN_DEG * RAD);
  const across = cos * x - sin * y;
  const along = sin * x + cos * y;
  const toward = along * Math.cos(ELEVATION) + z * Math.sin(ELEVATION);
  const down = along * Math.sin(ELEVATION) - z * Math.cos(ELEVATION);
  const scale = DISTANCE / (DISTANCE - toward);
  return {
    x: CAMERA_ACROSS + (across - CAMERA_ACROSS) * scale,
    y: down * scale,
    toward,
  };
}

/** Points round a rounded rectangle on the plan, corner arcs included, `steps` per corner. */
export function roundedRect(
  x: number,
  y: number,
  w: number,
  l: number,
  r: number,
  steps = 12,
): Point[] {
  const corners: [number, number, number][] = [
    [x + w - r, y + r, -90],
    [x + w - r, y + l - r, 0],
    [x + r, y + l - r, 90],
    [x + r, y + r, 180],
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

/** Points round the case's outline on the plan. */
export function caseOutline(steps = 12): Point[] {
  return roundedRect(0, 0, DISK_CASE.w, DISK_CASE.l, DISK_CASE.r, steps);
}

/** Points round a circle on the plan. */
export function circlePoints(
  cx: number,
  cy: number,
  r: number,
  steps = 96,
): Point[] {
  return Array.from({ length: steps }, (_, i) => {
    const t = (i * 360 * RAD) / steps;
    return { x: cx + r * Math.cos(t), y: cy + r * Math.sin(t) };
  });
}

/** The outline round a set of points on the drawing (Andrew's monotone chain). */
export function hull(points: Point[]): Point[] {
  const sorted = [...points].sort((p, q) => p.x - q.x || p.y - q.y);
  const cross = (o: Point, a: Point, b: Point) =>
    (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const half = (list: Point[]) => {
    const out: Point[] = [];
    for (const p of list) {
      while (
        out.length >= 2 &&
        cross(out.at(-2) as Point, out.at(-1) as Point, p) <= 0
      ) {
        out.pop();
      }
      out.push(p);
    }
    out.pop();
    return out;
  };
  return [...half(sorted), ...half([...sorted].reverse())];
}

/** Everything the drawing needs from the camera. */
export interface OpenDiskLayout {
  /** The box: `0 0 width height`. */
  width: number;
  height: number;
  /** Where a point of the plan at height `z` falls on the drawing (the top of the case by default). */
  project: (p: Point, z?: number) => Point;
  /** The same, or nothing where the point lies too near the camera to draw (the field's near side). */
  projectNear: (p: Point, z?: number) => Point | null;
  /**
   * The camera's slope at a point of the plan, as an SVG matrix: a small part drawn on the plan in a
   * group with this transform lands where the camera puts it, foreshortened as it is there.
   */
  localAt: (p: Point, z?: number) => Matrix;
  /** The case seen whole, top and wall: the outline its side wall fills. */
  shell: Point[];
}

/** The projection and the box it fills: the case's top, its foot, and the margin. */
export function openDiskLayout(): OpenDiskLayout {
  const seen = [
    ...caseOutline().map((p) => look(p, CASE_HEIGHT)),
    ...caseOutline().map((p) => look(p, 0)),
  ];
  const xs = seen.map((p) => p.x);
  const ys = seen.map((p) => p.y);
  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  const e = MARGIN - minX;
  const f = MARGIN - minY;
  const project = (p: Point, z = CASE_HEIGHT): Point => {
    const s = look(p, z);
    return { x: s.x + e, y: s.y + f };
  };
  const projectNear = (p: Point, z = CASE_HEIGHT): Point | null =>
    look(p, z).toward < NEAR_LIMIT * DISTANCE ? project(p, z) : null;
  const localAt = (p: Point, z = CASE_HEIGHT): Matrix => {
    const h = 0.5;
    const o = project(p, z);
    const dx = project({ x: p.x + h, y: p.y }, z);
    const dy = project({ x: p.x, y: p.y + h }, z);
    const a = (dx.x - o.x) / h;
    const b = (dx.y - o.y) / h;
    const c = (dy.x - o.x) / h;
    const d = (dy.y - o.y) / h;
    return {
      a,
      b,
      c,
      d,
      e: o.x - a * p.x - c * p.y,
      f: o.y - b * p.x - d * p.y,
    };
  };
  return {
    width: Math.max(...xs) - minX + 2 * MARGIN,
    height: Math.max(...ys) - minY + 2 * MARGIN,
    project,
    projectNear,
    localAt,
    shell: hull(seen.map((p) => ({ x: p.x + e, y: p.y + f }))),
  };
}

/** `a` after `b`: one matrix for a part placed by `b` on the plan and then seen through `a`. */
export function compose(a: Matrix, b: Matrix): Matrix {
  return {
    a: a.a * b.a + a.c * b.b,
    b: a.b * b.a + a.d * b.b,
    c: a.a * b.c + a.c * b.d,
    d: a.b * b.c + a.d * b.d,
    e: a.a * b.e + a.c * b.f + a.e,
    f: a.b * b.e + a.d * b.f + a.f,
  };
}

/** A turn by `deg` and a move, as a matrix: SVG's `translate(x y) rotate(deg)`. */
export function placed(x: number, y: number, deg: number): Matrix {
  const cos = Math.cos(deg * RAD);
  const sin = Math.sin(deg * RAD);
  return { a: cos, b: sin, c: -sin, d: cos, e: x, f: y };
}

/** An SVG `transform` for a matrix, rounded to what can be seen. */
export function matrixTransform(m: Matrix): string {
  const n = (v: number) => String(Math.round(v * 10000) / 10000);
  return `matrix(${n(m.a)} ${n(m.b)} ${n(m.c)} ${n(m.d)} ${n(m.e)} ${n(m.f)})`;
}

/** A path through points on the drawing, closed or open, rounded to what can be seen. */
export function pathThrough(points: readonly Point[], closed = true): string {
  if (points.length === 0) {
    return "";
  }
  const body = points
    .map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(2)} ${p.y.toFixed(2)}`)
    .join(" ");
  return closed ? `${body} Z` : body;
}

/**
 * A path through points that may be missing (too near the camera): each unbroken run is drawn, the
 * gaps are left out. For a closed ring, the run across the start joins up.
 */
export function pathThroughGaps(points: readonly (Point | null)[]): string {
  const start = points.findIndex((p) => p === null);
  if (start === -1) {
    return pathThrough(points as Point[]);
  }
  const turned = [...points.slice(start), ...points.slice(0, start)];
  const runs: Point[][] = [];
  let run: Point[] = [];
  for (const p of turned) {
    if (p === null) {
      if (run.length > 1) {
        runs.push(run);
      }
      run = [];
    } else {
      run.push(p);
    }
  }
  if (run.length > 1) {
    runs.push(run);
  }
  return runs.map((r) => pathThrough(r, false)).join(" ");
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
