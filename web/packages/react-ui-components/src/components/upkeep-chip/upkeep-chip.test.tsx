// SPDX-License-Identifier: GPL-3.0-or-later
import { render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { UpkeepChip } from "./upkeep-chip";

describe("UpkeepChip", () => {
  it("is a button named by what it shows, with the seal for a security update", () => {
    const { container } = render(
      <UpkeepChip
        stage="updates"
        label="3 updates, 1 security, ready to install"
        word="3 updates · 1 security"
        short={3}
        sealed
        arrival={3}
      />,
    );
    const chip = screen.getByRole("button", {
      name: "3 updates, 1 security, ready to install",
    });
    expect(chip.dataset.stage).toBe("updates");
    expect(container.querySelector('[data-part="seal"]')).not.toBeNull();
    expect(container.querySelector('[data-part="lid"]')).not.toBeNull();
  });

  it("shows the install's progress along its foot while installing", () => {
    const { container } = render(
      <UpkeepChip
        stage="installing"
        label="Installing 3 updates"
        word="Installing"
        progress={0.4}
      />,
    );
    const track = container.querySelector<HTMLElement>(
      '[data-slot="upkeep-progress"]',
    );
    expect(track?.style.transform).toBe("scaleX(0.4)");
  });

  it("draws the power mark when a restart is needed", () => {
    const { container } = render(
      <UpkeepChip
        stage="restart"
        label="Restart needed"
        word="Restart needed"
      />,
    );
    expect(container.querySelector('[data-part="arc"]')).not.toBeNull();
    expect(container.querySelector('[data-part="parcel"]')).toBeNull();
  });

  it("is not drawn when there is nothing to do", () => {
    render(<UpkeepChip stage={null} label="" word="" />);
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("leaves when the work is done (at once without motion)", async () => {
    const { rerender } = render(
      <UpkeepChip stage="installing" label="Installing" word="Installing" />,
    );
    expect(screen.getByRole("button")).toBeDefined();
    rerender(<UpkeepChip stage={null} label="" word="" />);
    await waitFor(() => {
      expect(screen.queryByRole("button")).toBeNull();
    });
  });
});
