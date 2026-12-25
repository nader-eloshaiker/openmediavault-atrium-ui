// SPDX-License-Identifier: GPL-3.0-or-later
// The mock's answer to a graph's picture, a plugin's or the Performance statistics page's (Rrd.getGraph
// through /download.php, UI-10): a PNG
// drawn in the browser, in the manner of the graphs openmediavault draws with rrdtool, so the graph
// page can be seen on `pnpm dev:mock` without a NAS. The curve is the same for the same graph and
// period. Without a canvas (the tests' DOM) it is a 1x1 picture. No third-party address (UI-7).
// Development and test code only (UI-11); the colours are the picture's own, not the interface's.

/**
 * What each of the core graphs and the UPS and QNAP plugins' graphs shows; an interface's and a file
 * system's by their prefix (seriesOf); another name gets a plain 0-100 curve.
 */
const SERIES: Readonly<
  Record<
    string,
    { title: string; unit: string; low: number; high: number; ink: string }
  >
> = {
  "cpu-0": { title: "CPU usage", unit: "%", low: 0, high: 100, ink: "#1f4e9c" },
  load: { title: "Load average", unit: "", low: 0, high: 4, ink: "#0b6e4f" },
  memory: {
    title: "Memory usage",
    unit: "GiB",
    low: 0,
    high: 8,
    ink: "#b5541c",
  },
  uptime: {
    title: "System uptime",
    unit: "days",
    low: 0,
    high: 40,
    ink: "#555555",
  },
  "nut-charge": {
    title: "UPS charge",
    unit: "%",
    low: 82,
    high: 100,
    ink: "#0b6e4f",
  },
  "nut-load": {
    title: "UPS load",
    unit: "%",
    low: 14,
    high: 38,
    ink: "#b5541c",
  },
  "nut-temperature": {
    title: "UPS temperature",
    unit: "°C",
    low: 27,
    high: 34,
    ink: "#a31f34",
  },
  "exec-qnap-temperature": {
    title: "QNAP temperatures",
    unit: "°C",
    low: 31,
    high: 48,
    ink: "#a31f34",
  },
  "exec-qnap-fanspeed": {
    title: "QNAP fan speed",
    unit: "RPM",
    low: 820,
    high: 1460,
    ink: "#1f4e9c",
  },
  "nut-voltage": {
    title: "UPS input voltage",
    unit: "V",
    low: 226,
    high: 238,
    ink: "#1f4e9c",
  },
};

type Series = (typeof SERIES)[string];

/** The series of a graph by its name: an interface's traffic and a file system's usage by prefix. */
function seriesOf(name: string): Series {
  const own = SERIES[name];
  if (own !== undefined) {
    return own;
  }
  if (name.startsWith("interface-")) {
    return {
      title: `Traffic [${name.slice("interface-".length)}]`,
      unit: "Mbit/s",
      low: 0,
      high: 120,
      ink: "#0b6e9c",
    };
  }
  if (name.startsWith("df-")) {
    return {
      title: "File system usage",
      unit: "TiB",
      low: 0,
      high: 4,
      ink: "#a31f34",
    };
  }
  return { title: name, unit: "", low: 0, high: 100, ink: "#1f4e9c" };
}

const TICKS: Readonly<Record<string, readonly string[]>> = {
  hour: ["13:10", "13:20", "13:30", "13:40", "13:50", "14:00"],
  day: ["16:00", "20:00", "00:00", "04:00", "08:00", "12:00"],
  week: ["Tue", "Wed", "Thu", "Fri", "Sat", "Sun", "Mon"],
  month: ["Week 48", "Week 49", "Week 50", "Week 51"],
  year: ["Feb", "Apr", "Jun", "Aug", "Oct", "Dec"],
};

/** The smallest PNG: one clear pixel. */
const ONE_PIXEL = Uint8Array.from(
  atob(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
  ),
  (c) => c.charCodeAt(0),
);

