// SPDX-License-Identifier: GPL-3.0-or-later
// The help margin (proposal 7.3, Tests): a note is read with its control in both homes and while
// hidden; focus marks it; hover leaves the mark alone while a control has focus; the home switches at
// 900px without the note's id changing; "Show help" shows the notes inline; rules are always in view.
import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "../dialog/dialog";
import {
  Field,
  FieldControl,
  FieldHint,
  FieldLabel,
  FieldRule,
} from "../field/field";
import { FormHeader } from "../form-header/form-header";
import { FormSection } from "../form-section/form-section";
import { Page, PageHeader, PageSection } from "../page-layout/page-layout";
import { HelpNote, HelpPreferenceProvider } from "./help-margin";

// The page's region: its width decides the home. One observer stands in for ResizeObserver.
let regionWidth = 1200;
const observers = new Set<() => void>();

class FakeResizeObserver {
  private readonly callback: () => void;
  constructor(callback: () => void) {
    this.callback = callback;
  }
  observe() {
    observers.add(this.callback);
  }
  unobserve() {
    // Nothing is observed one element at a time here.
  }
  disconnect() {
    observers.delete(this.callback);
  }
}

function resize(width: number) {
  regionWidth = width;
  act(() => {
    for (const callback of [...observers]) {
      callback();
    }
  });
}

beforeEach(() => {
  regionWidth = 1200;
  vi.stubGlobal("ResizeObserver", FakeResizeObserver);
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
    function (this: HTMLElement) {
      const width = this.dataset.slot === "page" ? regionWidth : 0;
      return {
        width,
        height: 0,
        top: 0,
        left: 0,
        right: width,
        bottom: 0,
        x: 0,
        y: 0,
        toJSON: () => ({}),
      };
    },
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.useRealTimers();
  observers.clear();
});

function TimePage() {
  return (
    <Page
      help="auto"
      helpLabel="Help for Date and time"
      header={
        <PageHeader
          title={<h1>Date and time</h1>}
          about="Logs, schedules and file times use the clock and time zone of the NAS."
        />
      }
    >
      <PageSection>
        <Field>
          <FieldLabel>Time zone</FieldLabel>
          <FieldControl />
          <FieldHint>Logs and schedules use this zone.</FieldHint>
        </Field>
        <Field>
          <FieldLabel>Time servers</FieldLabel>
          <FieldControl />
          <FieldHint>
            The NAS sets its clock from these servers over NTP.
          </FieldHint>
          <FieldRule>Names or addresses, separated by commas.</FieldRule>
        </Field>
      </PageSection>
    </Page>
  );
}

function describedBy(control: HTMLElement): string {
  return (control.getAttribute("aria-describedby") ?? "")
    .split(" ")
    .map((id) => document.getElementById(id)?.textContent ?? "")
    .join(" | ");
}

function margin() {
  return screen.queryByRole("complementary", {
    name: "Help for Date and time",
  });
}

function markedText(): string | null {
  return margin()?.querySelector("[data-marked]")?.textContent ?? null;
}

