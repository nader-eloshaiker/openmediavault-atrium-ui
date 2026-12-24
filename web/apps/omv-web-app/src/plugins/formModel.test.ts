// SPDX-License-Identifier: GPL-3.0-or-later
import type { PluginIndexField } from "@atrium-ui/react-api-omv/generated";
import { describe, expect, it } from "vitest";
import { holds } from "./constraint.ts";
import {
  afterEdit,
  changedFields,
  fieldState,
  initialValues,
  NEW_OBJECT_UUID,
  problemsOf,
  requestOf,
  switchesHolding,
  switchNames,
} from "./formModel.ts";

// The FTP share form of the mock index, as the tool wrote it.
const SHARE: PluginIndexField[] = [
  { name: "uuid", type: "confObjUuid" },
  { label: "Enabled", name: "enable", type: "checkbox", value: true },
  {
    label: "Shared folder",
    name: "sharedfolderref",
    picker: "sharedFolder",
    type: "sharedFolderSelect",
    validators: {
      requiredIf: { op: "eq", args: [{ prop: "enable" }, { value: true }] },
    },
  },
  { label: "Tags", name: "comment", type: "tagInput", value: "" },
  { label: "Extra options", name: "extraoptions", type: "textarea", value: "" },
];

describe("the plugin form model", () => {
  it("starts a new object with OMV's new-object uuid and the fields' own values", () => {
    expect(initialValues(SHARE, undefined)).toEqual({
      uuid: NEW_OBJECT_UUID,
      enable: true,
      sharedfolderref: "",
      comment: "",
      extraoptions: "",
    });
  });

  it("takes an edit's values from the reply", () => {
    const loaded = {
      uuid: "u-1",
      enable: false,
      sharedfolderref: "f-1",
      comment: "a,b",
      extraoptions: "",
    };
    expect(initialValues(SHARE, loaded)).toEqual(loaded);
  });

  it("never fills a secret from the reply, and sends the stored one when left alone", () => {
    const fields: PluginIndexField[] = [
      { name: "password", type: "passwordInput", secret: true },
    ];
    const loaded = { password: "stored-secret" };
    const values = initialValues(fields, loaded);
    expect(values.password).toBe("");
    expect(requestOf(fields, values, loaded, {})).toEqual({
      password: "stored-secret",
    });
    expect(requestOf(fields, { password: "typed" }, loaded, {})).toEqual({
      password: "typed",
    });
  });

  it("refuses an empty shared folder only while the share is on", () => {
    const on = initialValues(SHARE, undefined);
    expect(problemsOf(SHARE, on).get("sharedfolderref")).toEqual({
      kind: "required",
    });
    expect(
      problemsOf(SHARE, { ...on, enable: false }).has("sharedfolderref"),
    ).toBe(false);
  });

  it("checks numbers, lengths, patterns and the plugin's own conditions", () => {
    const fields: PluginIndexField[] = [
      { name: "port", type: "numberInput", validators: { min: 1, max: 65535 } },
      { name: "time", type: "textInput", validators: { patternType: "time" } },
      {
        name: "max",
        type: "numberInput",
        validators: {
          custom: [
            {
              constraint: {
                op: "le",
                args: [{ prop: "min" }, { prop: "max" }],
              },
              message: "The highest must not be below the lowest.",
            },
          ],
        },
      },
      { name: "min", type: "numberInput" },
    ];
    const problems = problemsOf(fields, {
      port: "0",
      time: "25:00",
      max: "1",
      min: "5",
    });
    expect(problems.get("port")).toEqual({ kind: "min", min: 1 });
    expect(problems.get("time")).toEqual({ kind: "patternType", type: "time" });
    expect(problems.get("max")).toEqual({
      kind: "message",
      text: "The highest must not be below the lowest.",
    });
    expect(
      problemsOf(fields, { port: "21", time: "00:10", max: "9", min: "5" })
        .size,
    ).toBe(0);
  });

  it("shows, hides and turns off fields by their modifiers, opposite by default", () => {
    const field: PluginIndexField = {
      name: "devicefile",
      type: "textInput",
      modifiers: [
        {
          type: "disabled",
          constraint: { op: "eq", args: [{ prop: "mode" }, { value: "push" }] },
        },
      ],
    };
    expect(fieldState(field, { mode: "push" }).disabled).toBe(true);
    expect(fieldState(field, { mode: "pull" }).disabled).toBe(false);
    expect(fieldState({ name: "uuid", type: "confObjUuid" }, {}).hidden).toBe(
      true,
    );
  });

  describe("a switch only switches", () => {
    const fields: PluginIndexField[] = [
      { name: "enable", type: "checkbox" },
      { name: "mode", type: "select" },
      {
        name: "port",
        type: "numberInput",
        validators: { required: true },
        modifiers: [
          {
            type: "visible",
            constraint: { op: "truthy", args: [{ prop: "enable" }] },
          },
        ],
      },
      {
        name: "dev",
        type: "textInput",
        modifiers: [
          {
            type: "hidden",
            constraint: {
              op: "eq",
              args: [{ prop: "mode" }, { value: "pull" }],
            },
          },
        ],
      },
      {
        name: "both",
        type: "textInput",
        modifiers: [
          {
            type: "visible",
            constraint: {
              op: "and",
              args: [
                { op: "truthy", args: [{ prop: "enable" }] },
                { op: "eq", args: [{ prop: "mode" }, { value: "push" }] },
              ],
            },
          },
        ],
      },
    ];
    const switches = switchNames(fields);
    const port = fields[2] as PluginIndexField;

    it("names the checkboxes", () => {
      expect([...switches]).toEqual(["enable"]);
    });

    it("keeps a field a switch would hide in view, disabled, and does not check it", () => {
      const off = { enable: false, mode: "push", port: "" };
      expect(fieldState(port, off, switches)).toEqual({
        hidden: false,
        disabled: true,
        switchedOffBy: ["enable"],
      });
      expect(problemsOf(fields, off).has("port")).toBe(false);
      const on = { ...off, enable: true };
      expect(fieldState(port, on, switches)).toEqual({
        hidden: false,
        disabled: false,
        switchedOffBy: [],
      });
      expect(problemsOf(fields, on).get("port")).toEqual({ kind: "required" });
      // Without the switches, the classic behaviour: hidden.
      expect(fieldState(port, off).hidden).toBe(true);
    });

    it("still hides by a select, or by a condition that reads one", () => {
      const values = { enable: true, mode: "pull" };
      expect(
        fieldState(fields[3] as PluginIndexField, values, switches).hidden,
      ).toBe(true);
      expect(
        fieldState(fields[4] as PluginIndexField, values, switches).hidden,
      ).toBe(true);
    });

    it("says why once, under the switch, only while it holds a field", () => {
      expect([
        ...switchesHolding(fields, { enable: false, mode: "push" }, switches),
      ]).toEqual([["enable", false]]);
      expect(
        switchesHolding(fields, { enable: true, mode: "push" }, switches).size,
      ).toBe(0);
    });
  });

  it("names the switch that disables a field through OMV's disabled modifier (FTP's rates)", () => {
    const fields: PluginIndexField[] = [
      { name: "limittransferrate", type: "checkbox" },
      {
        name: "maxuptransferrate",
        type: "numberInput",
        modifiers: [
          {
            type: "disabled",
            constraint: {
              op: "falsy",
              args: [{ prop: "limittransferrate" }],
            },
          },
        ],
      },
    ];
    const switches = switchNames(fields);
    const rate = fields[1] as PluginIndexField;
    expect(fieldState(rate, { limittransferrate: false }, switches)).toEqual({
      hidden: false,
      disabled: true,
      switchedOffBy: ["limittransferrate"],
    });
    expect(fieldState(rate, { limittransferrate: true }, switches)).toEqual({
      hidden: false,
      disabled: false,
      switchedOffBy: [],
    });
    expect([
      ...switchesHolding(fields, { limittransferrate: false }, switches),
    ]).toEqual([["limittransferrate", false]]);
  });

  it("sets a checkbox when its condition turns on, and leaves it when opposite is false", () => {
    const fields: PluginIndexField[] = [
      { name: "mode", type: "select" },
      {
        name: "delete",
        type: "checkbox",
        modifiers: [
          {
            type: "checked",
            opposite: false,
            constraint: {
              op: "eq",
              args: [{ prop: "mode" }, { value: "mirror" }],
            },
          },
        ],
      },
    ];
    const start = { mode: "copy", delete: false };
    const mirror = afterEdit(fields, start, "mode", "mirror");
    expect(mirror.delete).toBe(true);
    expect(afterEdit(fields, mirror, "mode", "copy").delete).toBe(true);
  });

  it("fills a value that follows other fields at the start and on each change of them", () => {
    // ClamAV's scan form: the schedule in words, from the minute and the hour.
    const fields: PluginIndexField[] = [
      { label: "Minute", name: "minute", type: "textInput", value: "30" },
      { label: "Hour", name: "hour", type: "textInput", value: "2" },
      { label: "Tags", name: "comment", type: "textInput", value: "" },
      {
        label: "Time of execution",
        name: "cronexprdesc",
        type: "textInput",
        disabled: true,
        submitValue: false,
        value: "",
        modifiers: [
          {
            type: "value",
            deps: ["minute", "hour"],
            typeConfig: {
              template: [
                { out: { path: ["minute"] } },
                { text: " " },
                { out: { path: ["hour"] } },
              ],
            },
          },
        ],
      },
    ];
    const start = initialValues(fields, undefined);
    expect(start.cronexprdesc).toBe("30 2");
    const later = afterEdit(fields, start, "hour", "4");
    expect(later.cronexprdesc).toBe("30 4");
    // A field it does not follow leaves it alone.
    const edited = { ...later, cronexprdesc: "kept" };
    expect(afterEdit(fields, edited, "comment", "x").cronexprdesc).toBe("kept");
  });

  it("sends every field, numbers as numbers, and leaves out what asks not to be sent", () => {
    const fields: PluginIndexField[] = [
      { name: "port", type: "numberInput" },
      { name: "enable", type: "checkbox" },
      { name: "note", type: "textInput", submitValue: false },
      { name: "rule", type: "divider" },
    ];
    expect(
      requestOf(fields, { port: "21", enable: true, note: "x" }, undefined, {
        extra: "y",
      }),
    ).toEqual({
      port: 21,
      enable: true,
      extra: "y",
    });
  });

  it("names the fields that changed", () => {
    const start = initialValues(SHARE, undefined);
    expect(changedFields(SHARE, start, { ...start, comment: "a" })).toEqual([
      "comment",
    ]);
  });

  it("evaluates the index's conditions", () => {
    expect(
      holds(
        {
          op: "and",
          args: [
            { op: "truthy", args: [{ prop: "a" }] },
            { op: "notEmpty", args: [{ prop: "b" }] },
          ],
        },
        { a: "1", b: "x" },
      ),
    ).toBe(true);
    expect(
      holds(
        { op: "in", args: [{ prop: "a" }, { value: ["x", "y"] }] },
        { a: "y" },
      ),
    ).toBe(true);
    expect(
      holds({ op: "uuid", args: [{ prop: "a" }] }, { a: NEW_OBJECT_UUID }),
    ).toBe(true);
    expect(
      holds(
        {
          op: "if",
          args: [{ op: "falsy", args: [{ prop: "a" }] }, { value: false }],
        },
        { a: true },
      ),
    ).toBe(true);
  });
});
