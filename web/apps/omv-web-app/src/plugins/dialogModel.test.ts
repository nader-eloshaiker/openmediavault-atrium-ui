// SPDX-License-Identifier: GPL-3.0-or-later
import type {
  PluginIndexAction,
  PluginIndexDialog,
  PluginIndexNode,
} from "@atrium-ui/react-api-omv/generated";
import { describe, expect, it } from "vitest";
import {
  dialogParams,
  dialogScope,
  needsRow,
  placeActions,
} from "./dialogModel.ts";

const out = (...path: (string | number)[]): PluginIndexNode => ({
  out: { path },
});

const request = (call: string) => ({
  type: "request" as const,
  request: { call, params: {} },
});

const button = (
  label: string,
  more: Partial<PluginIndexAction> = {},
): PluginIndexAction => ({
  kind: "button",
  label,
  execute: request(`Example.${label}`),
  ...more,
});

// The fixture plugin's edit dialog (tools/plugin-pages/tests/fixtures/dialogs): a hidden uuid from
// the row, a name shown but not sent, and two values.
const EDIT: PluginIndexDialog = {
  type: "dialog",
  title: "Edit",
  fields: [
    {
      type: "hidden",
      name: "uuid",
      value: { template: [out("_selected", 0, "uuid")] },
    },
    {
      type: "textInput",
      name: "name",
      label: "Name",
      readonly: true,
      submitValue: false,
      value: { template: [out("_selected", 0, "name")] },
    },
    { type: "textInput", name: "newname", label: "New name", value: "" },
    { type: "numberInput", name: "copies", label: "Copies", value: 2 },
  ],
  submit: {
    execute: {
      type: "request",
      request: { call: "Gamma.setItem", params: { origin: "dialog" } },
    },
  },
};

const ROW = { uuid: "u-1", name: "alpha" };

describe("where a table's actions stand", () => {
  it("puts an edit, a delete and a rule of one selected row on each row, and the rest above them", () => {
    expect(needsRow({ kind: "edit" })).toBe(true);
    expect(needsRow({ kind: "delete" })).toBe(true);
    expect(needsRow(button("run", { enabled: { minSelected: 1 } }))).toBe(true);
    expect(needsRow(button("import"))).toBe(false);
    // No rule, but its call reads the row: OMV would send an empty value without one.
    expect(
      needsRow(
        button("restart", {
          execute: {
            type: "request",
            request: {
              call: "Example.restart",
              params: { id: { template: [out("_selected", 0, "id")] } },
            },
          },
        }),
      ),
    ).toBe(true);
    expect(
      needsRow(
        button("start", {
          enabled: {
            constraint: [{ op: "falsy", args: [{ prop: "running" }] }],
          },
        }),
      ),
    ).toBe(true);
    expect(needsRow(button("clear", { enabled: { minSelected: 0 } }))).toBe(
      false,
    );
  });

  it("splits a menu, each item where it belongs, and leaves Add and dividers to the page", () => {
    const menu: PluginIndexAction = {
      kind: "menu",
      label: "More",
      actions: [
        button("rename", { enabled: { minSelected: 1, maxSelected: 1 } }),
        { kind: "divider" },
        button("importAll"),
      ],
    };
    const { page, row } = placeActions([
      { kind: "create" },
      button("refresh"),
      { kind: "delete" },
      menu,
    ]);
    expect(page.map((a) => a.label ?? a.kind)).toEqual(["refresh", "More"]);
    expect(page[1]?.actions?.map((a) => a.label)).toEqual(["importAll"]);
    expect(row.map((a) => a.label ?? a.kind)).toEqual(["delete", "More"]);
    expect(row[1]?.actions?.map((a) => a.label)).toEqual(["rename"]);
  });
});

describe("what a dialog sends", () => {
  it("opens with its row as _selected", () => {
    expect(dialogScope({ _routeParams: {} }, ROW)).toEqual({
      _routeParams: {},
      uuid: "u-1",
      name: "alpha",
      _selected: [ROW],
    });
    expect(dialogScope({}, null)._selected).toEqual([]);
  });

  it("sends its fields' values, without those it holds back, and its own parameters", () => {
    const values = { uuid: "u-1", name: "alpha", newname: "beta", copies: "3" };
    expect(dialogParams(EDIT, values, dialogScope({}, ROW))).toEqual({
      uuid: "u-1",
      newname: "beta",
      copies: 3,
      origin: "dialog",
    });
  });

  it("with intersect, sends only the parameters it names that are also its fields", () => {
    const rename: PluginIndexDialog = {
      ...EDIT,
      submit: {
        execute: {
          type: "request",
          request: {
            call: "Gamma.renameItem",
            intersect: true,
            params: {
              uuid: { template: [out("uuid")] },
              newname: { template: [out("newname")] },
            },
          },
        },
      },
    };
    const values = { uuid: "u-1", name: "alpha", newname: "beta", copies: 2 };
    expect(dialogParams(rename, values, dialogScope({}, ROW))).toEqual({
      uuid: "u-1",
      newname: "beta",
    });
  });

  it("starts a task with only its own parameters, filled in from the fields", () => {
    const pull: PluginIndexDialog = {
      ...EDIT,
      submit: {
        execute: {
          type: "task",
          title: "Pull image",
          startOnInit: true,
          canStop: true,
          request: {
            call: "Podman.imagePullBg",
            params: {
              source: {
                template: [out("newname"), { text: ":" }, out("copies")],
              },
            },
          },
        },
      },
    };
    expect(
      dialogParams(
        pull,
        { newname: "nginx", copies: 2, uuid: "u-1" },
        dialogScope({}, ROW),
      ),
    ).toEqual({ source: "nginx:2" });
  });

  it("sends nothing for a link", () => {
    const link: PluginIndexDialog = {
      ...EDIT,
      submit: { execute: { type: "link", to: { page: "home", item: "" } } },
    };
    expect(dialogParams(link, {}, {})).toBeUndefined();
  });
});
