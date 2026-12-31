// SPDX-License-Identifier: GPL-3.0-or-later
// The address of a plugin service's own web page (UI-3, owner 2026-12-31): File Browser, OwnTone,
// PhotoPrism and WeTTY run their own web server on this NAS, and their settings page has a button
// to it. The classic page builds that address from a template; here it is built in code from three
// things only: the host name of this page, the scheme (`https`, or `http`, as the index says or as
// a stored field holds a value), and a port number 1 to 65535 read from the form's stored values.
// No address, host or path comes from the plugin index or the backend. Pure.
import type { PluginIndexServicePage } from "@atrium-ui/react-api-omv/generated";

/** A port as a form stores it: a whole number from 1 to 65535, or its digits as text. */
function portOf(value: unknown): number | null {
  const port =
    typeof value === "number"
      ? value
      : typeof value === "string" && /^[0-9]{1,5}$/.test(value)
        ? Number(value)
        : Number.NaN;
  return Number.isInteger(port) && port >= 1 && port <= 65535 ? port : null;
}

/**
 * The service's web page, `<scheme>://<host>:<port>/`, from the stored values of the form; null
 * when the stored port is not a port or the host is not a plain host name. `host` is this page's own
 * host name (`window.location.hostname`).
 */
export function servicePageAddress(
  run: PluginIndexServicePage,
  stored: Readonly<Record<string, unknown>>,
  host: string,
): string | null {
  const port = portOf(stored[run.port]);
  if (port === null || host === "" || /[/?#@\\\s]/.test(host)) {
    return null;
  }
  const https =
    run.httpsWhen === undefined
      ? run.https === true
      : Boolean(stored[run.httpsWhen]);
  let url: URL;
  try {
    url = new URL(`${https ? "https" : "http"}://${host}/`);
  } catch {
    return null;
  }
  if (url.pathname !== "/" || url.username !== "" || url.password !== "") {
    return null;
  }
  url.port = String(port);
  return url.href;
}