describe("the help margin", () => {
  it("stands beside the content from 900px, with every note in page order", () => {
    render(<TimePage />);
    const aside = margin();
    expect(aside).not.toBeNull();
    const notes = [
      ...(aside?.querySelectorAll("[data-slot=help-margin-note]") ?? []),
    ].map((n) => n.textContent);
    expect(notes).toEqual([
      "Logs, schedules and file times use the clock and time zone of the NAS.",
      "Time zoneLogs and schedules use this zone.",
      "Time serversThe NAS sets its clock from these servers over NTP.",
    ]);
    // No (i) and no "Show help" while the notes have room.
    expect(screen.queryByRole("button", { name: /more about/i })).toBeNull();
    expect(screen.queryByRole("button", { name: "Show help" })).toBeNull();
  });

  it("reads the note and the rule with the control, in both homes and while hidden", () => {
    render(<TimePage />);
    const servers = screen.getByRole("textbox", { name: "Time servers" });
    const wide = describedBy(servers);
    expect(wide).toContain(
      "The NAS sets its clock from these servers over NTP.",
    );
    expect(wide).toContain("Names or addresses, separated by commas.");
    const ids = servers.getAttribute("aria-describedby");

    resize(600);
    expect(margin()).toBeNull();
    // Hidden inline, still read, by the same ids.
    expect(servers.getAttribute("aria-describedby")).toBe(ids);
    expect(describedBy(servers)).toContain(
      "The NAS sets its clock from these servers over NTP.",
    );
    expect(
      screen.getByText("The NAS sets its clock from these servers over NTP."),
    ).not.toBeVisible();
    // The rule is always in view.
    expect(
      screen.getByText("Names or addresses, separated by commas."),
    ).toBeVisible();
  });

  it("switches home at 900px", () => {
    render(<TimePage />);
    resize(899);
    expect(margin()).toBeNull();
    expect(
      screen.getByRole("button", { name: "Show help" }),
    ).toBeInTheDocument();
    resize(900);
    expect(margin()).not.toBeNull();
    expect(screen.queryByRole("button", { name: "Show help" })).toBeNull();
  });

  it("shows the notes under their owners when Show help is pressed", async () => {
    regionWidth = 390;
    const user = userEvent.setup();
    render(<TimePage />);
    const button = screen.getByRole("button", { name: "Show help" });
    expect(button).toHaveAttribute("aria-pressed", "false");
    const note = screen.getByText("Logs and schedules use this zone.");
    expect(note).not.toBeVisible();
    await user.click(button);
    expect(button).toHaveAttribute("aria-pressed", "true");
    expect(note).toBeVisible();
    expect(
      screen.getByText(
        "Logs, schedules and file times use the clock and time zone of the NAS.",
      ),
    ).toBeVisible();
  });

  it("takes the stored choice and hands the reader's back", async () => {
    regionWidth = 390;
    const user = userEvent.setup();
    const onShownChange = vi.fn();
    render(
      <HelpPreferenceProvider shown onShownChange={onShownChange}>
        <TimePage />
      </HelpPreferenceProvider>,
    );
    const button = screen.getByRole("button", { name: "Show help" });
    expect(button).toHaveAttribute("aria-pressed", "true");
    await user.click(button);
    expect(onShownChange).toHaveBeenCalledWith(false);
  });

  it("marks the note of the setting in focus", async () => {
    const user = userEvent.setup();
    render(<TimePage />);
    expect(markedText()).toBeNull();
    await user.click(screen.getByRole("textbox", { name: "Time servers" }));
    expect(markedText()).toBe(
      "Time serversThe NAS sets its clock from these servers over NTP.",
    );
    // Leaving every row keeps the last mark.
    await user.click(document.body);
    expect(markedText()).toContain("Time servers");
  });

  it("marks on a resting pointer, but never while a control has focus", () => {
    vi.useFakeTimers();
    render(<TimePage />);
    const zone = screen.getByRole("textbox", { name: "Time zone" });
    const servers = screen.getByRole("textbox", { name: "Time servers" });
    const zoneField = zone.closest<HTMLElement>("[data-slot=field]");
    const serversField = servers.closest<HTMLElement>("[data-slot=field]");
    if (!zoneField || !serversField) {
      throw new Error("no field");
    }
    // A pointer passing over marks nothing; one resting 300ms marks.
    fireEvent.pointerEnter(serversField, { pointerType: "mouse" });
    act(() => {
      vi.advanceTimersByTime(200);
    });
    fireEvent.pointerLeave(serversField, { pointerType: "mouse" });
    expect(markedText()).toBeNull();
    fireEvent.pointerEnter(serversField, { pointerType: "mouse" });
    act(() => {
      vi.advanceTimersByTime(300);
    });
    expect(markedText()).toContain("Time servers");

    // Typing in the time zone: hover leaves its mark alone.
    act(() => {
      zone.focus();
    });
    expect(markedText()).toContain("Time zone");
    fireEvent.pointerEnter(serversField, { pointerType: "mouse" });
    act(() => {
      vi.advanceTimersByTime(600);
    });
    expect(markedText()).toContain("Time zone");
  });

  it("has no margin and no button on a page with no notes", () => {
    regionWidth = 390;
    render(
      <Page
        help="auto"
        helpLabel="Help for tank"
        header={<PageHeader title={<h1>tank</h1>} />}
      >
        <PageSection heading="Scrub">
          <p>A scrub reads every disk for hours.</p>
        </PageSection>
      </Page>,
    );
    expect(screen.queryByRole("button", { name: "Show help" })).toBeNull();
    resize(1400);
    expect(screen.queryByRole("complementary")).toBeNull();
  });

  it("shows a hint in view outside a page, with no (i), and draws plugin words as text", () => {
    render(
      <>
        <Field>
          <FieldLabel>Port</FieldLabel>
          <FieldControl />
          <FieldHint>The port the server listens on.</FieldHint>
        </Field>
        <HelpNote>{"<b>not bold</b>"}</HelpNote>
      </>,
    );
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.getByText("The port the server listens on.")).toBeVisible();
    expect(screen.getByText("<b>not bold</b>")).toBeVisible();
    expect(document.querySelector("b")).toBeNull();
  });
});

