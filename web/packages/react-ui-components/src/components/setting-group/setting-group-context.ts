// SPDX-License-Identifier: GPL-3.0-or-later
import * as React from "react";

interface SettingDependentsValue {
  /** The parent is off: every row inside is disabled. */
  disabled: boolean;
}

export const SettingDependentsContext =
  React.createContext<SettingDependentsValue | null>(null);

/**
 * Inside `SettingDependents`: whether the row is a dependent and whether its parent is off. A control
 * a row holds (a switch, a number field) takes `disabled` from it.
 */
export function useSettingDependents(): {
  dependent: boolean;
  disabled: boolean;
} {
  const value = React.use(SettingDependentsContext);
  return { dependent: value !== null, disabled: value?.disabled ?? false };
}
