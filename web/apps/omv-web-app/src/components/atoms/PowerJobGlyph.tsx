// SPDX-License-Identifier: GPL-3.0-or-later
// The glyph of a scheduled power job (docs/design/redesign-system.md 5): a turning arrow for a
// restart, the power symbol for a shut down, a moon for standby. Decorative: the words beside it say
// what the job does.
import { Moon, Power, RotateCcw } from "lucide-react";
import type { PowerJobType } from "../../system/powerModel.ts";

export function PowerJobGlyph({ type }: { type: PowerJobType }) {
  switch (type) {
    case "reboot":
      return <RotateCcw aria-hidden="true" />;
    case "shutdown":
      return <Power aria-hidden="true" />;
    case "standby":
      return <Moon aria-hidden="true" />;
  }
}
