// SPDX-License-Identifier: GPL-3.0-or-later
// The demo on the project site (`pnpm build:demo`, output dist-demo/): the interface on the mock, in
// the visitor's browser, with example data. A separate build, never packaged: a production build
// replaces MODE with "production", so DEMO is false at compile time and every branch behind it is
// dropped (UI-11). The mock signs in with any user name and password, so the sign-in card says so.
export const DEMO = import.meta.env.MODE === "demo";
