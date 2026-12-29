// SPDX-License-Identifier: GPL-3.0-or-later
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import copy from "../../locales/en/common.json";
import "../../services/i18n/index.ts";
import { SectionBoundary } from "./SectionBoundary.tsx";

let broken = true;
function Fragile() {
  if (broken) {
    throw { message: "No such disk" };
  }
  return <p>drawn</p>;
}

describe("SectionBoundary", () => {
  it("keeps the rest of the page when one region fails, and tries again", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    render(
      <>
        <SectionBoundary name="the map">
          <Fragile />
        </SectionBoundary>
        <p>the rest</p>
      </>,
    );
    expect(screen.getByText(copy.sectionError.title)).toBeInTheDocument();
    expect(screen.getByText("the rest")).toBeInTheDocument();
    expect(spy).toHaveBeenCalledWith(
      "Atrium UI could not draw the map. Object: No such disk",
    );
    broken = false;
    await userEvent.click(
      screen.getByRole("button", { name: copy.sectionError.retry }),
    );
    expect(screen.getByText("drawn")).toBeInTheDocument();
    spy.mockRestore();
  });
});
