// SPDX-License-Identifier: GPL-3.0-or-later
// Slice 23's requests: a shared folder's file permissions (a task, so read from the bundled contract
// with the transport's validator), remote logging (a form schema) and Page setup's corrections now
// that the generator writes a map as a record. Every value is a documentation one.
import bundle from "@atrium-ui/spec-api-omv/openapi.json" with { type: "json" };
import * as v from "valibot";
import { describe, expect, it } from "vitest";
import type { Schema, SchemaTable } from "../contract/types.ts";
import { validate } from "../transport/schema.ts";
import {
  AtriumUiSetPageSetupCorrectionsRequestSchema,
  SyslogSetSettingsRequestSchema,
} from "./generated/index.ts";

const ok = (schema: v.GenericSchema, value: unknown) =>
  v.safeParse(schema, value).success;
const bundled = bundle as unknown as {
  components: { schemas: Record<string, unknown> };
};
const byName = (value: unknown): unknown =>
  Array.isArray(value)
    ? value.map(byName)
    : value && typeof value === "object"
      ? Object.fromEntries(
          Object.entries(value).map(([k, x]) => [
            k,
            k === "$ref" && typeof x === "string"
              ? x.split("/").pop()
              : byName(x),
          ]),
        )
      : value;
const TABLE = byName(bundled.components.schemas) as SchemaTable;
const accepts = (schemaName: string, value: unknown) =>
  validate(value, { $ref: schemaName } satisfies Schema, TABLE).length === 0;
const UUID = "00000000-0000-4000-8000-000000000001";

describe("a shared folder's file permissions", () => {
  const acl = (over: Record<string, unknown> = {}) => ({
    uuid: UUID,
    file: "/",
    recursive: false,
    replace: false,
    owner: "root",
    group: "users",
    userperms: 7,
    groupperms: 7,
    otherperms: 5,
    users: [{ name: "alex", perms: 7 }],
    groups: [{ name: "family", perms: 5 }],
    ...over,
  });
  it("reads the folder itself only", () => {
    expect(
      accepts("ShareMgmtGetFileAclRequest", { uuid: UUID, file: "/" }),
    ).toBe(true);
    expect(
      accepts("ShareMgmtGetFileAclRequest", { uuid: UUID, file: "sub" }),
    ).toBe(false);
    expect(
      accepts("ShareMgmtGetFileAclRequest", { uuid: UUID, file: "../x" }),
    ).toBe(false);
  });
  it("accepts a full change, and one that leaves the owner and the bits alone", () => {
    expect(accepts("ShareMgmtSetFileAclRequest", acl())).toBe(true);
    expect(
      accepts("ShareMgmtSetFileAclRequest", {
        uuid: UUID,
        file: "/",
        recursive: true,
        replace: true,
        users: [],
        groups: [],
      }),
    ).toBe(true);
  });
  it.each([
    ["no users list", { users: undefined }],
    ["a permission above 7", { userperms: 8 }],
    ["a named entry without permissions", { users: [{ name: "alex" }] }],
    ["a name with a space", { groups: [{ name: "domain users", perms: 5 }] }],
    [
      "an entry's extra field",
      { users: [{ name: "alex", perms: 7, uid: 1000 }] },
    ],
    ["a path inside the folder", { file: "/photos" }],
    ["no recursive", { recursive: undefined }],
  ])("refuses %s", (_why, over) => {
    // A field set to undefined is left out of the request altogether.
    const body = Object.fromEntries(
      Object.entries(acl(over)).filter(([, value]) => value !== undefined),
    );
    expect(accepts("ShareMgmtSetFileAclRequest", body)).toBe(false);
  });
});

describe("remote logging: a host name or an address only", () => {
  const on = (host: string) => ({
    enable: true,
    host,
    port: 514,
    protocol: "udp",
  });
  it.each([
    "logs.example.org",
    "loghost",
    "192.0.2.20",
    "2001:db8::20",
    "a-b.example.org",
  ])("accepts %s", (host) => {
    expect(ok(SyslogSetSettingsRequestSchema, on(host))).toBe(true);
  });
  it.each([
    "",
    "logs.example.org:514",
    "-logs.example.org",
    "logs example.org",
    "logs.example.org\n",
    "@logs.example.org",
    "logs.example.org;x",
    "http://logs.example.org",
    "a".repeat(254),
  ])("refuses %j when on", (host) => {
    expect(ok(SyslogSetSettingsRequestSchema, on(host))).toBe(false);
  });
  it("keeps an empty or a valid host when off, and refuses another", () => {
    const off = (host: string) => ({
      enable: false,
      host,
      port: 514,
      protocol: "udp",
    });
    expect(ok(SyslogSetSettingsRequestSchema, off(""))).toBe(true);
    expect(ok(SyslogSetSettingsRequestSchema, off("192.0.2.20"))).toBe(true);
    expect(ok(SyslogSetSettingsRequestSchema, off("bad host"))).toBe(false);
  });
  it.each([
    ["port 0", { port: 0 }],
    ["port 65536", { port: 65536 }],
    ["another protocol", { protocol: "relp" }],
  ])("refuses %s", (_why, over) => {
    expect(
      ok(SyslogSetSettingsRequestSchema, { ...on("192.0.2.20"), ...over }),
    ).toBe(false);
  });
});

describe("Page setup's corrections: a map of pages and calls", () => {
  const PKG = "openmediavault-example";
  const doc = (over: Record<string, unknown> = {}) => ({
    package: PKG,
    corrections: { format: 1, package: PKG, ...over },
  });
  it("accepts a page's and a call's corrections by name", () => {
    expect(
      ok(
        AtriumUiSetPageSetupCorrectionsRequestSchema,
        doc({
          pages: {
            "omv-services-example-form-page": {
              opensHere: true,
              title: "Example",
              fields: { enable: { label: "On" } },
            },
          },
          calls: {
            "Example.delete": {
              destructive: { kind: "data", lost: "Its files." },
            },
          },
        }),
      ),
    ).toBe(true);
  });
  it.each([
    ["a title too long", { pages: { p: { title: "a".repeat(81) } } }],
    [
      "an unknown kind",
      { calls: { "Example.delete": { destructive: { kind: "all" } } } },
    ],
    [
      "a page field the format does not name",
      { pages: { p: { colour: "red" } } },
    ],
  ])("refuses %s", (_why, over) => {
    expect(ok(AtriumUiSetPageSetupCorrectionsRequestSchema, doc(over))).toBe(
      false,
    );
  });
});
