// SPDX-License-Identifier: GPL-3.0-or-later
// A request that passes a literal command to a general call asks by that command's own reading.
import type {
  PluginIndexCall,
  PluginIndexRequest,
} from "@atrium-ui/react-api-omv/generated";
import { describe, expect, it } from "vitest";
import { confirmationOf, destructiveOf } from "./confirmModel.ts";

const call = {
  service: "Compose",
  method: "doContainerCommand",
  destructive: {
    kind: "data",
    reasons: ["a page runs it as a background job"],
    lost: "This may erase data that cannot be recovered.",
    typeField: "name",
    typeName: null,
  },
} as unknown as PluginIndexCall;

const request = (
  kind: "read" | "run" | "service" | "data",
  lost: string | null = null,
): PluginIndexRequest => ({
  call: "Compose.doContainerCommand",
  params: { command: "x" },
  effect: { kind, command: "x", lost },
});

const row = { name: "web-nginx" };

describe("a request's own command", () => {
  it("runs a read or a plain run with no question", () => {
    for (const kind of ["read", "run"] as const) {
      expect(destructiveOf(call, request(kind))).toBeNull();
      expect(
        confirmationOf(
          call,
          undefined,
          row,
          "web-nginx",
          "Compose",
          request(kind),
        ),
      ).toEqual({ kind: "none" });
    }
  });

  it("keeps the plugin's own question for a plain run, never a typed name", () => {
    expect(
      confirmationOf(
        call,
        { message: "Init the repo?", danger: false },
        row,
        "web-nginx",
        "Compose",
        request("run"),
      ),
    ).toMatchObject({ kind: "plain", message: "Init the repo?", lost: "" });
  });

  it("asks plainly before a stop, in the command's own words", () => {
    expect(
      confirmationOf(
        call,
        undefined,
        row,
        "web-nginx",
        "Compose",
        request("service", "The container stops. Nothing is erased."),
      ),
    ).toMatchObject({
      kind: "plain",
      object: "web-nginx",
      lost: "The container stops. Nothing is erased.",
      danger: true,
    });
  });

  it("asks for the typed name before a remove", () => {
    expect(
      confirmationOf(
        call,
        undefined,
        row,
        "web-nginx",
        "Compose",
        request("data"),
      ),
    ).toMatchObject({
      kind: "typed",
      typeName: "web-nginx",
      lost: "This may erase data that cannot be recovered.",
    });
  });

  it("follows the call when the request carries no reading of its own", () => {
    expect(
      confirmationOf(call, undefined, row, "web-nginx", "Compose", {
        call: "Compose.doContainerCommand",
        params: {},
      }),
    ).toMatchObject({ kind: "typed" });
  });
});
