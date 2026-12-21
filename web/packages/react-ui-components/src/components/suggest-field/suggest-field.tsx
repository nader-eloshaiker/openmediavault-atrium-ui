// SPDX-License-Identifier: GPL-3.0-or-later
import { Autocomplete } from "@base-ui/react/autocomplete";
import { ChevronsUpDown } from "lucide-react";
import * as React from "react";
import { cn } from "../../utils";
import {
  controlClass,
  type FieldWidth,
  fieldWidthClass,
} from "../field/control-class";
import {
  floatingListClass,
  itemHighlightClass,
  listItemClass,
} from "../menu/item-class";

interface SuggestFieldProps {
  /** The input's id: a Field's label names it, an error summary's link moves here. */
  id?: string;
  name?: string;
  /** What is typed, held by the caller. Any text may be typed; the suggestions only help. */
  value: string;
  onValueChange: (value: string) => void;
  /** The values offered as the reader types, in the order shown. Rendered as text. */
  suggestions: readonly string[];
  /** The step of the field width scale, as a text field's (a name's width when not given). */
  width?: FieldWidth;
  /** An example, never the label (5.3). */
  placeholder?: string;
  disabled?: boolean;
  readOnly?: boolean;
  /**
   * The name of the mark that opens the whole list, used outside a `Field`; inside one, the
   * field's label names it, as Base UI does.
   */
  openLabel: string;
  className?: string;
}

/**
 * A text field with suggestions, on Base UI's Autocomplete: it looks like a select (the same edge,
 * the up-down mark, the same floating list) but takes any text. Typing narrows the list; the arrow
 * keys and Enter take a suggestion, and the mark opens the whole list. Inside a `Field`, the field's
 * label names it. Use a `Select` when only the listed values are allowed.
 */
function SuggestField({
  id,
  name,
  value,
  onValueChange,
  suggestions,
  width,
  placeholder,
  disabled,
  readOnly,
  openLabel,
  className,
}: SuggestFieldProps) {
  const offered = suggestions.length > 0 && readOnly !== true;
  const [open, setOpen] = React.useState(false);
  // Open only while something matches what is typed: an empty list is no help, and while open the
  // list takes the rest of the page out of the accessibility tree.
  const typed = value.trim().toLowerCase();
  const matches = suggestions.some((s) => s.toLowerCase().includes(typed));
  return (
    <Autocomplete.Root
      items={suggestions}
      value={value}
      onValueChange={(next) => onValueChange(next)}
      open={offered && open && matches}
      onOpenChange={setOpen}
      openOnInputClick={offered}
      disabled={disabled}
      readOnly={readOnly}
    >
      <div
        data-slot="suggest-field"
        data-width={width ?? "name"}
        className={cn(
          "relative flex items-center",
          fieldWidthClass({ width }),
          className,
        )}
      >
        <Autocomplete.Input
          id={id}
          name={name}
          placeholder={placeholder}
          autoComplete="off"
          spellCheck={false}
          className={cn(controlClass, offered && "pe-8")}
        />
        {offered ? (
          <Autocomplete.Trigger
            aria-label={openLabel}
            className="absolute inset-y-0 end-0 flex w-8 items-center justify-center rounded-e-control text-muted-foreground hover:text-foreground"
          >
            <ChevronsUpDown aria-hidden="true" className="size-4" />
          </Autocomplete.Trigger>
        ) : null}
      </div>
      <Autocomplete.Portal>
        <Autocomplete.Positioner
          sideOffset={4}
          align="start"
          className="z-50 outline-hidden"
        >
          <Autocomplete.Popup
            data-slot="suggest-field-list"
            className={cn(floatingListClass, "min-w-(--anchor-width)")}
          >
            <Autocomplete.List className="max-h-[min(var(--available-height),18rem)] overflow-y-auto">
              {(item: string) => (
                <Autocomplete.Item
                  key={item}
                  value={item}
                  className={cn(listItemClass, itemHighlightClass)}
                >
                  {item}
                </Autocomplete.Item>
              )}
            </Autocomplete.List>
          </Autocomplete.Popup>
        </Autocomplete.Positioner>
      </Autocomplete.Portal>
    </Autocomplete.Root>
  );
}

export { SuggestField };
export type { SuggestFieldProps };
