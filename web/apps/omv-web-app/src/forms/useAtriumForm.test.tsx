// SPDX-License-Identifier: GPL-3.0-or-later
// The form layer: a draft over what the server holds, the model's comparison, the checks with the
// contract's schema under the page's words, and when problems show.
import { SshSetRequestSchema } from "@atrium-ui/react-api-omv/forms";
import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { watchStorage } from "../test/secrets.ts";
import { contractAccepts, contractRefuses } from "./contractRefuses.ts";
import { useAtriumForm, type AtriumFormOptions } from "./useAtriumForm.ts";
import { useSecretField } from "./useSecretField.ts";

interface Draft {
  name: string;
  on: boolean;
}

const SAVED: Draft = { name: "media", on: false };

function setup(
  saved: Draft,
  options: Partial<AtriumFormOptions<Draft, string>> = {},
) {
  return renderHook(
    ({ stored }: { stored: Draft }) =>
      useAtriumForm<Draft>({
        defaultValues: stored,
        isDirty: (d) => d.name !== stored.name || d.on !== stored.on,
        validate: (d) => ({
          name: d.name.trim() === "" ? "A name is required." : undefined,
        }),
        ...options,
      }),
    { initialProps: { stored: saved } },
  );
}

describe("useAtriumForm", () => {
  it("shows what the server holds at rest, and a new read shows through", () => {
    const { result, rerender } = setup(SAVED);
    expect(result.current.values).toEqual(SAVED);
    expect(result.current.dirty).toBe(false);
    rerender({ stored: { name: "photos", on: true } });
    expect(result.current.values).toEqual({ name: "photos", on: true });
    expect(result.current.dirty).toBe(false);
  });

  it("starts a draft from the latest read, not the first", () => {
    const { result, rerender } = setup({ name: "", on: false });
    rerender({ stored: SAVED });
    act(() => result.current.edit({ on: true }));
    expect(result.current.values).toEqual({ name: "media", on: true });
  });

  it("keeps the reader's draft over a new read", () => {
    const { result, rerender } = setup(SAVED);
    act(() => result.current.edit({ on: true }));
    expect(result.current.values).toEqual({ name: "media", on: true });
    expect(result.current.dirty).toBe(true);
    rerender({ stored: { name: "photos", on: false } });
    expect(result.current.values).toEqual({ name: "media", on: true });
  });

  it("lets the draft go when an edit leaves no change, with restWhenClean", () => {
    const { result, rerender } = setup(SAVED, { restWhenClean: true });
    act(() => result.current.edit({ on: true }));
    act(() => result.current.edit({ on: false }));
    expect(result.current.dirty).toBe(false);
    rerender({ stored: { name: "photos", on: false } });
    expect(result.current.values).toEqual({ name: "photos", on: false });
  });

  it("keeps an unchanged draft without restWhenClean", () => {
    const { result, rerender } = setup(SAVED);
    act(() => result.current.edit({ on: true }));
    act(() => result.current.edit({ on: false }));
    rerender({ stored: { name: "photos", on: false } });
    expect(result.current.values).toEqual(SAVED);
  });

  it("replaces the draft as a whole, or from the one before", () => {
    const { result } = setup(SAVED);
    act(() => result.current.set({ name: "a", on: true }));
    expect(result.current.values).toEqual({ name: "a", on: true });
    act(() => result.current.set((d) => ({ ...d, name: `${d.name}b` })));
    expect(result.current.values).toEqual({ name: "ab", on: true });
  });

  it("discards back to rest: no draft, no field left, no save tried", () => {
    const { result } = setup(SAVED);
    act(() => result.current.edit({ name: "" }));
    act(() => result.current.blur("name"));
    act(() => result.current.attempt());
    expect(result.current.checked()).toBe(true);
    act(() => result.current.discard());
    expect(result.current.values).toEqual(SAVED);
    expect(result.current.dirty).toBe(false);
    expect(result.current.checked()).toBe(false);
    expect(result.current.checked("name")).toBe(false);
  });

  it("checks every render, and shows a problem once its field is left or a save is tried", () => {
    const { result } = setup(SAVED);
    act(() => result.current.edit({ name: " " }));
    expect(result.current.problems).toEqual({ name: "A name is required." });
    expect(result.current.checked("name")).toBe(false);
    act(() => result.current.blur("name"));
    expect(result.current.checked("name")).toBe(true);
    expect(result.current.checked("on")).toBe(false);
    expect(result.current.checked()).toBe(true);
    act(() => result.current.discard());
    act(() => result.current.attempt());
    expect(result.current.checked("on")).toBe(true);
  });

  it("gives the same problems to TanStack Form's own field state", () => {
    const { result } = setup(SAVED);
    act(() => result.current.edit({ name: "" }));
    expect(result.current.api.state.fieldMeta.name?.errors).toEqual([
      "A name is required.",
    ]);
    act(() => result.current.edit({ name: "ok" }));
    expect(result.current.api.state.fieldMeta.name?.errors).toEqual([]);
  });

  it("tells a parent when it starts and stops holding a change", () => {
    const onDirtyChange = vi.fn();
    const { result } = setup(SAVED, { onDirtyChange });
    expect(onDirtyChange).toHaveBeenLastCalledWith(false);
    act(() => result.current.edit({ on: true }));
    expect(onDirtyChange).toHaveBeenLastCalledWith(true);
    act(() => result.current.discard());
    expect(onDirtyChange).toHaveBeenLastCalledWith(false);
  });

  it("writes nothing to browser storage (UI-13)", () => {
    const storage = watchStorage();
    const { result } = setup(SAVED);
    act(() => result.current.edit({ name: "private-name" }));
    act(() => result.current.attempt());
    expect(storage.wrote("private-name")).toBe(false);
  });
});

describe("contractRefuses", () => {
  const ssh = {
    enable: true,
    port: 22,
    passwordauthentication: true,
    pubkeyauthentication: true,
    permitrootlogin: false,
    tcpforwarding: false,
    compression: false,
    extraoptions: "",
  };

  it.each([
    { name: "a valid request", request: ssh, refused: [] },
    { name: "port 0", request: { ...ssh, port: 0 }, refused: ["port"] },
    { name: "port 65536", request: { ...ssh, port: 65536 }, refused: ["port"] },
    {
      name: "a port as text",
      request: { ...ssh, port: "22" },
      refused: ["port"],
    },
    { name: "a half port", request: { ...ssh, port: 22.5 }, refused: ["port"] },
    {
      name: "a field the contract does not name",
      request: { ...ssh, other: 1 },
      refused: ["other"],
    },
  ])("$name", ({ request, refused }) => {
    expect([...contractRefuses(SshSetRequestSchema, request)]).toEqual(refused);
  });

  it("checks one field with its entry of the schema", () => {
    expect(contractAccepts(SshSetRequestSchema.entries.port, 2222)).toBe(true);
    expect(contractAccepts(SshSetRequestSchema.entries.port, -1)).toBe(false);
  });
});

describe("useSecretField", () => {
  it("starts empty, hands the typed text over once, and remounts its input", () => {
    const { result } = renderHook(() => useSecretField());
    expect(result.current.value).toBe("");
    const key = result.current.key;
    act(() => result.current.onChange("EXAMPLE-PASSWORD"));
    expect(result.current.value).toBe("EXAMPLE-PASSWORD");
    let typed = "";
    act(() => {
      typed = result.current.take();
    });
    expect(typed).toBe("EXAMPLE-PASSWORD");
    expect(result.current.value).toBe("");
    expect(result.current.key).not.toBe(key);
  });
});
