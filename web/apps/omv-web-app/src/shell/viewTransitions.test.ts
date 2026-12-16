// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it, vi } from "vitest";
import { quietSkippedTransitions } from "./viewTransitions.ts";

/** A document whose transitions are skipped: `ready` and `finished` reject. */
function skippingDocument() {
  const update = vi.fn();
  const doc = {
    startViewTransition: (cb?: () => void) => {
      cb?.();
      update();
      const skipped = Promise.reject(
        new DOMException("skipped", "InvalidStateError"),
      );
      return {
        ready: skipped,
        finished: skipped,
        updateCallbackDone: Promise.resolve(),
        skipTransition: () => undefined,
      };
    },
  } as unknown as Document;
  return { doc, update };
}

describe("quietSkippedTransitions", () => {
  it("marks a skipped transition's promises handled, and the page still changes", async () => {
    const { doc, update } = skippingDocument();
    quietSkippedTransitions(doc);
    const unhandled = vi.fn();
    process.on("unhandledRejection", unhandled);
    const changed = vi.fn();
    const transition = doc.startViewTransition(changed);
    await transition.updateCallbackDone;
    await new Promise((resolve) => setTimeout(resolve, 0));
    process.off("unhandledRejection", unhandled);
    expect(changed).toHaveBeenCalledOnce();
    expect(update).toHaveBeenCalledOnce();
    expect(unhandled).not.toHaveBeenCalled();
  });

  it("wraps once, and leaves a document without transitions alone", () => {
    const { doc } = skippingDocument();
    quietSkippedTransitions(doc);
    const first = doc.startViewTransition;
    quietSkippedTransitions(doc);
    expect(doc.startViewTransition).toBe(first);
    const bare = {} as Document;
    quietSkippedTransitions(bare);
    expect(bare.startViewTransition).toBeUndefined();
  });
});
