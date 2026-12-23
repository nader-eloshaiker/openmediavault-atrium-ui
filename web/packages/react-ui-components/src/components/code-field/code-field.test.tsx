// SPDX-License-Identifier: GPL-3.0-or-later
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { describe, expect, it } from "vitest";
import { CodeField } from "./code-field";

describe("CodeField", () => {
  it("is a tall labelled textarea that keeps its lines as written", () => {
    render(
      <CodeField label="File" language="YAML" defaultValue={"a:\n  b: 1"} />,
    );
    const area = screen.getByRole("textbox", { name: "File" });
    expect(area.tagName).toBe("TEXTAREA");
    expect(area).toHaveAttribute("rows", "14");
    expect(area).toHaveAttribute("wrap", "off");
    expect(area).toHaveAttribute("spellcheck", "false");
    expect(area).toHaveValue("a:\n  b: 1");
  });

  it("names its language beside the label, not in it", () => {
    render(<CodeField label="Environment" language="Shell" />);
    expect(screen.getByText("Shell")).toHaveAttribute(
      "data-slot",
      "code-language",
    );
    expect(
      screen.getByRole("textbox", { name: "Environment" }),
    ).toBeInTheDocument();
  });

  it("names no language for plain text", () => {
    const { container } = render(<CodeField label="Body" />);
    expect(container.querySelector('[data-slot="code-language"]')).toBeNull();
  });

  it("edits markup as the characters it is", async () => {
    function Controlled() {
      const [value, setValue] = React.useState("");
      return (
        <CodeField
          label="Body"
          value={value}
          onChange={(event) => setValue(event.target.value)}
        />
      );
    }
    const { container } = render(<Controlled />);
    const area = screen.getByRole("textbox", { name: "Body" });
    await userEvent.type(area, "<b>x</b>");
    expect(area).toHaveValue("<b>x</b>");
    expect(container.querySelector("b")).toBeNull();
  });
});
