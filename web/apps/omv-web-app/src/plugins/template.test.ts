// SPDX-License-Identifier: GPL-3.0-or-later
import type { PluginIndexNode } from "@atrium-ui/react-api-omv/generated";
import { describe, expect, it } from "vitest";
import {
  binaryUnit,
  durationText,
  evaluate,
  nowText,
  readPath,
  renderTemplate,
  textOf,
  valueOf,
} from "./template.ts";

const out = (...path: (string | number)[]): PluginIndexNode => ({
  out: { path },
});

describe("the template interpreter", () => {
  it("fills in values from the scope as text", () => {
    expect(
      renderTemplate(
        [
          { text: "Share " },
          out("name"),
          { text: " on " },
          out("_routeParams", "uuid"),
        ],
        {
          name: "media",
          _routeParams: { uuid: "u-1" },
        },
      ),
    ).toBe("Share media on u-1");
  });

  it("prints markup as the characters it is, never as markup", () => {
    expect(textOf({ template: [out("name")] }, { name: "<b>x</b>" })).toBe(
      "<b>x</b>",
    );
  });

  it("gives an object's pairs and applies a named filter to each, as OMV does", () => {
    // `{{ metadata.labels | entries | map("join", ":") }}`
    const labels = {
      filter: "map",
      value: {
        filter: "entries",
        value: { path: ["metadata", "labels"] },
        args: [],
      },
      args: [{ lit: "join" }, { lit: ":" }],
    } as const;
    expect(
      evaluate(labels, { metadata: { labels: { app: "web", tier: "front" } } }),
    ).toEqual(["app:web", "tier:front"]);
    expect(evaluate(labels, { metadata: { labels: "x" } })).toEqual([]);
    expect(
      evaluate(
        {
          filter: "map",
          value: { lit: null },
          args: [{ lit: "upper" }],
        },
        {},
      ),
    ).toEqual([]);
  });

  it("walks a loop over a list of the row, with loop.last", () => {
    // `{% for port in spec.ports %}{{ port.port }}{% if port.nodePort %}:{{ port.nodePort }}
    // {% endif %}/{{ port.protocol }}{% if not loop.last %},{% endif %}{% endfor %}`
    const nodes: PluginIndexNode[] = [
      {
        for: "port",
        in: { path: ["spec", "ports"] },
        nodes: [
          out("port", "port"),
          {
            if: [
              [
                { path: ["port", "nodePort"] },
                [{ text: ":" }, out("port", "nodePort")],
              ],
            ],
            else: [],
          },
          { text: "/" },
          out("port", "protocol"),
          {
            if: [
              [{ op: "not", a: { path: ["loop", "last"] } }, [{ text: "," }]],
            ],
            else: [],
          },
        ],
      },
    ];
    expect(
      renderTemplate(nodes, {
        spec: {
          ports: [
            { port: 80, protocol: "TCP" },
            { port: 443, nodePort: 30443, protocol: "TCP" },
          ],
        },
      }),
    ).toBe("80/TCP,443:30443/TCP");
    expect(renderTemplate(nodes, { spec: { ports: "80" } })).toBe("");
    expect(renderTemplate(nodes, {})).toBe("");
  });

  it("writes the time now as OMV's moment() does, for a starting value", () => {
    const at = new Date(2026, 11, 21, 9, 5, 7);
    expect(nowText("H:m:ss", at)).toBe("9:5:07");
    expect(nowText("YYYY-MM-DD HH:mm", at)).toBe("2026-12-21 09:05");
    // `{{ moment('H:m:ss') | split(':') | get(1) }}`: the minute now.
    const before = String(new Date().getMinutes());
    const minute = evaluate(
      {
        filter: "get",
        value: {
          filter: "split",
          value: { now: "H:m:ss" },
          args: [{ lit: ":" }],
        },
        args: [{ lit: 1 }],
      },
      {},
    );
    expect([before, String(new Date().getMinutes())]).toContain(minute);
  });

  it("reads nothing a row does not own", () => {
    expect(renderTemplate([out("toString")], {})).toBe("");
    expect(renderTemplate([out("name", "constructor")], { name: "x" })).toBe(
      "",
    );
    expect(readPath({ a: [{ b: 2 }] }, "a.0.b")).toBe(2);
  });

  it("walks if, else and set", () => {
    const nodes: PluginIndexNode[] = [
      {
        set: "label",
        value: { filter: "upper", value: { path: ["name"] }, args: [] },
      },
      {
        if: [
          [
            { op: "==", a: { path: ["enable"] }, b: { lit: true } },
            [{ text: "on: " }, out("label")],
          ],
        ],
        else: [{ text: "off" }],
      },
    ];
    expect(renderTemplate(nodes, { name: "ftp", enable: true })).toBe(
      "on: FTP",
    );
    expect(renderTemplate(nodes, { name: "ftp", enable: false })).toBe("off");
  });

  it("keeps a set inside its own template", () => {
    const scope = { name: "a" };
    renderTemplate([{ set: "name", value: { lit: "b" } }], scope);
    expect(scope.name).toBe("a");
  });

  it("knows the operators and filters the plugins use", () => {
    const scope = { size: 1610612736, list: ["a", "b"], text: " Mixed Case " };
    expect(
      evaluate(
        { filter: "binaryunit", value: { path: ["size"] }, args: [] },
        scope,
      ),
    ).toBe("1.50 GiB");
    expect(
      evaluate(
        { filter: "join", value: { path: ["list"] }, args: [{ lit: ", " }] },
        scope,
      ),
    ).toBe("a, b");
    expect(
      evaluate({ filter: "trim", value: { path: ["text"] }, args: [] }, scope),
    ).toBe("Mixed Case");
    expect(
      evaluate(
        {
          filter: "default",
          value: { path: ["missing"] },
          args: [{ lit: "-" }],
        },
        scope,
      ),
    ).toBe("-");
    expect(
      evaluate(
        { filter: "notavailable", value: { path: ["missing"] }, args: [] },
        scope,
        { notAvailable: "Not set" },
      ),
    ).toBe("Not set");
    expect(
      evaluate(
        {
          op: "ifelse",
          c: { path: ["missing"] },
          a: { lit: "yes" },
          b: { lit: "no" },
        },
        scope,
      ),
    ).toBe("no");
    expect(
      evaluate({ op: "in", a: { lit: "a" }, b: { path: ["list"] } }, scope),
    ).toBe(true);
    expect(evaluate({ op: "+", a: { lit: 2 }, b: { lit: 3 } }, scope)).toBe(5);
    expect(
      evaluate(
        {
          filter: "substr",
          value: { lit: "abcdef" },
          args: [{ lit: 1 }, { lit: 3 }],
        },
        scope,
      ),
    ).toBe("bcd");
    expect(binaryUnit(512)).toBe("512 B");
  });

  it("gives a lone value as it is and anything else as text", () => {
    expect(valueOf({ template: [out("n")] }, { n: 3 })).toBe(3);
    expect(valueOf({ template: [{ text: "#" }, out("n")] }, { n: 3 })).toBe(
      "#3",
    );
    expect(
      valueOf(
        { data: { uuid: { template: [out("id")] }, keep: true } },
        { id: "x" },
      ),
    ).toEqual({
      uuid: "x",
      keep: true,
    });
    expect(valueOf(["a", 1, null])).toEqual(["a", 1, null]);
  });

  it("slices text as OMV's slice() does, for a dashboard tile's colour", () => {
    const first3 = {
      filter: "slice",
      value: { path: ["status"] },
      args: [{ lit: 0 }, { lit: 3 }],
    } as const;
    expect(evaluate(first3, { status: "Up 3 hours" })).toBe("Up ");
    expect(evaluate(first3, { status: "Exited (0)" })).toBe("Exi");
    expect(
      evaluate({ ...first3, args: [{ lit: 1 }] }, { status: [1, 2, 3] }),
    ).toEqual([2, 3]);
  });

  it("writes a duration in the formats OMV's duration() knows", () => {
    expect(durationText(725, "mmm[m]ss[s]")).toBe("12m05s");
    expect(durationText(3725, "HH:mm:ss")).toBe("01:02:05");
    expect(durationText(3725, "H:mm:ss")).toBe("1:02:05");
    expect(durationText("90", "mm:ss")).toBe("01:30");
    expect(durationText(undefined, "mmm[m]ss[s]")).toBe("");
    expect(durationText("n/a", "HH:mm:ss")).toBe("");
    expect(
      evaluate(
        {
          filter: "duration",
          value: { path: ["t"] },
          args: [{ lit: "mmm[m]ss[s]" }],
        },
        { t: 61 },
      ),
    ).toBe("1m01s");
  });
});
