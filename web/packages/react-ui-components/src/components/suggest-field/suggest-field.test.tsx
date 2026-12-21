// SPDX-License-Identifier: GPL-3.0-or-later
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it } from "vitest";
import { Field, FieldLabel } from "../field/field";
import { SuggestField } from "./suggest-field";

const TAGS = ["1.26", "1.27", "1.27-alpine", "latest"];

function Tag({ suggestions = TAGS }: { suggestions?: readonly string[] }) {
  const [value, setValue] = useState("");
  return (
    <>
      <Field>
        <FieldLabel>Tag</FieldLabel>
        <SuggestField
          value={value}
          onValueChange={setValue}
          suggestions={suggestions}
          openLabel="Show the suggestions"
        />
      </Field>
      <output aria-label="Typed">{value}</output>
    </>
  );
}

describe("SuggestField", () => {
  it("is named by its field's label and offers the suggestions that match what is typed", async () => {
    const user = userEvent.setup();
    render(<Tag />);
    const input = screen.getByRole("combobox", { name: "Tag" });
    await user.type(input, "1.27");
    const options = await screen.findAllByRole("option");
    expect(options.map((o) => o.textContent)).toEqual(["1.27", "1.27-alpine"]);
    await user.click(screen.getByRole("option", { name: "1.27-alpine" }));
    expect(input).toHaveValue("1.27-alpine");
    expect(screen.getByRole("status", { name: "Typed" })).toHaveTextContent(
      "1.27-alpine",
    );
  });

  it("takes text that is not a suggestion", async () => {
    const user = userEvent.setup();
    render(<Tag />);
    await user.type(screen.getByRole("combobox", { name: "Tag" }), "nightly");
    expect(screen.getByRole("status", { name: "Typed" })).toHaveTextContent(
      "nightly",
    );
  });

  it("opens the whole list from its mark, and has no mark without suggestions", async () => {
    const user = userEvent.setup();
    const { unmount } = render(<Tag />);
    // Inside a Field, the field's label names the mark too, as Base UI does.
    await user.click(screen.getByRole("button", { name: "Tag" }));
    expect(await screen.findAllByRole("option")).toHaveLength(4);
    unmount();
    render(<Tag suggestions={[]} />);
    expect(screen.queryByRole("button", { name: "Tag" })).toBeNull();
  });
});