// A note that appears (a setting turned on) takes its place in page order.
describe("a note that appears", () => {
  it("stands in its place in the margin", async () => {
    const user = userEvent.setup();
    function Toggleable() {
      const [on, setOn] = React.useState(false);
      return (
        <Page
          help="auto"
          helpLabel="Help for Date and time"
          header={<PageHeader title={<h1>Date and time</h1>} />}
        >
          <PageSection>
            <Field>
              <FieldLabel>Use time servers</FieldLabel>
              <button type="button" onClick={() => setOn(true)}>
                Turn on
              </button>
              <FieldHint>The NAS sets its clock over NTP.</FieldHint>
            </Field>
            {on ? (
              <Field>
                <FieldLabel>Time servers</FieldLabel>
                <FieldControl />
                <FieldHint>Where the time comes from.</FieldHint>
              </Field>
            ) : null}
            <Field>
              <FieldLabel>Gives the time to</FieldLabel>
              <FieldControl />
              <FieldHint>
                Computers that may ask this NAS for the time.
              </FieldHint>
            </Field>
          </PageSection>
        </Page>
      );
    }
    render(<Toggleable />);
    await user.click(screen.getByRole("button", { name: "Turn on" }));
    const headings = [
      ...(margin()?.querySelectorAll(
        "[data-slot=help-margin-note] > p:first-child",
      ) ?? []),
    ].map((p) => p.textContent);
    expect(headings).toEqual([
      "Use time servers",
      "Time servers",
      "Gives the time to",
    ]);
  });
});

// A create form and a dialog hold their own notes; one that adds something starts with them shown.
describe("forms and dialogs", () => {
  it("starts a create form with its notes in view, its header holding Show help", async () => {
    const user = userEvent.setup();
    render(
      <HelpPreferenceProvider shown={false} onShownChange={() => undefined}>
        <Page helpStartShown>
          <FormHeader
            title="Add a shared folder"
            about="A shared folder is a folder that computers open over the network."
          />
          <FormSection
            question="Who can open it?"
            note="Everyone here suits a household. Choose people for anything private."
          >
            <p>Everyone here can read and change files.</p>
          </FormSection>
        </Page>
      </HelpPreferenceProvider>,
    );
    const show = screen.getByRole("button", { name: "Show help" });
    expect(show).toHaveAttribute("aria-pressed", "true");
    expect(
      screen.getByText(
        "A shared folder is a folder that computers open over the network.",
      ),
    ).toBeVisible();
    const note = screen.getByText(
      "Everyone here suits a household. Choose people for anything private.",
    );
    expect(note).toBeVisible();
    await user.click(show);
    expect(note).not.toBeVisible();
    // The question's group still names it, and no (i) is drawn.
    expect(screen.queryByRole("button", { name: /^More about/u })).toBeNull();
  });

  it("keeps a dialog's notes in the dialog, not in the page's margin", () => {
    render(
      <HelpPreferenceProvider shown={false} onShownChange={() => undefined}>
        <TimePage />
        <Dialog open>
          <DialogContent helpStartShown>
            <DialogHeader>
              <DialogTitle>Add a key</DialogTitle>
            </DialogHeader>
            <Field>
              <FieldLabel>Tags</FieldLabel>
              <FieldControl />
              <FieldHint>Words that describe the key.</FieldHint>
            </Field>
          </DialogContent>
        </Dialog>
      </HelpPreferenceProvider>,
    );
    const dialog = screen.getByRole("dialog");
    expect(dialog.querySelector('[data-slot="help-note"]')?.textContent).toBe(
      "Words that describe the key.",
    );
    expect(screen.getByText("Words that describe the key.")).toBeVisible();
    expect(margin()?.textContent ?? "").not.toContain(
      "Words that describe the key.",
    );
  });
});
