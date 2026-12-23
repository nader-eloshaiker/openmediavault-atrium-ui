// SPDX-License-Identifier: GPL-3.0-or-later
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PictureName } from "./picture-name";

const parts = (container: HTMLElement) =>
  [...container.querySelectorAll('[data-part="name-part"]')].map(
    (p) => p.textContent,
  );

describe("PictureName", () => {
  it("breaks a host name only after its dots, never inside a part", () => {
    // owner, 2026-12-23: "nas.localdomain" broke as "nas.locald" over "omain".
    const { container } = render(<PictureName name="nas.example.org" />);
    expect(parts(container)).toEqual(["nas.", "example.", "org"]);
    expect(container.querySelectorAll("wbr")).toHaveLength(2);
    const name = container.querySelector('[data-slot="picture-name"]');
    expect(name).toHaveTextContent("nas.example.org");
    expect(name).toHaveClass("[overflow-wrap:normal]");
  });

  it("keeps each part on one line, cut with an ellipsis when it is too long, and the whole name as its title", () => {
    const { container } = render(<PictureName name="dev-disk-by-label" />);
    expect(parts(container)).toEqual(["dev-", "disk-", "by-", "label"]);
    for (const part of container.querySelectorAll('[data-part="name-part"]')) {
      expect(part).toHaveClass("truncate", "max-w-full");
    }
    expect(container.querySelector("bdi")).toHaveAttribute(
      "title",
      "dev-disk-by-label",
    );
  });

  it("wraps between words, and isolates the name's direction", () => {
    const { container } = render(<PictureName name="Your computer" />);
    expect(parts(container)).toEqual(["Your", "computer"]);
    expect(container.querySelector("bdi")).toHaveAttribute("dir", "auto");
    expect(container.querySelector("bdi")).toHaveTextContent("Your computer");
  });

  it("renders markup-looking names as text", () => {
    const { container } = render(<PictureName name="<b>nas</b>" />);
    expect(container.querySelector("b")).toBeNull();
    expect(container).toHaveTextContent("<b>nas</b>");
  });
});
