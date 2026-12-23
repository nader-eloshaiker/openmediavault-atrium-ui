// SPDX-License-Identifier: GPL-3.0-or-later
// The notes of one page (help margin pilot, proposal 4.3): each note tells the store its words and
// where it stands, and the margin reads them back in page order with the one that is marked. An
// external store, so a note that changes re-draws the margin and nothing else.
import type * as React from "react";

/** Who a note belongs to: the page, a section, or one field or setting. */
export type HelpNoteKind = "page" | "section" | "field";

/** A section the notes inside it belong to: the margin names it once, above them. */
export interface HelpGroupValue {
  id: string;
  name: React.ReactNode;
}

export interface HelpNoteEntry {
  /** The note's id: the element in its owner's place has it, and `aria-describedby` points at it. */
  id: string;
  kind: HelpNoteKind;
  /** The words above the note in the margin: the setting's label, the section's name. */
  heading?: React.ReactNode;
  content: React.ReactNode;
  group: HelpGroupValue | null;
  /** The note in its owner's place: its position orders the margin. */
  element: HTMLElement;
}

export interface HelpSnapshot {
  /** In page order. */
  notes: readonly HelpNoteEntry[];
  marked: string | null;
}

const EMPTY: HelpSnapshot = { notes: [], marked: null };

function inPageOrder(a: HelpNoteEntry, b: HelpNoteEntry): number {
  if (a.element === b.element) {
    return 0;
  }
  const position = a.element.compareDocumentPosition(b.element);
  return (position & Node.DOCUMENT_POSITION_FOLLOWING) !== 0 ? -1 : 1;
}

export class HelpStore {
  private notes = new Map<string, HelpNoteEntry>();
  private marked: string | null = null;
  private snapshot: HelpSnapshot = EMPTY;
  private listeners = new Set<() => void>();

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getSnapshot = (): HelpSnapshot => this.snapshot;

  count = (): number => this.snapshot.notes.length;

  /** Adds a note, or changes one. Nothing is redrawn when nothing changed. */
  set(entry: HelpNoteEntry): void {
    const old = this.notes.get(entry.id);
    if (
      old &&
      old.kind === entry.kind &&
      old.heading === entry.heading &&
      old.content === entry.content &&
      old.group?.id === entry.group?.id &&
      old.group?.name === entry.group?.name &&
      old.element === entry.element
    ) {
      return;
    }
    this.notes.set(entry.id, entry);
    this.emit();
  }

  remove(id: string): void {
    if (!this.notes.delete(id)) {
      return;
    }
    if (this.marked === id) {
      this.marked = null;
    }
    this.emit();
  }

  /** Marks the note of the setting the reader is at. Leaving every row keeps the last mark. */
  mark(id: string): void {
    if (this.marked === id || !this.notes.has(id)) {
      return;
    }
    this.marked = id;
    this.emit();
  }

  private emit(): void {
    this.snapshot = {
      notes: [...this.notes.values()].sort(inPageOrder),
      marked: this.marked,
    };
    for (const listener of this.listeners) {
      listener();
    }
  }
}
