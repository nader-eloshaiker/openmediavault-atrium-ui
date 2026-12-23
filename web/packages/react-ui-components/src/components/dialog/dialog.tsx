// SPDX-License-Identifier: GPL-3.0-or-later
import { Dialog as BaseDialog } from "@base-ui/react/dialog";
import * as React from "react";
import { cn } from "../../utils";
import { buttonRowClass } from "../button/button-class";
import { FitHeight } from "../fit-height/fit-height";
import { HelpContext } from "../help-margin/help-context";
import { HelpProvider, ShowHelpButton } from "../help-margin/help-margin";
import {
  backdropClass,
  dialogFooterClass,
  dialogHeaderClass,
  popupClass,
} from "./dialog-classes";
import { keepTabInside } from "./keep-tab-inside";
import { useScrollEdges } from "./scroll-edges";

/**
 * A modal dialog on Base UI's Dialog: focus moves in on open and back to the opener on close, Tab
 * and Shift+Tab cycle inside it (`keepTabInside`), the page behind is hidden from assistive technology
 * and does not scroll. For a confirmation use `ConfirmDialog` or
 * `TypeToConfirmDialog`.
 *
 * A dialog holds its own notes (style guide 5.3): under their owners while "Show help" is pressed,
 * the button at the end of the header's title line while the dialog has a note. A dialog that adds
 * something starts with it pressed (`helpStartShown`); another follows the reader's stored choice.
 */
const Dialog = BaseDialog.Root;
const DialogTrigger = BaseDialog.Trigger;
const DialogClose = BaseDialog.Close;

function DialogContent({
  className,
  children,
  onKeyDown,
  helpStartShown,
  ref,
  ...props
}: React.ComponentProps<typeof BaseDialog.Popup> & {
  /**
   * "Show help" starts pressed, whatever the reader's stored choice: a dialog that adds something,
   * whose questions the reader answers only once. The choice made there is not stored.
   */
  helpStartShown?: boolean;
}) {
  const edgesRef = useScrollEdges(ref);
  return (
    <BaseDialog.Portal>
      <BaseDialog.Backdrop className={backdropClass} />
      <BaseDialog.Popup
        ref={edgesRef}
        data-slot="dialog-content"
        className={cn(popupClass, className)}
        {...props}
        onKeyDown={(event) => {
          onKeyDown?.(event);
          keepTabInside(event);
        }}
      >
        {/* When a choice in the body shows, hides or swaps a part, the dialog's height glides and
            the part fades in. The surface's gap (its own or the caller's) passes through. The title
            and the buttons still stick: their scroller is the surface. */}
        <HelpProvider home="inline" label="" startShown={helpStartShown}>
          <FitHeight
            className="[gap:inherit]"
            contentClassName="flex flex-col [gap:inherit]"
          >
            {children}
          </FitHeight>
        </HelpProvider>
      </BaseDialog.Popup>
    </BaseDialog.Portal>
  );
}

/**
 * The title and its line, kept at the top while the body scrolls. While the dialog has a note,
 * "Show help" stands at the end of the title's line.
 */
function DialogHeader({
  className,
  children,
  ...props
}: React.ComponentProps<"div">) {
  const help = React.use(HelpContext);
  const helped = help !== null && help.hasNotes;
  return (
    <div
      className={cn(
        dialogHeaderClass,
        helped &&
          "grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 *:col-start-1",
        className,
      )}
      {...props}
    >
      {children}
      {helped ? (
        <ShowHelpButton className="col-start-2! row-start-1 -my-1" />
      ) : null}
    </div>
  );
}

function DialogTitle({
  className,
  ...props
}: React.ComponentProps<typeof BaseDialog.Title>) {
  return (
    <BaseDialog.Title
      className={cn("text-section text-foreground", className)}
      {...props}
    />
  );
}

function DialogDescription({
  className,
  ...props
}: React.ComponentProps<typeof BaseDialog.Description>) {
  return (
    <BaseDialog.Description
      className={cn("text-base text-muted-foreground", className)}
      {...props}
    />
  );
}

/**
 * The buttons: Cancel first, the act last; stacked full width under 640px. Kept at the bottom while
 * the body scrolls, so the act is always in reach.
 */
function DialogFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      className={cn(
        dialogFooterClass,
        "sm:justify-end",
        buttonRowClass,
        className,
      )}
      {...props}
    />
  );
}

export {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
};
