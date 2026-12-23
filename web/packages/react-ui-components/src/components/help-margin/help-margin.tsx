// SPDX-License-Identifier: GPL-3.0-or-later
import { Field as BaseField } from "@base-ui/react/field";
import { Toggle } from "@base-ui/react/toggle";
import { CircleHelp } from "lucide-react";
import * as React from "react";
import { cn } from "../../utils";
import { buttonClass } from "../button/button-class";
import { useReducedMotion } from "../motion/reduced-motion";
import { useUiWords } from "../ui-provider/ui-words";
import {
  HelpContext,
  HelpGroupContext,
  HelpOwnerContext,
  HelpPreferenceContext,
  type HelpContextValue,
  type HelpHome,
  type HelpPreferenceValue,
} from "./help-context";
import { HelpStore, type HelpNoteEntry, type HelpNoteKind } from "./help-store";
import { useHelpOwner, withOwner } from "./use-help-owner";

/*
 * Help text without the (i): the help margin (style guide 5.3, owner 2026-12-23: "too many (i)").
 *
 * A note (what a setting does, what is specific to openmediavault) has one home. Where the page has
 * room beside its content, every note stands in the help margin, in page order, and the setting the
 * reader is at marks its note. Where it has no room (a phone, a narrow window, 200% zoom, a dialog, a
 * create form), each note stands under its owner, shown when the reader presses "Show help". A rule
 * (what a control accepts), a warning and an error are not notes: they are always in view.
 *
 * The note's own element stays in its owner's place in both homes, `hidden` while it is not shown
 * there, so its id never changes and `aria-describedby` reads it in either home (accname reads hidden
 * content that is referenced directly). The margin draws the same words again for the eye, with no
 * ids of their own. Hover only marks a note; it never shows or hides words.
 */

// ---------------------------------------------------------------------------------------------------
// The app-wide choice

interface HelpPreferenceProviderProps {
  /** "Show help" is pressed. From the app's preference store (UI-13); the library stores nothing. */
  shown: boolean;
  onShownChange: (shown: boolean) => void;
  children: React.ReactNode;
}

/**
 * The reader's "Show help" choice, once at the app's root: every page reads it, so a choice holds
 * across pages and tabs. It also learns whether the page in view offers the button, for the command
 * palette.
 */
function HelpPreferenceProvider({
  shown,
  onShownChange,
  children,
}: HelpPreferenceProviderProps) {
  const [owners, setOwners] = React.useState<ReadonlySet<string>>(
    () => new Set(),
  );
  const setAvailable = React.useCallback(
    (owner: string, available: boolean) => {
      setOwners((current) => {
        if (current.has(owner) === available) {
          return current;
        }
        const next = new Set(current);
        if (available) {
          next.add(owner);
        } else {
          next.delete(owner);
        }
        return next;
      });
    },
    [],
  );
  const value = React.useMemo<HelpPreferenceValue>(
    () => ({
      shown,
      setShown: onShownChange,
      available: owners.size > 0,
      setAvailable,
    }),
    [shown, onShownChange, owners, setAvailable],
  );
  return (
    <HelpPreferenceContext value={value}>{children}</HelpPreferenceContext>
  );
}

// ---------------------------------------------------------------------------------------------------
// One page's notes

interface HelpProviderProps {
  /** Where the notes stand. `Page` measures its region and passes "margin" from 900px. */
  home: HelpHome;
  /** The margin's name for assistive technology: "Help for Date and time". */
  label: string;
  /**
   * "Show help" starts pressed, whatever the stored choice: a create form or a dialog that adds
   * something, whose questions the reader answers only once. The choice made there is not stored.
   */
  startShown?: boolean;
  children: React.ReactNode;
}

