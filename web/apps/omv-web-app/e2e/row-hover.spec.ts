// SPDX-License-Identifier: GPL-3.0-or-later
// A row that opens something highlights by form, with a real pointer (owner, 2026-12-24; style guide
// 5.2, foundation 7.2 "Row hover"): it stands on the raised shadow with an outline in its area's ink
// inside it and a glow of that ink reaching inward, quickly in and more quickly out; nothing moves,
// neither the row's words nor its neighbours (owner, 2026-12-24: a 2px lift offset the content); a
// fast sweep down the list leaves no row lit; under reduced motion it is the outline and glow alone. Measured from the computed style over
// time in the production build, under the snippet's headers (support/fixtures.ts).
import type { Locator, Page } from "@playwright/test";
import copy from "../src/locales/en/common.json" with { type: "json" };
import { expect, test } from "./support/fixtures.ts";
import { expectDashboard, openNavGroup } from "./support/shell.ts";

// Typed into the mock only; no real system is involved.
const PASSWORD = "not-a-real-password";

async function openDisks(page: Page) {
  await page.goto("/ui/");
  await page.getByLabel(copy.signIn.username).fill("example-admin");
  await page.getByLabel(copy.signIn.password, { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: copy.signIn.submit }).click();
  await expectDashboard(page);
  await openNavGroup(page, "storage");
  await page
    .getByRole("navigation", { name: copy.app.navigation })
    .getByRole("link", { name: copy.nav.items.storage.disks })
    .click();
  const table = page.getByRole("table", { name: copy.disks.tableLabel });
  await expect(
    table.getByRole("link", { name: "Open disk /dev/sdb" }),
  ).toBeVisible();
  return table;
}

interface Look {
  /** The row's own computed `translate`. */
  translate: string;
  /** The lifted card's opacity, outline width and box shadow. */
  opacity: number;
  outline: string;
  shadow: string;
  /** The row's top edge on the page. */
  top: number;
}

/** A row's look now: its lift, and its card (the link's `::before`). */
const lookOf = (row: Locator): Promise<Look> =>
  row.evaluate((tr) => {
    const link = tr.querySelector('[data-slot="row-link"]');
    if (link === null) {
      throw new Error("the row has no row link");
    }
    const card = getComputedStyle(link, "::before");
    return {
      translate: getComputedStyle(tr).translate,
      opacity: Number(card.opacity),
      outline: `${card.outlineStyle} ${card.outlineWidth}`,
      shadow: card.boxShadow,
      top: tr.getBoundingClientRect().top,
    };
  });

/** Samples a row's lift and card for `ms`, one sample per frame, in the page. */
const sample = (row: Locator, ms: number) =>
  row.evaluate(async (tr, span) => {
    const link = tr.querySelector('[data-slot="row-link"]');
    const out: { t: number; y: number; opacity: number }[] = [];
    const start = performance.now();
    while (performance.now() - start < span) {
      await new Promise((resolve) => requestAnimationFrame(resolve));
      // The individual `translate` property, which `transform` does not include: "0px -2px".
      const [, ty = "0"] = getComputedStyle(tr).translate.split(" ");
      const y = Number.parseFloat(ty);
      out.push({
        t: performance.now() - start,
        y: Number.isFinite(y) ? y : 0,
        opacity:
          link === null
            ? 0
            : Number(getComputedStyle(link, "::before").opacity),
      });
    }
    return out;
  }, ms);

/**
 * The row's centre on screen, scrolled to the middle of the viewport first, once the page has no
 * running animation (a page's arrival, a view transition), which would take the pointer's hover.
 */
const centre = async (row: Locator) => {
  await row.evaluate(async (tr) => {
    tr.scrollIntoView({ block: "center", behavior: "instant" });
    await new Promise((resolve) => requestAnimationFrame(resolve));
    await Promise.all(
      document
        .getAnimations()
        .map((animation) => animation.finished.catch(() => undefined)),
    );
  });
  const box = await row.boundingBox();
  if (box === null) {
    throw new Error("the row is not on screen");
  }
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};

