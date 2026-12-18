// SPDX-License-Identifier: GPL-3.0-or-later
// Diagnostics > Report in `pnpm dev:mock`: System.getDiagnosticReport runs omv-sysinfo before it
// answers, which takes seconds on a real NAS, so the mock waits too and the page's busy state shows.
// In every scenario; the answer itself comes from scenarios.ts. A pass-through handler: it waits and
// then hands the call on.
import { delay, http } from "msw";

/** How long the mock takes to make the report. */
export const REPORT_DELAY_MS = 2500;

export function reportDelayHandlers() {
  return [
    http.post("*/rpc.php", async ({ request }) => {
      let body: { service?: unknown; method?: unknown };
      try {
        body = (await request.clone().json()) as typeof body;
      } catch {
        return undefined;
      }
      if (body.service === "System" && body.method === "getDiagnosticReport") {
        await delay(REPORT_DELAY_MS);
      }
      return undefined;
    }),
  ];
}
