// SPDX-License-Identifier: GPL-3.0-or-later
// The snapshot line on its muted plate (redesign-zfs 5.2, 10). The line is drawn in the room the page
// has, down to its least width, so a narrow screen shows every drawn point with Now and the newest
// (a phone showed only the right end of the full-width line, and two snapshots read as one). Below
// the least width the strip scrolls sideways and opens at its right end, where Now and the newest
// point are: it runs right to left only so it opens there; the line inside runs left to right.
import { useLayoutEffect, useRef, useState, type ComponentProps } from "react";
import { SNAPSHOT_LINE_WIDTH, SnapshotLine } from "./SnapshotLine.tsx";

export function SnapshotStrip(props: ComponentProps<typeof SnapshotLine>) {
  const roomRef = useRef<HTMLDivElement>(null);
  const plateRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState<number | undefined>(undefined);
  useLayoutEffect(() => {
    const room = roomRef.current;
    const plate = plateRef.current;
    if (
      room === null ||
      plate === null ||
      typeof ResizeObserver === "undefined"
    ) {
      return;
    }
    const measure = () => {
      const style = getComputedStyle(plate);
      const padding =
        Number.parseFloat(style.paddingLeft) +
        Number.parseFloat(style.paddingRight);
      const inner = Math.floor(room.clientWidth - padding);
      setWidth(inner > 0 ? Math.min(SNAPSHOT_LINE_WIDTH, inner) : undefined);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(room);
    return () => observer.disconnect();
  }, []);
  return (
    <div ref={roomRef} className="w-full min-w-0">
      <div
        ref={plateRef}
        className="w-fit max-w-full rounded-lg bg-muted px-6 pt-5 pb-4 max-sm:px-3 max-sm:pt-4 max-sm:pb-3.5"
      >
        <div
          dir="rtl"
          className="max-w-full overflow-x-auto [scrollbar-width:thin]"
        >
          <div
            dir="ltr"
            className="w-max [&_[data-slot=snapshot-line]]:max-w-none"
          >
            <SnapshotLine {...props} width={props.width ?? width} />
          </div>
        </div>
      </div>
    </div>
  );
}
