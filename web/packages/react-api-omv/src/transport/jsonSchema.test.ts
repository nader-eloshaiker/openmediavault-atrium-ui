// SPDX-License-Identifier: GPL-3.0-or-later
// The small JSON Schema check behind the plugin index and every plugin call's request: each keyword
// the schemas use, and a keyword it does not know, which fails rather than pass unchecked.
import { describe, expect, it } from "vitest";
import { checkJsonSchema, matchesJsonSchema } from "./jsonSchema.ts";

const UUID =
  "^[a-fA-F0-9]{8}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{12}$";

// FTP.setShare's request, as the tool builds it from rpc.ftp.setshare.
const SET_SHARE = {
  type: "object",
  "x-omv-datamodel": "rpc.ftp.setshare",
  required: ["uuid", "enable", "sharedfolderref", "extraoptions", "comment"],
  properties: {
    uuid: { type: "string", pattern: UUID, "x-omv-format": "uuidv4" },
    enable: { type: "boolean" },
    sharedfolderref: { type: "string", pattern: UUID },
    extraoptions: { type: "string" },
    comment: { type: "string" },
  },
};

const share = {
  uuid: "fa4b1c66-ef79-11e5-87a0-0002b3a176b4",
  enable: true,
  sharedfolderref: "7a1f0b4e-3c2d-4e5f-8a9b-0c1d2e3f4a5b",
  extraoptions: "",
  comment: "",
};

describe("checkJsonSchema", () => {
  it("accepts a request that matches", () => {
    expect(checkJsonSchema(share, SET_SHARE)).toEqual([]);
  });

  it.each([
    ["a missing field", { ...share, comment: undefined }, "$: missing comment"],
    [
      "a wrong type",
      { ...share, enable: "yes" },
      "$.enable: expected boolean, got string",
    ],
    [
      "a pattern",
      { ...share, uuid: "../etc" },
      "$.uuid: does not match the pattern",
    ],
  ])("refuses %s", (_name, value, problem) => {
    const v = JSON.parse(JSON.stringify(value)) as unknown;
    expect(checkJsonSchema(v, SET_SHARE)).toContain(problem);
  });

  it("reads a list of types, an enum and number limits", () => {
    const schema = {
      type: "object",
      properties: {
        limit: { type: ["integer", "null"] },
        sortdir: { type: ["string", "null"], enum: ["asc", "desc"] },
        port: { type: "integer", minimum: 1, maximum: 65535 },
      },
    };
    expect(
      matchesJsonSchema({ limit: null, sortdir: "asc", port: 21 }, schema),
    ).toBe(true);
    expect(checkJsonSchema({ limit: 1.5 }, schema)).toEqual([
      "$.limit: expected integer or null, got number",
    ]);
    expect(checkJsonSchema({ sortdir: "up" }, schema)).toEqual([
      "$.sortdir: not one of the allowed values",
    ]);
    expect(checkJsonSchema({ port: 0 }, schema)).toEqual(["$.port: below 1"]);
  });

  it("allows no other field when additionalProperties is false", () => {
    const schema = {
      type: "object",
      additionalProperties: false,
      properties: {},
    };
    expect(matchesJsonSchema({}, schema)).toBe(true);
    expect(checkJsonSchema({ service: "Config" }, schema)).toEqual([
      "$: unexpected field service",
    ]);
  });

  it("takes exactly one alternative of a oneOf", () => {
    const schema = {
      oneOf: [
        { type: "string", pattern: UUID },
        { type: "string", maxLength: 0 },
      ],
    };
    expect(matchesJsonSchema("", schema)).toBe(true);
    expect(matchesJsonSchema(share.uuid, schema)).toBe(true);
    expect(matchesJsonSchema("x", schema)).toBe(false);
  });

  it("follows a local reference, items, propertyNames and const", () => {
    const schema = {
      $defs: { slug: { type: "string", pattern: "^[a-z]+$" } },
      type: "object",
      properties: {
        format: { const: 1 },
        pages: { type: "array", maxItems: 2, items: { $ref: "#/$defs/slug" } },
        calls: { type: "object", propertyNames: { $ref: "#/$defs/slug" } },
      },
    };
    expect(
      matchesJsonSchema({ format: 1, pages: ["a"], calls: { b: 1 } }, schema),
    ).toBe(true);
    expect(checkJsonSchema({ format: 2 }, schema)).toEqual([
      "$.format: not the one allowed value",
    ]);
    expect(checkJsonSchema({ pages: ["A"] }, schema)).toEqual([
      "$.pages[0]: does not match the pattern",
    ]);
    expect(checkJsonSchema({ pages: ["a", "b", "c"] }, schema)).toEqual([
      "$.pages: more than 2 items",
    ]);
    expect(checkJsonSchema({ calls: { "B!": 1 } }, schema)).toEqual([
      "$.calls.B! (its name): does not match the pattern",
    ]);
  });

  it("fails a schema with a keyword it cannot check, and a reference it cannot follow", () => {
    expect(checkJsonSchema({}, { patternProperties: {} })).toEqual([
      "$: the keyword patternProperties cannot be checked",
    ]);
    expect(checkJsonSchema("a", { $ref: "#/$defs/missing" })).toEqual([
      "$: the reference #/$defs/missing cannot be followed",
    ]);
  });

  it("checks a pattern written for PHP that only parses without the u flag", () => {
    expect(
      matchesJsonSchema("a_b", { type: "string", pattern: "^[a-z\\_]+$" }),
    ).toBe(true);
  });
});
