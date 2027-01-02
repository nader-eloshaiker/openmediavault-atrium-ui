// SPDX-License-Identifier: GPL-3.0-or-later
// The entry module. In order: the stylesheet, the stored theme and density on <html> before anything
// renders, the catalogue, then (dev:mock only) the mock, then the session, then the app. The loading
// screen (slice 16) has a root of its own, #boot, over the app's: index.html draws its first frame
// with no script, the screen takes it over at once and stays the same element until the page the
// interface opens on is on screen.
import { UiProvider } from "@atrium-ui/react-ui-components";
import { lazy, StrictMode, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { AppRoot } from "./AppRoot.tsx";
import { bootApp, type App } from "./app.ts";
import { bootProgress } from "./boot/bootProgress.ts";
import { landingOfPath } from "./boot/bootSteps.ts";
import { BootScreen } from "./components/organisms/BootScreen.tsx";
import "./index.css";
import { installDensity } from "./services/density/index.ts";
import "./services/i18n/index.ts";
import { installTheme } from "./services/theme/index.ts";
import { quietSkippedTransitions } from "./shell/viewTransitions.ts";

installTheme();
installDensity();

// `import.meta.env.DEV` or the demo build first: a production build replaces DEV with false and
// MODE with "production", so the comparison is false at compile time and every branch below that
// loads mock code is dropped: no mock module is emitted at all (UI-11). The demo (`pnpm build:demo`,
// output dist-demo/) is a separate build for the project site, never packaged (src/demo.ts).
const MOCK =
  (import.meta.env.DEV || import.meta.env.MODE === "demo") &&
  import.meta.env.VITE_MOCK_API === "true";

// The design lab at /ui/lab (src/lab): development only, behind the same compile-time switch, so a
// production build emits none of it (UI-11). It does not boot the app or the mock. The one other
// way in is `pnpm build:lab` (mode "lab", output dist-lab/), a test-only build that proves the lab
// under the snippet's real headers (pnpm test:browser:lab); a production build replaces MODE with
// "production", so the comparison is false at compile time and the branch is dropped.
const LAB =
  (import.meta.env.DEV || import.meta.env.MODE === "lab") &&
  window.location.pathname.startsWith(`${import.meta.env.BASE_URL}lab`);

const ScenarioPicker = MOCK
  ? lazy(() => import("./mocks/ScenarioPicker.tsx"))
  : null;

async function start() {
  const container = document.getElementById("root");
  if (!container) {
    throw new Error("index.html has no #root.");
  }
  // No page change runs in a view transition while the loading screen is up or fading: its pictures
  // would paint above the screen.
  quietSkippedTransitions(
    document,
    () => bootProgress.getState().phase !== "done",
  );
  const root = createRoot(container);
  const bootContainer = document.getElementById("boot");
  if (LAB) {
    bootContainer?.replaceChildren();
    const { default: LabRoot } = await import("./lab/LabRoot.tsx");
    root.render(
      <StrictMode>
        <LabRoot />
      </StrictMode>,
    );
    return;
  }
  bootProgress.dispatch({
    type: "begin",
    from: "load",
    landing: landingOfPath(window.location.pathname, import.meta.env.BASE_URL),
  });
  const bootRoot = bootContainer === null ? null : createRoot(bootContainer);
  const renderBoot = (app: App | null) =>
    bootRoot?.render(
      <StrictMode>
        <UiProvider>
          <BootScreen progress={bootProgress} app={app} cover={container} />
        </UiProvider>
      </StrictMode>,
    );
  renderBoot(null);
  if (MOCK) {
    const { startMockWorker } = await import("./mocks/browser.ts");
    await startMockWorker();
  }
  const app = await bootApp();
  // The screen hears the router and the reads from here on, before the app draws its first page.
  renderBoot(app);
  root.render(
    <StrictMode>
      <AppRoot app={app}>
        {ScenarioPicker ? (
          <Suspense fallback={null}>
            <ScenarioPicker />
          </Suspense>
        ) : null}
      </AppRoot>
    </StrictMode>,
  );
}

void start();