/** The notes of one page, a dialog or a create form. `Page help` mounts one by itself. */
function HelpProvider({
  home,
  label,
  startShown,
  children,
}: HelpProviderProps) {
  const [store] = React.useState(() => new HelpStore());
  const preference = React.use(HelpPreferenceContext);
  const [ownShown, setOwnShown] = React.useState(startShown ?? false);
  const own = startShown !== undefined || preference === null;
  const shown = own ? ownShown : preference.shown;
  const setShown = own ? setOwnShown : preference.setShown;
  const hasNotes =
    React.useSyncExternalStore(store.subscribe, store.count, store.count) > 0;
  const ownerId = React.useId();
  const setAvailable = preference?.setAvailable;
  const offers = !own && home === "inline" && hasNotes;
  React.useEffect(() => {
    if (!setAvailable) {
      return;
    }
    setAvailable(ownerId, offers);
    return () => {
      setAvailable(ownerId, false);
    };
  }, [setAvailable, ownerId, offers]);
  const value = React.useMemo<HelpContextValue>(
    () => ({ store, home, shown, setShown, hasNotes, label }),
    [store, home, shown, setShown, hasNotes, label],
  );
  return <HelpContext value={value}>{children}</HelpContext>;
}

/** The section the notes inside belong to: the margin names it once, above them. */
function HelpGroup({
  name,
  children,
}: {
  /** The section's heading. */
  name: React.ReactNode;
  children: React.ReactNode;
}) {
  const id = React.useId();
  const value = React.useMemo(() => ({ id, name }), [id, name]);
  return <HelpGroupContext value={value}>{children}</HelpGroupContext>;
}

// ---------------------------------------------------------------------------------------------------
// Marking

