// SPDX-License-Identifier: GPL-3.0-or-later
// React keys for lists read from the plugin index. The index gives its hints, groups, buttons and
// actions no ids, and two may share their words, so each item is keyed by its own words plus how
// many times those words came before it. A key then follows its item, not its place in the list.

export interface Keyed<T> {
  readonly item: T;
  readonly key: string;
}

/** Each item with a key built from `label(item)`; a repeated label gets "#2", "#3" and so on. */
export function keyed<T>(
  items: readonly T[],
  label: (item: T) => string,
): Keyed<T>[] {
  const seen = new Map<string, number>();
  return items.map((item) => {
    const base = label(item);
    const count = (seen.get(base) ?? 0) + 1;
    seen.set(base, count);
    return { item, key: count === 1 ? base : `${base}#${count}` };
  });
}
