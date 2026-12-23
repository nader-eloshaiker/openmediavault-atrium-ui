// SPDX-License-Identifier: GPL-3.0-or-later
// Help when asked: "Which should I choose?" opens its answer in place, only when pressed, and says it
// is open. Text from a caller renders as text.
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { HelpDisclosure } from "./help";

describe("HelpDisclosure", () => {
  const answer = "Choose Windows and Mac unless a device asks for NFS.";

  it("is a disclosure under the question that opens only when pressed", async () => {
    const user = userEvent.setup();
    render(
      <HelpDisclosure question="Which should I choose?">
        <p>{answer}</p>
      </HelpDisclosure>,
    );
    const trigger = screen.getByRole("button", {
      name: "Which should I choose?",
    });
    expect(trigger).toHaveTextContent("Which should I choose?");
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    await user.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText(answer)).toBeVisible();
  });

  it("renders markup-looking text as text", async () => {
    const user = userEvent.setup();
    render(
      <HelpDisclosure question="Which should I choose?">
        {"<b>not bold</b>"}
      </HelpDisclosure>,
    );
    await user.click(
      screen.getByRole("button", { name: "Which should I choose?" }),
    );
    expect(screen.getByText("<b>not bold</b>")).toBeVisible();
    expect(document.querySelector("b")).toBeNull();
  });
});
