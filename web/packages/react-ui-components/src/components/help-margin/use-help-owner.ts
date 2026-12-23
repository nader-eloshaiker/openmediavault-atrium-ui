// SPDX-License-Identifier: GPL-3.0-or-later
// Marking a note (help margin pilot, proposal 4.3): the thing a note belongs to marks it when focus is
// inside it, or when the pointer rests on it, unless the reader is typing in a control.
import * as React from "react";
import { HelpContext, type HelpOwnerValue } from "./help-context";

/** Events a nearer owner already used, so the row around a field does not take its mark back. */
const claimed = new WeakSet<Event>();

const EDITING =
  "input:not([type=checkbox],[type=radio],[type=button],[type=submit],[type=reset]),textarea,select," +
  "[contenteditable=''],[contenteditable=true],[role=combobox],[role=textbox],[role=spinbutton],[role=slider]";

/** A control the reader types or chooses in has focus: hover leaves the mark alone. */
function editingNow(): boolean {
  const active = document.activeElement;
  return active instanceof HTMLElement && active.matches(EDITING);
}

/** How long the pointer rests on a row before its note is marked (NN/g hover intent). */
const REST_MS = 300;

interface HelpOwnerHandlers {
  onFocus?: React.FocusEventHandler<HTMLElement>;
  onPointerEnter?: React.PointerEventHandler<HTMLElement>;
  onPointerLeave?: React.PointerEventHandler<HTMLElement>;
}

/**
 * The thing a note belongs to: its `context` goes round its note (`HelpOwnerContext`), its `handlers`
 * on its own element. Focus anywhere inside marks the note at once; the pointer resting on it for
 * 300ms marks it too, unless a control the reader types in has focus. A touch marks through focus.
 */
function useHelpOwner(field = false): {
  context: HelpOwnerValue;
  handlers: HelpOwnerHandlers;
} {
  const help = React.use(HelpContext);
  const [noteId, setNoteId] = React.useState<string | null>(null);
  const timerRef = React.useRef<number | undefined>(undefined);
  const context = React.useMemo(() => ({ setNoteId, field }), [field]);
  const clear = () => {
    window.clearTimeout(timerRef.current);
    timerRef.current = undefined;
  };
  React.useEffect(() => clear, []);
  if (help?.home !== "margin" || noteId === null) {
    return { context, handlers: {} };
  }
  const store = help.store;
  return {
    context,
    handlers: {
      onFocus: (event) => {
        if (claimed.has(event.nativeEvent)) {
          return;
        }
        claimed.add(event.nativeEvent);
        store.mark(noteId);
      },
      onPointerEnter: (event) => {
        if (event.pointerType === "touch") {
          return;
        }
        clear();
        timerRef.current = window.setTimeout(() => {
          timerRef.current = undefined;
          if (!editingNow()) {
            store.mark(noteId);
          }
        }, REST_MS);
      },
      onPointerLeave: clear,
    },
  };
}

/** Calls the caller's handler, then the owner's. */
function withOwner<E extends React.SyntheticEvent>(
  own: ((event: E) => void) | undefined,
  theirs: ((event: E) => void) | undefined,
): ((event: E) => void) | undefined {
  if (!own) {
    return theirs;
  }
  return (event: E) => {
    theirs?.(event);
    own(event);
  };
}

export { useHelpOwner, withOwner };
export type { HelpOwnerHandlers };
