// SPDX-License-Identifier: GPL-3.0-or-later
/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** "true" in `pnpm dev:mock` and the demo build (.env.mock, .env.demo). Read only behind DEV or the demo mode. */
  readonly VITE_MOCK_API?: string;
}

/** The release this build belongs to, from version.txt (vite.config.ts). */
declare const __ATRIUM_VERSION__: string;
