// SPDX-License-Identifier: GPL-3.0-or-later
import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import {
  secretEdits,
  useSecretValues,
  withoutSecrets,
} from "./useSecretValues.ts";

describe("withoutSecrets", () => {
  it("drops the secret fields and keeps the others", () => {
    expect(
      withoutSecrets({ name: "a", password: "x", port: "22" }, ["password"]),
    ).toEqual({ name: "a", port: "22" });
  });

  it("keeps everything when the form has no secret", () => {
    expect(withoutSecrets({ name: "a" }, [])).toEqual({ name: "a" });
  });
});

describe("secretEdits", () => {
  it("lists the secret fields an edit changed, and only those", () => {
    expect(
      secretEdits(
        { name: "a", password: "", token: "t" },
        { name: "b", password: "x", token: "t" },
        ["password", "token"],
      ),
    ).toEqual([["password", "x"]]);
  });

  it("lists nothing when no secret changed", () => {
    expect(
      secretEdits({ name: "a", password: "" }, { name: "b", password: "" }, [
        "password",
      ]),
    ).toEqual([]);
  });
});

describe("useSecretValues", () => {
  it("holds what is typed by field name, and clear empties all with a new key", () => {
    const { result } = renderHook(() => useSecretValues());
    expect(result.current.values).toEqual({});
    act(() => {
      result.current.set("password", "x");
    });
    act(() => {
      result.current.set("token", "y");
    });
    expect(result.current.values).toEqual({ password: "x", token: "y" });
    const before = result.current.key;
    act(() => {
      result.current.clear();
    });
    expect(result.current.values).toEqual({});
    expect(result.current.key).not.toBe(before);
  });
});
