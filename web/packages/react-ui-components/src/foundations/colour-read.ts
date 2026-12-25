// SPDX-License-Identifier: GPL-3.0-or-later
// Reading back what the browser painted: a computed colour as RGBA and as hex. Shared by the palette
// and the Foundations pages.

export interface Rgba {
  r: number;
  g: number;
  b: number;
  a: number;
}

/** A computed colour: `rgb()`/`rgba()`, or `color(srgb …)` as Chromium reports a color-mix(). */
export function parseComputed(value: string): Rgba | null {
  const rgb = /^rgba?\(([^)]+)\)$/.exec(value.trim());
  if (rgb?.[1]) {
    const [r = 0, g = 0, b = 0, a = 1] = rgb[1]
      .split(/[\s,/]+/)
      .filter(Boolean)
      .map(Number);
    return { r, g, b, a };
  }
  const srgb = /^color\(srgb\s+([^)]+)\)$/.exec(value.trim());
  if (srgb?.[1]) {
    const [r = 0, g = 0, b = 0, a = 1] = srgb[1]
      .split(/[\s/]+/)
      .filter(Boolean)
      .map(Number);
    return { r: r * 255, g: g * 255, b: b * 255, a };
  }
  return null;
}

export function toHex({ r, g, b }: Rgba): string {
  return (
    "#" +
    [r, g, b]
      .map((c) =>
        Math.round(Math.min(255, Math.max(0, c)))
          .toString(16)
          .padStart(2, "0"),
      )
      .join("")
  );
}
