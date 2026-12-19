// SPDX-License-Identifier: GPL-3.0-or-later
import * as React from "react";
import { cn } from "../../utils";

// After these a long identifier may break: the parts of an address ("fe80::200:5eff"), a path
// ("/srv/dev-disk-by-uuid-…") or a name ("pool_backup"). A hyphen is a break point of its own. A
// short one ("/dev/sdb", "192.0.2.10") gets none, so a table never narrows its column by breaking it.
const SEPARATORS = /([:/_])/u;
const LONG = 20;

/**
 * The identifier's text with a break point (`<wbr>`, which copies as nothing) after each separator,
 * so a value too long for its line breaks between its parts, not in the middle of one.
 */
function withBreaks(text: string): React.ReactNode {
  const parts = text.length > LONG ? text.split(SEPARATORS) : [text];
  if (parts.length === 1) {
    return text;
  }
  // Each part keyed by where it starts in the value: the value is split once and never reordered.
  let at = 0;
  const out: React.ReactNode[] = [];
  for (const part of parts) {
    out.push(
      SEPARATORS.test(part) ? (
        <React.Fragment key={at}>
          {part}
          <wbr />
        </React.Fragment>
      ) : (
        part
      ),
    );
    at += part.length;
  }
  return out;
}

/**
 * An identifier inside running text: a device path, a share name, a serial number, an address
 * (style guide 4.1). Set in the mono face so it reads as something to copy or compare. It keeps
 * together: where it fits on a line it moves to the next line whole instead of breaking at a hyphen
 * ("EXAMPLE-SERIAL-" over "0003"). Too long for any line (an IPv6 address at 390px), a long one breaks
 * between its parts (after a colon, a slash, an underscore or a hyphen), and only where a part is
 * still too long, inside it, so it never pushes the layout sideways (`overflow-wrap: anywhere`, so
 * a table's column may still narrow to a phone's width). Place it in a translated
 * sentence with the app's `<Trans>` component, so the language keeps its own word order.
 */
function Identifier({
  className,
  children,
  ...props
}: React.ComponentProps<"code">) {
  return (
    <code
      data-slot="identifier"
      className={cn(
        "inline-block max-w-full font-mono text-[0.92em] [overflow-wrap:anywhere]",
        className,
      )}
      {...props}
    >
      {typeof children === "string" ? withBreaks(children) : children}
    </code>
  );
}

export { Identifier };
