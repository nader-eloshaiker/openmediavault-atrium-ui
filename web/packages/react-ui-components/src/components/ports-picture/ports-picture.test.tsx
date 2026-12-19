// SPDX-License-Identifier: GPL-3.0-or-later
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PortsPicture, type PortsPicturePort } from "./ports-picture";

const ports: PortsPicturePort[] = [
  {
    id: "enp2s0",
    kind: "ethernet",
    name: "enp2s0",
    link: true,
    state: "1 Gbit/s",
    addresses: ["192.0.2.10/24"],
  },
  {
    id: "enp3s0",
    kind: "ethernet",
    name: "enp3s0",
    link: true,
    state: "1 Gbit/s",
  },
  {
    id: "enp4s0",
    kind: "ethernet",
    name: "enp4s0",
    link: false,
    state: "No link",
  },
];

const common = {
  browserLabel: "This browser",
  hostLabel: "nas",
  label: "The NAS's ports.",
};

describe("PortsPicture", () => {
  it("is one image named by its sentence", () => {
    render(<PortsPicture {...common} ports={ports} thisPort="enp2s0" />);
    expect(
      screen.getByRole("img", { name: "The NAS's ports." }),
    ).toBeInTheDocument();
  });

  it("runs packets only on the cable of this page's port", () => {
    const { container } = render(
      <PortsPicture {...common} ports={ports} thisPort="enp2s0" />,
    );
    expect(container.querySelectorAll('[data-part="cable"]')).toHaveLength(1);
    expect(container.querySelectorAll('[data-part="packets"]')).toHaveLength(1);
    expect(container.querySelectorAll('[data-part="socket"]')).toHaveLength(3);
  });

  it("stands this browser apart, with no cable, when the port is not known", () => {
    const { container } = render(
      <PortsPicture {...common} ports={ports} thisPort={null} />,
    );
    expect(container.querySelectorAll('[data-part="cable"]')).toHaveLength(0);
    expect(screen.getByText("This browser")).toBeInTheDocument();
    // Joined to the NAS, not to a port.
    expect(
      container.querySelectorAll('[data-part="browser-lead"]'),
    ).toHaveLength(1);
  });

  it("draws a group as a bracket under its ports, with its name", () => {
    const { container } = render(
      <PortsPicture
        {...common}
        ports={ports}
        thisPort="enp2s0"
        groups={[
          { id: "bond0", ports: ["enp3s0", "enp4s0"], title: "bond0 802.3ad" },
        ]}
      />,
    );
    const bracket = container.querySelector('[data-part="bracket"]');
    expect(bracket).toHaveTextContent("bond0 802.3ad");
    expect(bracket?.getAttribute("style")).toContain("--c: 2");
    expect(bracket?.getAttribute("style")).toContain("--s: 2");
  });

  it("holds no packets on a plan", () => {
    const { container } = render(
      <PortsPicture {...common} ports={ports} thisPort="enp2s0" live={false} />,
    );
    expect(container.querySelectorAll('[data-part="packets"]')).toHaveLength(0);
  });
});
