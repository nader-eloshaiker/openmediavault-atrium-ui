// SPDX-License-Identifier: GPL-3.0-or-later
// "Show as text" beside a command's report (slices 16 and 17): a toggle button, pressed while the
// text is shown as it came. The pressed state is the selected fill with its mark, so it is never
// colour alone: the button also says it is pressed to assistive technology.
import { buttonClass } from "@atrium-ui/react-ui-components";
import { FileText } from "lucide-react";

export function ShowTextToggle({
  pressed,
  onPressedChange,
  label,
}: {
  pressed: boolean;
  onPressedChange: (pressed: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={() => {
        onPressedChange(!pressed);
      }}
      className={`${buttonClass({ variant: "neutral" })} aria-pressed:border-selected-mark aria-pressed:bg-selected aria-pressed:text-selected-label aria-pressed:hover:bg-selected`}
    >
      <FileText aria-hidden="true" className="size-4" />
      {label}
    </button>
  );
}