/** A small seeded random walk: the same name and period give the same curve. */
function curve(seed: string, points: number): number[] {
  let s = 0;
  for (const ch of seed) {
    s = (s * 31 + ch.charCodeAt(0)) >>> 0;
  }
  const next = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
  const out: number[] = [];
  let v = 0.5;
  for (let i = 0; i < points; i++) {
    v = Math.min(0.95, Math.max(0.05, v + (next() - 0.5) * 0.12));
    out.push(v);
  }
  return out;
}

/** The picture of one graph for one period, as image/png bytes. */
export async function graphPicture(
  name: string,
  period: string,
): Promise<Blob | Uint8Array> {
  if (typeof OffscreenCanvas === "undefined") {
    return ONE_PIXEL;
  }
  const series = seriesOf(name);
  const width = 600;
  const height = 280;
  const canvas = new OffscreenCanvas(width, height);
  const g = canvas.getContext("2d");
  if (g === null) {
    return ONE_PIXEL;
  }
  const left = 64;
  const right = width - 24;
  const top = 36;
  const bottom = height - 76;
  g.fillStyle = "#f6f6f6";
  g.fillRect(0, 0, width, height);
  g.fillStyle = "#ffffff";
  g.fillRect(left, top, right - left, bottom - top);
  g.font = "bold 13px sans-serif";
  g.fillStyle = "#222222";
  g.textAlign = "center";
  g.fillText(`${series.title} - by ${period}`, width / 2, 22);

  // The grid and the value axis.
  g.font = "11px sans-serif";
  g.strokeStyle = "#dddddd";
  g.lineWidth = 1;
  g.textAlign = "right";
  for (let i = 0; i <= 4; i++) {
    const y = Math.round(bottom - ((bottom - top) * i) / 4) + 0.5;
    g.beginPath();
    g.moveTo(left, y);
    g.lineTo(right, y);
    g.stroke();
    const value = series.low + ((series.high - series.low) * i) / 4;
    g.fillStyle = "#444444";
    g.fillText(`${value.toFixed(0)} ${series.unit}`.trim(), left - 6, y + 4);
  }
  const ticks = TICKS[period] ?? TICKS.day ?? [];
  g.textAlign = "center";
  ticks.forEach((label, i) => {
    const x =
      Math.round(left + ((right - left) * (i + 0.5)) / ticks.length) + 0.5;
    g.beginPath();
    g.moveTo(x, top);
    g.lineTo(x, bottom);
    g.stroke();
    g.fillStyle = "#444444";
    g.fillText(label, x, bottom + 16);
  });

  // The curve, filled faintly under it.
  const values = curve(`${name}/${period}`, 120);
  const xAt = (i: number) => left + ((right - left) * i) / (values.length - 1);
  const yAt = (v: number) => bottom - (bottom - top) * v;
  g.beginPath();
  values.forEach((v, i) =>
    i === 0 ? g.moveTo(xAt(i), yAt(v)) : g.lineTo(xAt(i), yAt(v)),
  );
  g.strokeStyle = series.ink;
  g.lineWidth = 1.5;
  g.stroke();
  g.lineTo(right, bottom);
  g.lineTo(left, bottom);
  g.closePath();
  g.globalAlpha = 0.12;
  g.fillStyle = series.ink;
  g.fill();
  g.globalAlpha = 1;
  g.strokeStyle = "#999999";
  g.lineWidth = 1;
  g.strokeRect(left + 0.5, top + 0.5, right - left - 1, bottom - top - 1);

  // The legend: the series with its minimum, average and maximum.
  const real = values.map((v) => series.low + (series.high - series.low) * v);
  const avg = real.reduce((a, b) => a + b, 0) / real.length;
  const fmt = (v: number) => `${v.toFixed(1)} ${series.unit}`.trim();
  g.fillStyle = series.ink;
  g.fillRect(left, bottom + 32, 10, 10);
  g.fillStyle = "#222222";
  g.textAlign = "left";
  g.fillText(
    `${series.title}   Min ${fmt(Math.min(...real))}   Avg ${fmt(avg)}   Max ${fmt(Math.max(...real))}`,
    left + 16,
    bottom + 41,
  );
  g.fillStyle = "#666666";
  g.fillText("Example graph of the mock", left, bottom + 62);
  return canvas.convertToBlob({ type: "image/png" });
}
