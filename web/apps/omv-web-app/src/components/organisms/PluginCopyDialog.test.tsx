// SPDX-License-Identifier: GPL-3.0-or-later
// The text a plugin's action gives to copy: shown first, as text, and copied only with a press.
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { useShowCopyText } from "../../hooks/pluginCopyText.ts";
import "../../services/i18n/index.ts";
import { PluginCopyTextProvider } from "./PluginCopyDialog.tsx";

function Press({ text }: { text: string }) {
  const show = useShowCopyText();
  return (
    <button type="button" onClick={() => show({ page: "Fan sensors", text })}>
      Copy map
    </button>
  );
}

describe("the copy dialog", () => {
  it("shows the text as text, with the page it came from", async () => {
    const user = userEvent.setup();
    render(
      <PluginCopyTextProvider>
        <Press text={"fan1: <b>cpu</b>\nfan2: case"} />
      </PluginCopyTextProvider>,
    );
    await user.click(screen.getByRole("button", { name: "Copy map" }));
    const dialog = await screen.findByRole("dialog", { name: "Text to copy" });
    expect(dialog).toHaveTextContent("Fan sensors gave this text.");
    const text = screen.getByLabelText("Text from Fan sensors");
    expect(text.textContent).toBe("fan1: <b>cpu</b>\nfan2: case");
    expect(text.querySelector("b")).toBeNull();
    expect(screen.getByRole("button", { name: "Copy text" })).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("says so when the answer has no text, and offers nothing to copy", async () => {
    const user = userEvent.setup();
    render(
      <PluginCopyTextProvider>
        <Press text="  " />
      </PluginCopyTextProvider>,
    );
    await user.click(screen.getByRole("button", { name: "Copy map" }));
    expect(
      await screen.findByText("The answer has no text to copy."),
    ).toBeVisible();
    expect(screen.queryByRole("button", { name: "Copy text" })).toBeNull();
  });
});
