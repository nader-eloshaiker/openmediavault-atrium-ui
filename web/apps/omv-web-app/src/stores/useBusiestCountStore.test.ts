// SPDX-License-Identifier: GPL-3.0-or-later
import { afterEach, describe, expect, it } from "vitest";
import { clearStorage, storageSnapshot } from "./storageSnapshot.ts";
import {
  BUSIEST_COUNT_STORAGE_KEY,
  useBusiestCountStore,
} from "./useBusiestCountStore.ts";

afterEach(() => {
  useBusiestCountStore.setState({ count: 5 });
  clearStorage();
});

describe("useBusiestCountStore", () => {
  it("shows five lines until the person chooses", () => {
    expect(useBusiestCountStore.getState().count).toBe(5);
  });

  it("stores the one number, and nothing else", () => {
    useBusiestCountStore.getState().setCount(10);
    const { local, session } = storageSnapshot();
    expect(Object.keys(local)).toEqual([BUSIEST_COUNT_STORAGE_KEY]);
    expect(JSON.parse(local[BUSIEST_COUNT_STORAGE_KEY] ?? "")).toEqual({
      state: { count: 10 },
      version: 1,
    });
    expect(session).toEqual({});
  });

  it("keeps the choice over a reload, and ignores a number it does not offer", async () => {
    const storage = useBusiestCountStore.persist.getOptions().storage;
    await storage?.setItem(BUSIEST_COUNT_STORAGE_KEY, {
      state: { count: 3 },
      version: 1,
    });
    await useBusiestCountStore.persist.rehydrate();
    expect(useBusiestCountStore.getState().count).toBe(3);
    useBusiestCountStore.setState({ count: 5 });
    await storage?.setItem(BUSIEST_COUNT_STORAGE_KEY, {
      state: { count: 7 as 5 },
      version: 1,
    });
    await useBusiestCountStore.persist.rehydrate();
    expect(useBusiestCountStore.getState().count).toBe(5);
  });
});
