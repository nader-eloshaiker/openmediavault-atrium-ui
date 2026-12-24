// SPDX-License-Identifier: GPL-3.0-or-later
// The loading screen (slice 16): its steps and their ticks, the NAS's name once known, the polite
// status of where it is, and the sign-in form giving way to it in place, then to the dashboard. The
// app runs on MSW serving the contract's examples, as renderApp boots it; the screen is mounted beside
// it, as main.tsx mounts it in its own root.
import { render, screen, waitFor, within } from "@testing-library/react";
import { StrictMode } from "react";
import { afterEach, describe, expect, it } from "vitest";
import type { BootProgress } from "../../boot/bootProgress.ts";
import { bootProgress, createBootProgress } from "../../boot/bootProgress.ts";
import "../../services/i18n/index.ts";
import { findDashboard } from "../../test/dashboard.ts";
import { renderApp } from "../../test/renderApp.tsx";
import { BootScreen } from "./BootScreen.tsx";

afterEach(() => {
  // The page's one store outlives a test: leave it done for the next.
  bootProgress.dispatch({ type: "giveWay" });
  bootProgress.dispatch({ type: "faded" });
});

const steps = () =>
  within(screen.getByRole("list", { name: "Steps of opening the interface" }));

function stepState(name: string): string | null {
  const item = steps().getByText(name).closest('[data-slot="run-step"]');
  return item?.getAttribute("data-state") ?? null;
}

function showScreen(progress: BootProgress) {
  return render(
    <StrictMode>
      <BootScreen progress={progress} app={null} />
    </StrictMode>,
  );
}

describe("the loading screen's card", () => {
  it("shows the three steps, the first in progress, and says so politely", () => {
    const progress = createBootProgress();
    progress.dispatch({ type: "begin", from: "load" });
    showScreen(progress);
    expect(
      screen.getByRole("heading", { name: "Opening the interface" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Connecting to the NAS")).toBeInTheDocument();
    expect(stepState("Checking your session")).toBe("running");
    expect(stepState("Reading the system")).toBe("waiting");
    expect(stepState("Opening the dashboard")).toBe("waiting");
    expect(screen.getByRole("status")).toHaveTextContent(
      "Checking your session: Working",
    );
  });

  it("ticks each step as it is heard, and names the NAS as text", async () => {
    const progress = createBootProgress();
    progress.dispatch({ type: "begin", from: "load" });
    showScreen(progress);
    progress.dispatch({ type: "heard", step: "session" });
    progress.dispatch({ type: "named", name: "nas.localdomain" });
    progress.dispatch({ type: "heard", step: "system" });
    await waitFor(() => expect(stepState("Reading the system")).toBe("done"));
    expect(stepState("Checking your session")).toBe("done");
    expect(stepState("Opening the dashboard")).toBe("running");
    expect(screen.getByText("nas.localdomain")).toBeInTheDocument();
    expect(screen.queryByText("Connecting to the NAS")).toBeNull();
    expect(screen.getByRole("status")).toHaveTextContent(
      "Opening the dashboard: Working",
    );
  });

  it("says it opens the page held in memory when that is not the start page", () => {
    const progress = createBootProgress();
    progress.dispatch({ type: "begin", from: "signIn", landing: "page" });
    showScreen(progress);
    expect(stepState("Checking your session")).toBe("done");
    expect(stepState("Opening the page")).toBe("waiting");
  });

  it("is gone once everything is done, and the page under it is usable again", async () => {
    const progress = createBootProgress();
    progress.dispatch({ type: "begin", from: "load" });
    const cover = document.createElement("div");
    document.body.append(cover);
    render(<BootScreen progress={progress} app={null} cover={cover} />);
    expect(cover.inert).toBe(true);
    for (const step of ["session", "system", "page"] as const) {
      progress.dispatch({ type: "heard", step });
    }
    // While it fades, it is already gone for the reader: hidden, and the page under it usable.
    await waitFor(() =>
      expect(
        screen.queryByRole("heading", { name: "Opening the interface" }),
      ).toBeNull(),
    );
    expect(cover.inert).toBe(false);
    await waitFor(() => expect(progress.getState().phase).toBe("done"));
    expect(document.querySelector('[data-slot="boot-screen"]')).toBeNull();
    cover.remove();
  });
});

describe("signing in", () => {
  it("turns the form into the progress card in place, then opens the dashboard", async () => {
    const { app, user } = await renderApp();
    render(<BootScreen progress={bootProgress} app={app} />);
    await user.type(await screen.findByLabelText("User name"), "example-admin");
    await user.type(screen.getByLabelText("Password"), "correct horse");
    await user.click(screen.getByRole("button", { name: "Sign in" }));
    // The session is heard from the login's reply at once.
    expect(
      await screen.findByRole("heading", { name: "Opening the interface" }),
    ).toBeInTheDocument();
    expect(stepState("Checking your session")).toBe("done");
    // Then the shell reads the system, the dashboard opens, and the screen gives way to it.
    await waitFor(() => expect(stepState("Reading the system")).toBe("done"), {
      timeout: 8000,
    });
    await waitFor(() => expect(bootProgress.getState().phase).toBe("done"), {
      timeout: 8000,
    });
    expect(await findDashboard()).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "Opening the interface" }),
    ).toBeNull();
    expect(window.location.pathname).toBe("/ui/");
  });

  it("does not begin a loading screen when none is shown", async () => {
    const { user } = await renderApp();
    await user.type(await screen.findByLabelText("User name"), "example-admin");
    await user.type(screen.getByLabelText("Password"), "correct horse");
    await user.click(screen.getByRole("button", { name: "Sign in" }));
    expect(await findDashboard()).toBeInTheDocument();
    expect(bootProgress.getState().phase).toBe("done");
  });
});