test("a hovered row lights with an inner outline and glow of its area's ink, in about 120ms, out faster, and nothing moves", async ({
  page,
  rpc: _rpc,
}) => {
  const table = await openDisks(page);
  const rows = table.locator("tbody tr[data-row]");
  const hovered = rows.nth(1);
  const above = rows.nth(0);
  const below = rows.nth(2);
  const at = await centre(hovered);
  const before = {
    above: await lookOf(above),
    below: await lookOf(below),
    hovered: await lookOf(hovered),
  };
  expect(before.hovered.opacity).toBe(0);
  expect(before.hovered.translate).toBe("none");

  await page.mouse.move(at.x, at.y);
  const into = await sample(hovered, 260);
  const lit = await lookOf(hovered);
  expect(lit.translate).toBe("none");
  expect(lit.opacity).toBe(1);
  expect(lit.outline).toBe("solid 2px");
  // The inward glow, then the raised shadow.
  expect(lit.shadow).toContain("inset");
  // The highlight arrives over the enter time, not at once and not slowly.
  const done = into.find((s) => s.opacity >= 0.99);
  expect(done, "the row is fully lit within 260ms").toBeDefined();
  expect(done?.t ?? 0).toBeLessThan(220);
  expect(into.every((s) => s.y === 0)).toBe(true);
  // Nothing moved: not the row, not its neighbours.
  expect(lit.top).toBe(before.hovered.top);
  expect((await lookOf(above)).top).toBe(before.above.top);
  expect((await lookOf(below)).top).toBe(before.below.top);
  expect((await lookOf(below)).translate).toBe("none");
  // The title takes the area's ink.
  const ink = await hovered
    .locator('[data-slot="row-link"]')
    .evaluate((link) => getComputedStyle(link).color);
  const rest = await below
    .locator('[data-slot="row-link"]')
    .evaluate((link) => getComputedStyle(link).color);
  expect(ink).not.toBe(rest);

  // Off the table: back to rest within the leave time.
  await page.mouse.move(at.x, 5);
  const out = await sample(hovered, 200);
  const back = out.find((s) => s.y === 0 && s.opacity === 0);
  expect(back, "the row is back within 200ms").toBeDefined();
  expect(back?.t ?? 999).toBeLessThan(160);
});

test("a fast sweep down the list leaves no row lit or outlined", async ({
  page,
  rpc: _rpc,
}) => {
  await page.setViewportSize({ width: 1280, height: 1600 });
  const table = await openDisks(page);
  const rows = table.locator("tbody tr[data-row]");
  await table.evaluate((t) => {
    t.scrollIntoView({ block: "start", behavior: "instant" });
  });
  const box = async (row: Locator) => {
    const b = await row.boundingBox();
    if (b === null) {
      throw new Error("the row is not on screen");
    }
    return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  };
  const first = await box(rows.first());
  const last = await box(rows.last());
  await page.mouse.move(first.x, first.y - 40);
  await page.mouse.move(last.x, last.y + 40, { steps: 6 });
  await page.mouse.move(last.x, 5, { steps: 2 });
  await page.waitForTimeout(150);
  const looks = await rows.evaluateAll((trs) =>
    trs.map((tr) => {
      const link = tr.querySelector('[data-slot="row-link"]');
      return {
        translate: getComputedStyle(tr).translate,
        opacity:
          link === null
            ? 0
            : Number(getComputedStyle(link, "::before").opacity),
      };
    }),
  );
  for (const look of looks) {
    expect(look).toEqual({ translate: "none", opacity: 0 });
  }
});

test("under reduced motion the hovered row keeps the outline and the glow, and nothing moves", async ({
  page,
  rpc: _rpc,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const table = await openDisks(page);
  const hovered = table.locator("tbody tr[data-row]").nth(1);
  const at = await centre(hovered);
  await page.mouse.move(at.x, at.y);
  await expect.poll(async () => (await lookOf(hovered)).opacity).toBe(1);
  const look = await lookOf(hovered);
  expect(look.translate).toBe("none");
  expect(look.outline).toBe("solid 2px");
  // The inward glow alone: no raised shadow.
  expect(look.shadow).toContain("inset");
  expect(look.shadow).not.toContain("28px");
});

test("the last row's card and outline take the frame's bottom corners, so the frame does not cut them", async ({
  page,
  rpc: _rpc,
}) => {
  // owner, 2026-12-24: "the border radii seems to be broken on the bottom".
  const table = await openDisks(page);
  const last = table.locator("tbody tr[data-row]").last();
  await last.scrollIntoViewIfNeeded();
  const at = await centre(last);
  await page.mouse.move(at.x, at.y);
  await expect.poll(async () => (await lookOf(last)).opacity).toBe(1);
  const corners = await last.evaluate((tr) => {
    const frame = tr.closest('[data-slot="table-frame"]');
    const link = tr.querySelector('[data-slot="row-link"]');
    if (frame === null || link === null) {
      throw new Error("the row has no frame or no row link");
    }
    const card = getComputedStyle(link, "::before");
    const f = getComputedStyle(frame);
    return {
      frame: [f.borderEndStartRadius, f.borderEndEndRadius],
      card: [card.borderEndStartRadius, card.borderEndEndRadius],
      top: card.borderStartStartRadius,
    };
  });
  expect(Number.parseFloat(corners.frame[0] ?? "0")).toBeGreaterThan(4);
  expect(corners.card).toEqual(corners.frame);
  // Its top corners stay the row's own: a row sits above it.
  expect(corners.top).not.toBe(corners.frame[0]);
});