/** A plain `div` that owns a note: a section's heading, a row that is not a `Field`. */
function HelpOwner({
  onFocus,
  onPointerEnter,
  onPointerLeave,
  children,
  ...props
}: React.ComponentProps<"div">) {
  const owner = useHelpOwner();
  return (
    <div
      data-slot="help-owner"
      onFocus={withOwner(owner.handlers.onFocus, onFocus)}
      onPointerEnter={withOwner(owner.handlers.onPointerEnter, onPointerEnter)}
      onPointerLeave={withOwner(owner.handlers.onPointerLeave, onPointerLeave)}
      {...props}
    >
      <HelpOwnerContext value={owner.context}>{children}</HelpOwnerContext>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------
// A note

const noteText =
  "text-sm text-muted-foreground whitespace-pre-line [overflow-wrap:anywhere]";

interface HelpNoteProps extends React.ComponentProps<
  typeof BaseField.Description
> {
  /** Whose note it is: the page's, a section's or a field's. A field's by default. */
  kind?: HelpNoteKind;
  /** The words above it in the margin: the setting's label, the section's name. None for the page. */
  heading?: React.ReactNode;
  /** One or two plain sentences, no links: a link the reader needs is a link on the page. */
  children: React.ReactNode;
}

/**
 * One note: what a setting does, why the reader would change it. Inside a `Field` (or a row built on
 * one) it describes the control through `aria-describedby` in both homes. In the margin home it is
 * drawn in the margin; inline, under its owner while "Show help" is pressed. Outside a page that uses
 * notes it is simply in view.
 */
function HelpNote({
  kind = "field",
  heading,
  id: idProp,
  className,
  children,
  ...props
}: HelpNoteProps) {
  const help = React.use(HelpContext);
  const group = React.use(HelpGroupContext);
  const owner = React.use(HelpOwnerContext);
  const ref = React.useRef<HTMLParagraphElement>(null);
  const reactId = React.useId();
  const id = idProp ?? `help-note-${reactId.replace(/[^\w-]/g, "")}`;
  const store = help?.store;
  React.useLayoutEffect(() => {
    if (!store || !ref.current) {
      return;
    }
    const entry: HelpNoteEntry = {
      id,
      kind,
      heading,
      content: children,
      group: kind === "page" ? null : group,
      element: ref.current,
    };
    store.set(entry);
  });
  React.useLayoutEffect(() => {
    if (!store) {
      return;
    }
    return () => {
      store.remove(id);
    };
  }, [store, id]);
  const setNoteId = owner?.setNoteId;
  React.useLayoutEffect(() => {
    if (!setNoteId) {
      return;
    }
    setNoteId(id);
    return () => {
      setNoteId(null);
    };
  }, [setNoteId, id]);
  const inView = help === null || (help.home === "inline" && help.shown);
  const shared = {
    ref,
    id,
    "data-slot": "help-note",
    "data-kind": kind,
    hidden: !inView,
    className: cn(noteText, className),
  };
  // In a field, Base UI's description, so the field's control is described by it; elsewhere (the
  // page, a section) a plain paragraph.
  if (owner?.field) {
    return (
      <BaseField.Description {...shared} {...props}>
        {children}
      </BaseField.Description>
    );
  }
  const { render: _render, ...rest } = props;
  return (
    <p {...shared} {...(rest as React.ComponentProps<"p">)}>
      {children}
    </p>
  );
}

// ---------------------------------------------------------------------------------------------------
// The margin

const marginClass = cn(
  "flex min-w-0 flex-col gap-pair",
  // Beside the content, under the top bar and the pending band, as the form pattern's rail; on a
  // short screen it scrolls inside itself.
  "sticky top-19 max-h-[calc(100dvh-5.75rem)] overflow-y-auto overscroll-contain compact:top-17 compact:max-h-[calc(100dvh-5.25rem)]",
);

/**
 * The help margin: an `aside` at the inline end of the page, on the page ground, with every note in
 * page order under the heading "Help". The note of the setting the reader is at wears the neutral
 * `muted` ground and the full ink. It holds no links or controls; only when it scrolls inside itself
 * is it one stop in the tab order, so the keyboard can scroll it. `Page help` draws it.
 */
function HelpMargin({ className, ...props }: React.ComponentProps<"aside">) {
  const help = React.use(HelpContext);
  const words = useUiWords();
  const reduced = useReducedMotion();
  const store = help?.store ?? null;
  const subscribe = React.useCallback(
    (onChange: () => void) => store?.subscribe(onChange) ?? (() => undefined),
    [store],
  );
  const read = React.useCallback(() => store?.getSnapshot() ?? null, [store]);
  const snapshot = React.useSyncExternalStore(subscribe, read, read);
  const ref = React.useRef<HTMLElement>(null);
  const [scrolls, setScrolls] = React.useState(false);
  const shown = help !== null && help.home === "margin" && snapshot !== null;
  const count = snapshot?.notes.length ?? 0;

  React.useLayoutEffect(() => {
    const node = ref.current;
    if (!node || typeof ResizeObserver === "undefined") {
      return;
    }
    const check = () => {
      setScrolls(node.scrollHeight > node.clientHeight + 1);
    };
    const observer = new ResizeObserver(check);
    observer.observe(node);
    if (node.firstElementChild) {
      observer.observe(node.firstElementChild);
    }
    check();
    return () => {
      observer.disconnect();
    };
  }, [shown, count]);

  // The marked note comes into view inside the margin, scrolled just enough. The page never moves.
  const marked = snapshot?.marked ?? null;
  React.useLayoutEffect(() => {
    const node = ref.current;
    if (!node || marked === null) {
      return;
    }
    const note = node.querySelector<HTMLElement>(
      `[data-note="${CSS.escape(marked)}"]`,
    );
    if (!note) {
      return;
    }
    const box = node.getBoundingClientRect();
    const at = note.getBoundingClientRect();
    let top: number | null = null;
    if (at.top < box.top) {
      top = node.scrollTop - (box.top - at.top);
    } else if (at.bottom > box.bottom) {
      top = node.scrollTop + (at.bottom - box.bottom);
    }
    if (top !== null && typeof node.scrollTo === "function") {
      node.scrollTo({ top, behavior: reduced ? "auto" : "smooth" });
    }
  }, [marked, reduced]);

  if (!shown || help === null || snapshot === null || count === 0) {
    return null;
  }
  const blocks: React.ReactNode[] = [];
  let group: string | null = null;
  for (const note of snapshot.notes) {
    const noteGroup = note.group;
    if (
      note.kind === "field" &&
      noteGroup !== null &&
      noteGroup.id !== group &&
      noteGroup.name !== null &&
      noteGroup.name !== undefined &&
      noteGroup.name !== ""
    ) {
      blocks.push(
        <h3
          key={`group-${noteGroup.id}`}
          data-slot="help-margin-group"
          className="mt-group px-3 text-sm font-semibold text-foreground first:mt-0 [overflow-wrap:anywhere]"
        >
          {noteGroup.name}
        </h3>,
      );
    }
    group = note.kind === "page" ? null : (noteGroup?.id ?? null);
    const isMarked = note.id === snapshot.marked;
    blocks.push(
      <div
        key={note.id}
        data-slot="help-margin-note"
        data-note={note.id}
        data-kind={note.kind}
        data-marked={isMarked || undefined}
        className={cn(
          "group/note flex flex-col gap-0.5 rounded-control px-3 py-2",
          "transition-colors duration-fast ease-standard data-marked:bg-muted-strong",
          note.kind === "section" && "mt-group first:mt-0",
        )}
      >
        {note.heading === undefined || note.heading === null ? null : (
          <p
            className={cn(
              "text-sm text-foreground [overflow-wrap:anywhere]",
              note.kind === "section" ? "font-semibold" : "font-medium",
            )}
          >
            {note.heading}
          </p>
        )}
        <p
          className={cn(
            noteText,
            "transition-colors duration-fast ease-standard group-data-marked/note:text-foreground",
          )}
        >
          {note.content}
        </p>
      </div>,
    );
  }
  return (
    <aside
      ref={ref}
      data-slot="help-margin"
      aria-label={help.label}
      tabIndex={scrolls ? 0 : undefined}
      className={cn(marginClass, className)}
      {...props}
    >
      <div className="flex min-w-0 flex-col gap-1">
        <h2 className="px-3 pb-1 text-body font-semibold text-foreground">
          {words.helpHeading}
        </h2>
        {blocks}
      </div>
    </aside>
  );
}

// ---------------------------------------------------------------------------------------------------
// Show help

/**
 * "Show help": a toggle button with its icon and words, at the end of the page's title line. Shown
 * only while the notes stand inline and the page has one. Pressed, it wears the `selected` fill and
 * every note shows under its owner. Its words never change; `aria-pressed` says its state.
 */
function ShowHelpButton({
  className,
  ...props
}: Omit<
  React.ComponentProps<typeof Toggle>,
  "pressed" | "defaultPressed" | "onPressedChange" | "children"
>) {
  const help = React.use(HelpContext);
  const words = useUiWords();
  if (help === null || help.home !== "inline" || !help.hasNotes) {
    return null;
  }
  return (
    <Toggle
      data-slot="show-help"
      pressed={help.shown}
      onPressedChange={(pressed) => {
        help.setShown(pressed);
      }}
      className={cn(
        buttonClass({ variant: "neutral", size: "sm" }),
        "pointer-coarse:min-h-11 pointer-coarse:px-3.5",
        "data-pressed:border-selected-mark data-pressed:bg-selected data-pressed:text-selected-label data-pressed:hover:bg-selected",
        className,
      )}
      {...props}
    >
      <CircleHelp aria-hidden="true" />
      {words.helpShow}
    </Toggle>
  );
}

export {
  HelpGroup,
  HelpMargin,
  HelpNote,
  HelpOwner,
  HelpPreferenceProvider,
  HelpProvider,
  ShowHelpButton,
};
export type { HelpNoteProps, HelpPreferenceProviderProps, HelpProviderProps };
