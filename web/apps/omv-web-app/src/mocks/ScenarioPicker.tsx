// SPDX-License-Identifier: GPL-3.0-or-later
// `pnpm dev:mock` only: a small pill that opens the mock scenarios as a grouped menu. From 1024px it
// sits in the empty middle of the top bar, in line with the page, so it never covers the side
// navigation; below that the navigation is a drawer and the pill takes the bottom corner. Choosing reloads the page so the app
// boots against it. Development words, not the interface's: this never ships.
import {
  Menu,
  MenuContent,
  MenuGroup,
  MenuGroupLabel,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuTrigger,
} from "@atrium-ui/react-ui-components";
import { ChevronsUpDown, FlaskConical } from "lucide-react";
import { Fragment } from "react";
import { useMockScenarioStore } from "../stores/useMockScenarioStore.ts";
import {
  isScenarioName,
  SCENARIO_GROUPS,
  SCENARIO_LABELS,
} from "./scenarios.ts";

export default function ScenarioPicker() {
  const scenario = useMockScenarioStore((s) => s.scenario);
  const setScenario = useMockScenarioStore((s) => s.setScenario);
  const current = SCENARIO_LABELS[scenario];
  return (
    <Menu>
      <MenuTrigger
        aria-label={`Mock scenario: ${current}`}
        title={current}
        className={
          "fixed start-3 bottom-3 z-50 inline-flex h-8 max-w-[13.5rem] items-center gap-1.5 " +
          // From 1024px it sits in the top bar's free space, when the page has a top bar (sign-in has none).
          "[html:has([data-slot=top-bar])_&]:lg:top-3.5 [html:has([data-slot=top-bar])_&]:lg:bottom-auto " +
          "[html:has([data-slot=top-bar])_&]:lg:start-[19rem] [html:has([data-slot=top-bar])_&]:lg:compact:top-2.5 " +
          "[html:has([data-slot=top-bar])_&]:lg:compact:start-[17rem] " +
          "rounded-full surface-popover px-2.5 text-sm text-foreground shadow-floating " +
          "outline-hidden transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:outline-focus-ring " +
          "data-popup-open:bg-accent"
        }
      >
        <FlaskConical
          aria-hidden="true"
          className="size-4 shrink-0 text-selected-label"
        />
        <span className="shrink-0 font-semibold">Mock</span>
        <span className="hidden min-w-0 truncate text-muted-foreground sm:inline lg:hidden xl:inline">
          {current}
        </span>
        <ChevronsUpDown
          aria-hidden="true"
          className="size-3.5 shrink-0 text-muted-foreground"
        />
      </MenuTrigger>
      <MenuContent className="max-h-[min(36rem,calc(100dvh-5rem))] w-[min(24rem,calc(100vw-1.5rem))] overflow-y-auto overscroll-contain">
        <MenuRadioGroup
          value={scenario}
          onValueChange={(value: unknown) => {
            if (
              typeof value === "string" &&
              isScenarioName(value) &&
              value !== scenario
            ) {
              setScenario(value);
              window.location.reload();
            }
          }}
        >
          {SCENARIO_GROUPS.map((group, index) => (
            <Fragment key={group.label}>
              {index > 0 ? <MenuSeparator /> : null}
              <MenuGroup>
                <MenuGroupLabel className="sticky -top-1.5 z-10 -mx-1.5 bg-popover px-4 font-semibold text-foreground">
                  {group.label}
                </MenuGroupLabel>
                {group.names.map((name) => (
                  <MenuRadioItem key={name} value={name} className="text-sm">
                    {SCENARIO_LABELS[name]}
                  </MenuRadioItem>
                ))}
              </MenuGroup>
            </Fragment>
          ))}
        </MenuRadioGroup>
      </MenuContent>
    </Menu>
  );
}
