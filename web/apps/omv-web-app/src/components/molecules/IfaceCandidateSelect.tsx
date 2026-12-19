// SPDX-License-Identifier: GPL-3.0-or-later
// A choice of interface for a new one (phase 5 network design 5.2 item 1, 6.1 item 1, 8.1 item 2;
// redesign-network 5): the port to set up, the Wi-Fi hardware, or what a VLAN runs on, as choice rows,
// each with its connection ("Connected at 1 Gbit/s") and its MAC address. Names come from the NAS: text,
// isolated, with any bidirectional control shown (UI-2).
import {
  ChoiceCard,
  ChoiceCards,
  IsolatedIdentifier,
} from "@atrium-ui/react-ui-components";
import { useId, type ReactNode } from "react";
import { Trans, useTranslation } from "react-i18next";
import { inertBidi } from "../../format/isolate.ts";
import { useFormat } from "../../format/useFormat.ts";
import type { Candidate } from "../../network/ifaceForm.ts";
import { NodeSlot } from "../atoms/NodeSlot.tsx";

/** "Connected at 1 Gbit/s", "Connected", "Not connected" (the monitoring domain's words, 0.3). */
function useConnectionWords() {
  const { t } = useTranslation();
  const format = useFormat();
  return (c: Pick<Candidate, "link" | "speed">): string => {
    if (!c.link) {
      return t("dashboard.network.notConnected");
    }
    const speed = format.speed(c.speed);
    return speed === null
      ? t("dashboard.network.connected")
      : t("dashboard.network.connectedAt", { speed });
  };
}

export function CandidateWords({ candidate }: { candidate: Candidate }) {
  const words = useConnectionWords();
  const mac = candidate.ether.trim();
  return (
    <Trans
      i18nKey="ifaceForm.portOption"
      components={{
        name: <IsolatedIdentifier value={inertBidi(candidate.devicename)} />,
        mac: <IsolatedIdentifier value={mac === "" ? "–" : mac} />,
        connection: <NodeSlot value={words(candidate)} />,
      }}
    />
  );
}

/**
 * The candidates as choice rows (redesign-network 5): the name, its link in words, its MAC address.
 * One tab stop; the arrow keys move and choose.
 */
export function IfaceCandidateSelect({
  field,
  label,
  candidates,
  value,
  onChange,
  onBlur,
  error,
  disabled,
  labelHidden = false,
}: {
  /** The form's field, for focus after Save. */
  field: string;
  label: ReactNode;
  /**
   * Name the rows for assistive technology only: the section's heading above already says the same
   * words ("Port" under "Port").
   */
  labelHidden?: boolean;
  /** Kept for the callers; choice rows need no placeholder. */
  placeholder?: string;
  candidates: readonly Candidate[];
  value: string;
  onChange: (devicename: string) => void;
  onBlur?: () => void;
  error?: ReactNode;
  disabled: boolean;
}) {
  const { t } = useTranslation();
  const words = useConnectionWords();
  const labelId = useId();
  const errorId = useId();
  return (
    <div
      data-field={field}
      className="flex flex-col gap-2"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          onBlur?.();
        }
      }}
    >
      <span
        id={labelId}
        className={
          labelHidden ? "sr-only" : "text-sm font-medium text-foreground"
        }
      >
        {label}
      </span>
      <ChoiceCards<string>
        aria-labelledby={labelId}
        aria-describedby={error ? errorId : undefined}
        invalid={error ? true : undefined}
        value={value === "" ? null : value}
        onValueChange={(next) => {
          if (!disabled) {
            onChange(next);
          }
        }}
      >
        {candidates.map((c) => {
          const mac = c.ether.trim();
          return (
            <ChoiceCard
              key={c.devicename}
              value={c.devicename}
              title={
                <span className="font-mono">
                  <IsolatedIdentifier value={inertBidi(c.devicename)} />
                </span>
              }
              line={words(c)}
              fact={
                mac === "" ? undefined : (
                  <span className="font-mono">
                    {t("ifaceForm.macFact", { mac })}
                  </span>
                )
              }
            />
          );
        })}
      </ChoiceCards>
      {error ? (
        <p id={errorId} className="text-sm text-critical-label">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/**
 * A bond's or bridge's members as check rows (redesign-network 5): each with its link and MAC address;
 * this page's own interface listed, unavailable, with the reason (0.8).
 */
export function MemberCards({
  label,
  hint,
  choices,
  value,
  onToggle,
  error,
  disabled,
  thisPageReason,
}: {
  label: ReactNode;
  hint?: ReactNode;
  choices: readonly { candidate: Candidate; thisPage: boolean }[];
  value: readonly string[];
  onToggle: (devicename: string, checked: boolean) => void;
  error?: ReactNode;
  disabled: boolean;
  thisPageReason: (devicename: string) => ReactNode;
}) {
  const { t } = useTranslation();
  const words = useConnectionWords();
  const labelId = useId();
  const hintId = useId();
  const errorId = useId();
  return (
    <div className="flex flex-col gap-2">
      <span id={labelId} className="text-sm font-medium text-foreground">
        {label}
      </span>
      {hint ? (
        <p id={hintId} className="text-sm text-muted-foreground">
          {hint}
        </p>
      ) : null}
      <ChoiceCards<string>
        type="checkbox"
        aria-labelledby={labelId}
        aria-describedby={
          [hint ? hintId : "", error ? errorId : ""].join(" ").trim() ||
          undefined
        }
        invalid={error ? true : undefined}
        value={value}
        onValueChange={(next) => {
          if (disabled) {
            return;
          }
          const added = next.find((n) => !value.includes(n));
          const removed = value.find((v) => !next.includes(v));
          if (added !== undefined) {
            onToggle(added, true);
          } else if (removed !== undefined) {
            onToggle(removed, false);
          }
        }}
      >
        {choices.map(({ candidate: c, thisPage }) => {
          const mac = c.ether.trim();
          return (
            <ChoiceCard
              key={c.devicename}
              value={c.devicename}
              title={
                <span className="font-mono">
                  <IsolatedIdentifier value={inertBidi(c.devicename)} />
                </span>
              }
              line={words(c)}
              fact={
                mac === "" ? undefined : (
                  <span className="font-mono">
                    {t("ifaceForm.macFact", { mac })}
                  </span>
                )
              }
              unavailable={thisPage ? thisPageReason(c.devicename) : undefined}
            />
          );
        })}
      </ChoiceCards>
      {error ? (
        <p id={errorId} className="text-sm text-critical-label">
          {error}
        </p>
      ) : null}
    </div>
  );
}
