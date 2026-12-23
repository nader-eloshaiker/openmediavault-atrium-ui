// SPDX-License-Identifier: GPL-3.0-or-later
import * as React from "react";
import { cn } from "../../utils";

/** After these a name may break: a host name's dots, a path's slashes, "nas-01", "pool_a", "a@b". */
const BREAK_AFTER = /(?<=[./_@:-])/u;

/**
 * A name in a picture: a host, a device, a share, a person (owner, 2026-12-23: "nas.localdomain"
 * broke as "nas.locald" over "omain"). It wraps only between words and after a dot, a slash, a
 * hyphen, an underscore, an at sign or a colon, never inside a part. A part too long for its line
 * ends in an ellipsis, and the whole name is the title, so a pointer shows it; the picture's own
 * accessible name says it in full. A name given as text is isolated (`<bdi>`), so a right-to-left name
 * keeps its order.
 */
function PictureName({
  name,
  className,
}: {
  name: string;
  className?: string;
}) {
  // Each part is keyed by where it starts in the name, which never changes for that name.
  let at = 0;
  const out: React.ReactNode[] = [];
  for (const word of name.split(/(\s+)/u)) {
    const start = at;
    at += word.length;
    if (word === "") {
      continue;
    }
    if (/^\s+$/u.test(word)) {
      out.push(<React.Fragment key={start}>{word}</React.Fragment>);
      continue;
    }
    let partAt = start;
    word.split(BREAK_AFTER).forEach((part, i) => {
      const key = partAt;
      partAt += part.length;
      out.push(
        <React.Fragment key={key}>
          {i > 0 ? <wbr /> : null}
          <span
            data-part="name-part"
            className="inline-block max-w-full truncate align-top"
          >
            {part}
          </span>
        </React.Fragment>,
      );
    });
  }
  return (
    <bdi
      dir="auto"
      title={name}
      data-slot="picture-name"
      className={cn("[overflow-wrap:normal]", className)}
    >
      {out}
    </bdi>
  );
}

export { PictureName };
