// SPDX-License-Identifier: GPL-3.0-or-later
import type * as React from "react";
import { cn } from "../../utils";
import {
  Disclosure,
  DisclosurePanel,
  DisclosureTrigger,
} from "../disclosure/disclosure";

// Help when asked (rethink P.3, layer G3, 3.8): an answer the person opens themselves, under the
// question that asks for it. It never opens by itself and never fades. There is no (i) or (?): a
// one-time explanation is a note (style guide 5.3, the help margin).

interface HelpDisclosureProps {
  /** The question, which is the trigger's words: "Which should I choose?". */
  question: string;
  /** The answer. */
  children: React.ReactNode;
  className?: string;
}

/** "Which should I choose?" under a choice: a disclosure that opens its answer in place. */
function HelpDisclosure({
  question,
  children,
  className,
}: HelpDisclosureProps) {
  return (
    <Disclosure className={cn("max-w-prose", className)}>
      <DisclosureTrigger variant="inline">{question}</DisclosureTrigger>
      <DisclosurePanel>
        <div className="flex flex-col gap-2 text-sm text-muted-foreground [&_p]:m-0">
          {children}
        </div>
      </DisclosurePanel>
    </Disclosure>
  );
}

export { HelpDisclosure };
export type { HelpDisclosureProps };
