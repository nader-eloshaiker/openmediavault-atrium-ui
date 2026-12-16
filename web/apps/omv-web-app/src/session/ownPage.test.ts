// SPDX-License-Identifier: GPL-3.0-or-later
import { QueryClient } from "@tanstack/react-query";
import { describe, expect, it } from "vitest";
import { createAppRouter } from "../router.ts";
import { isOwnPage } from "./ownPage.ts";
import { createSessionStore } from "./sessionStore.ts";

const router = createAppRouter({
  queryClient: new QueryClient(),
  session: createSessionStore(),
});

describe("isOwnPage (UI-3)", () => {
  it.each([
    "/",
    "/storage/disks",
    "/network/interfaces",
    "/storage/shared-folders?page=2",
    "/usermgmt/users#top",
    "/system/date-time",
  ])("lands on our page %s", (href) => {
    expect(isOwnPage(router, href)).toBe(true);
  });

  it.each([
    "//evil.example/storage/disks",
    "/\\evil.example",
    "https://evil.example/storage/disks",
    // A script address, built so that the test itself holds no script URL.
    ["java", "script:alert(1)"].join(""),
    "data:text/html,hi",
    "storage/disks",
    "",
    "/sign-in",
    "/no/such/page",
    "/storage/no-such-page",
  ])("refuses %s", (href) => {
    expect(isOwnPage(router, href)).toBe(false);
  });
});
