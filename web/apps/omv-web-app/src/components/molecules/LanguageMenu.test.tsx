// SPDX-License-Identifier: GPL-3.0-or-later
// The language menu names the language in use and offers the languages the app carries.
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import "../../services/i18n/index.ts";
import { LanguageMenu } from "./LanguageMenu.tsx";

describe("LanguageMenu", () => {
  it("names the language in use and offers each language, the one in use chosen", async () => {
    render(<LanguageMenu />);
    const button = screen.getByRole("button", { name: "Language: English" });
    expect(button).toHaveTextContent("English");
    await userEvent.click(button);
    const english = await screen.findByRole("menuitemradio", {
      name: "English",
    });
    expect(english).toHaveAttribute("aria-checked", "true");
    expect(english).toHaveAttribute("lang", "en");
  });
});
