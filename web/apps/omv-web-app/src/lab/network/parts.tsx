// SPDX-License-Identifier: GPL-3.0-or-later
// Parts the network prototypes share (docs/design/redesign-network.md 2): the save bar that says what
// a change does to this page (2.4), its "Review the change…" panel that holds the change flow (network
// 1.4 to 1.6, unchanged in its steps), the line of values in use with their copy buttons, and the row
// form for an action at the end of a page. Development only (UI-11): nothing is read or written (UI-4).
import {
  AreaTile,
  Button,
  CopyButton,
  Dialog,
  DialogContent,
  DialogTitle,
  Disclosure,
  DisclosurePanel,
  DisclosureTrigger,
  ExternalLink,
  PageHeader,
  type Status as StatusKind,
  StatusLabel,
  TypeToConfirmField,
} from "@atrium-ui/react-ui-components";
import {
  Check,
  CircleAlert,
  CircleSlash,
  LoaderCircle,
  Monitor,
  TriangleAlert,
} from "lucide-react";
import { type ReactElement, type ReactNode, useEffect, useState } from "react";
import type { Note } from "../users/groupParts.tsx";
import type { RecoveryStep } from "./recovery.ts";

export type { Note };

// ---- What a change does to this page (network 0.5) -------------------------------------------------

export type Impact =
  | { class: "none" }
  | { class: "brief" }
  | { class: "moves"; text: string }
  | { class: "mayCut"; text?: string }
  | { class: "refused"; text: string; fix?: ReactNode };

export function ImpactLine({ impact }: { impact: Impact }) {
  switch (impact.class) {
    case "none":
      return null;
    case "brief":
      return (
        <p className="nl-class" data-tone="neutral">
          <Monitor aria-hidden="true" />
          This page may stop for a few seconds when the network restarts.
        </p>
      );
    case "moves":
      return (
        <p className="nl-class" data-tone="warning">
          <TriangleAlert aria-hidden="true" />
          {impact.text}
        </p>
      );
    case "mayCut":
      return (
        <p className="nl-class" data-tone="warning">
          <TriangleAlert aria-hidden="true" />
          {impact.text ??
            "If this setting is wrong, this page loses the NAS. You then need another way in to correct it."}
        </p>
      );
    case "refused":
      return (
        <p className="nl-class" data-tone="critical">
          <CircleSlash aria-hidden="true" />
          <span>
            {impact.text} {impact.fix}
          </span>
        </p>
      );
  }
}

// ---- The review panel: the change flow over the bar (2.4; network 1.4 to 1.6) ---------------------

export interface Review {
  /** "Review the change to enp2s0" */
  title: string;
  picture: ReactNode;
  rows: readonly { label: string; now: string; after: string }[];
  /** The typed confirmation (network 1.4, 6). */
  confirmText: string;
  confirmPrompt: string;
  /** The plain-text note "Copy the current settings" copies; never a password. */
  current: string;
  /** The recovery steps, read before anything happens (network 1.6). */
  recovery: readonly RecoveryStep[];
  /** The moved card's address, or null when the page should come back at the same address. */
  movedTo: string | null;
}

type Run = "review" | "saving" | "applying" | "waiting" | "done";

function ReviewPanel({
  review,
  impact,
  others,
  onBack,
  onDone,
}: {
  review: Review;
  impact: Impact;
  others: readonly string[];
  onBack: () => void;
  onDone: () => void;
}) {
  const [typed, setTyped] = useState("");
  const [run, setRun] = useState<Run>("review");
  const [waited, setWaited] = useState(0);
  const matches = typed.trim() === review.confirmText;

  useEffect(() => {
    if (run === "review" || run === "done") {
      return;
    }
    const next: Record<"saving" | "applying" | "waiting", Run> = {
      saving: "applying",
      applying: "waiting",
      waiting: "done",
    };
    if (run === "waiting") {
      const tick = window.setInterval(() => {
        setWaited((w) => w + 1);
      }, 1000);
      const end = window.setTimeout(() => {
        setRun("done");
      }, 4200);
      return () => {
        window.clearInterval(tick);
        window.clearTimeout(end);
      };
    }
    const timer = window.setTimeout(() => {
      setRun(next[run]);
    }, 1100);
    return () => {
      window.clearTimeout(timer);
    };
  }, [run]);

  if (run !== "review") {
    const steps: readonly [Run, string, string][] = [
      ["saving", "Saving…", "Saved the settings"],
      ["applying", "Applying… The network restarts now.", "Applied the change"],
      [
        "waiting",
        `Waiting for the NAS to answer… ${String(waited)} seconds`,
        "The NAS answers",
      ],
    ];
    const order: readonly Run[] = ["saving", "applying", "waiting", "done"];
    const at = order.indexOf(run);
    return (
      <div className="nl-review" aria-live="polite">
        <DialogTitle>{review.title}</DialogTitle>
        <ul className="ls-writes" aria-label="Applying">
          {steps.map(([id, running, done], n) => (
            <li
              key={id}
              data-state={n < at ? "done" : n === at ? "running" : "waiting"}
            >
              {n < at ? (
                <Check aria-hidden="true" className="size-4" />
              ) : n === at ? (
                <LoaderCircle aria-hidden="true" className="size-4 ls-spin" />
              ) : (
                <span className="ls-write-wait" aria-hidden="true" />
              )}
              {n < at ? done : running}
            </li>
          ))}
        </ul>
        {run === "done" ? (
          <div className="nl-before" role="status">
            {review.movedTo ? (
              <>
                <p className="nl-before-title">
                  The NAS is now at <code>{review.movedTo}</code>.
                </p>
                <p>
                  <ExternalLink
                    href={review.movedTo}
                    newTabLabel="(opens in a new tab)"
                  >
                    Open the NAS at its new address
                  </ExternalLink>
                </p>
                <p>
                  Sign in again there. If it does not open within two minutes,
                  follow the recovery steps.
                </p>
              </>
            ) : (
              <>
                <p className="nl-before-title">
                  Connected again. This page reaches the NAS at 192.0.2.10
                  through enp2s0.
                </p>
                <p>
                  Check that other computers still reach the NAS. Nothing puts
                  the old settings back by itself.
                </p>
              </>
            )}
            <div className="nl-review-buttons">
              {review.movedTo ? null : (
                <Button variant="neutral" onClick={onBack}>
                  Put back how it was…
                </Button>
              )}
              <Button variant="primary" onClick={onDone}>
                {review.movedTo ? "Close" : "Keep the new settings"}
              </Button>
            </div>
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div className="nl-review">
      <div className="nl-review-head">
        <DialogTitle>{review.title}</DialogTitle>
        <ImpactLine impact={impact} />
        {others.length > 0 ? (
          <ul className="nl-others">
            {others.map((o) => (
              <li key={o}>{o}</li>
            ))}
          </ul>
        ) : null}
      </div>
      {review.picture}
      <table className="nl-diff">
        <thead>
          <tr>
            <th scope="col">
              <span className="sr-only">Setting</span>
            </th>
            <th scope="col">Now</th>
            <th scope="col">After</th>
          </tr>
        </thead>
        <tbody>
          {review.rows.map((r) => (
            <tr key={r.label}>
              <td>{r.label}</td>
              <td>{r.now}</td>
              <td data-after={r.now !== r.after || undefined}>{r.after}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="nl-before">
        <p className="nl-before-title">Before you apply</p>
        <p>
          Keep a note of the current settings, in case you must set them again
          by hand.
        </p>
        <div>
          <CopyButton
            text={review.current}
            label="Copy the current settings"
            copiedLabel="Copied"
            selectedLabel="Selected. Press Ctrl+C to copy."
            size="sm"
          >
            Copy the current settings
          </CopyButton>
        </div>
        <Disclosure>
          <DisclosureTrigger variant="inline">
            If this page cannot reach the NAS afterwards
          </DisclosureTrigger>
          <DisclosurePanel>
            <ol className="nl-steps">
              {review.recovery.map((step) => (
                <li key={step.text}>
                  {step.text}
                  {step.code ? (
                    <>
                      {" "}
                      <code>{step.code}</code>
                    </>
                  ) : null}
                  {step.after ? ` ${step.after}` : null}
                </li>
              ))}
            </ol>
          </DisclosurePanel>
        </Disclosure>
        <p>Nothing puts the old settings back by itself.</p>
      </div>
      <div className="nl-confirm">
        <TypeToConfirmField
          confirmText={review.confirmText}
          prompt={review.confirmPrompt}
          value={typed}
          onValueChange={setTyped}
        />
      </div>
      <div className="nl-review-buttons">
        <Button variant="neutral" onClick={onBack}>
          Back
        </Button>
        <Button
          variant="destructive"
          disabled={!matches}
          focusableWhenDisabled
          onClick={() => {
            if (matches) {
              setRun("saving");
            }
          }}
        >
          Save and apply
        </Button>
      </div>
    </div>
  );
}

// ---- The save bar (2.4) ---------------------------------------------------------------------------

export function NetSaveBar({
  count: n,
  words,
  impact,
  others = [],
  review,
  reviewOpen = false,
  secrets,
  saveBlocked,
  onDiscard,
  onSaved,
}: {
  count: number;
  words: string;
  impact: Impact;
  /** What the change does to other computers: at most three in view. */
  others?: readonly string[];
  /** Moves or May cut: the button opens the change flow over the bar. */
  review?: Review;
  reviewOpen?: boolean;
  /** Password fields a save needs again (network 0.6), before the button. */
  secrets?: ReactNode;
  /** Why Save is unavailable, besides a refusal. */
  saveBlocked?: boolean;
  onDiscard: () => void;
  onSaved: () => void;
}) {
  const [open, setOpen] = useState(reviewOpen);
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    if (!saving) {
      return;
    }
    const timer = window.setTimeout(() => {
      setSaving(false);
      onSaved();
    }, 900);
    return () => {
      window.clearTimeout(timer);
    };
  }, [saving, onSaved]);
  if (n === 0) {
    return null;
  }
  const refused = impact.class === "refused";
  const needsReview =
    review !== undefined &&
    (impact.class === "moves" || impact.class === "mayCut");
  const shown = others.slice(0, 3);
  const more = others.length - shown.length;
  return (
    <div
      className="lzs-savebar ls-savebar"
      role="region"
      aria-label="Changes not saved"
      data-refused={refused || undefined}
    >
      {review ? (
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent className="nl-review-dialog" data-area="network">
            <ReviewPanel
              review={review}
              impact={impact}
              others={others}
              onBack={() => {
                setOpen(false);
              }}
              onDone={() => {
                setOpen(false);
                onSaved();
              }}
            />
          </DialogContent>
        </Dialog>
      ) : null}
      {
        <>
          <div
            className="lzs-savebar-words ls-savebar-words"
            aria-live="polite"
          >
            <span className="lzs-savebar-count">
              {n} {n === 1 ? "change" : "changes"} not saved
            </span>
            <span className="lzs-savebar-what">{words}.</span>
            <ImpactLine impact={impact} />
            {shown.length > 0 ? (
              <ul className="nl-others">
                {shown.map((o) => (
                  <li key={o}>{o}</li>
                ))}
                {more > 0 ? <li>and {more} more</li> : null}
              </ul>
            ) : null}
          </div>
          {secrets}
          <div className="lzs-savebar-buttons">
            <Button variant="neutral" disabled={saving} onClick={onDiscard}>
              Discard
            </Button>
            <Button
              variant={needsReview ? "destructive" : "primary"}
              disabled={refused || saving || saveBlocked}
              focusableWhenDisabled
              onClick={() => {
                if (refused || saveBlocked) {
                  return;
                }
                if (needsReview) {
                  setOpen(true);
                } else {
                  setSaving(true);
                }
              }}
            >
              {saving
                ? "Saving…"
                : needsReview
                  ? "Review the change…"
                  : n === 1
                    ? "Save the change"
                    : `Save ${String(n)} changes`}
            </Button>
          </div>
        </>
      }
    </div>
  );
}

// ---- Values in use (4: Now) -------------------------------------------------------------------------

export function NowLine({
  values,
}: {
  values: readonly { label: string; value: string; copy?: boolean }[];
}) {
  return (
    <dl className="nl-now">
      {values.map((v) => (
        <div key={v.label}>
          <dt>{v.label}</dt>
          <dd>
            {v.value}
            {v.copy === false ? null : (
              <CopyButton
                text={v.value}
                label={`Copy ${v.label}`}
                copiedLabel="Copied"
                selectedLabel="Selected. Press Ctrl+C to copy."
                size="icon-sm"
              />
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** An action at the end of a page as a row (services 8.7): its icon, a title, a line, its button. */
export function RowForm({
  icon,
  title,
  line,
  action,
  refused = false,
}: {
  icon: ReactNode;
  title: string;
  line: ReactNode;
  action?: ReactNode;
  refused?: boolean;
}) {
  return (
    <div className="nl-row-form">
      <span className="nl-row-form-icon" aria-hidden="true">
        {icon}
      </span>
      <div className="nl-row-form-words">
        <span className="nl-row-form-title">{title}</span>
        <span className="nl-row-form-line">
          {refused ? (
            <span className="nl-refused">
              <CircleAlert aria-hidden="true" />
              <span>{line}</span>
            </span>
          ) : (
            line
          )}
        </span>
      </div>
      {action}
    </div>
  );
}

// ---- The header (2.1) ---------------------------------------------------------------------------------

export function NetHeader({
  icon,
  title,
  mono = false,
  term,
  about,
  before,
  picture,
  children,
}: {
  icon: ReactElement;
  title: string;
  /** An interface's name: in mono. */
  mono?: boolean;
  /** Its kind after the name: "Ethernet". */
  term?: string;
  about?: ReactNode;
  before?: ReactNode;
  picture?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <PageHeader
      before={before}
      title={
        <div className="flex min-w-0 items-center gap-3.5">
          <AreaTile area="network">{icon}</AreaTile>
          <h1 className="text-title text-foreground">
            {mono ? <code className="font-mono">{title}</code> : title}
            {term ? <span className="nl-term">{term}</span> : null}
          </h1>
        </div>
      }
      about={about}
      aside={picture}
    >
      {children}
    </PageHeader>
  );
}

/** The status in a word or two, then the count, then lines that must not be missed. */
export function Status({
  status,
  word,
  children,
  after,
}: {
  status: StatusKind;
  word: string;
  children?: ReactNode;
  after?: ReactNode;
}) {
  return (
    <div role="status" className="ls-status-block">
      <p className="ls-status">
        <StatusLabel status={status}>{word}</StatusLabel>
        {children ? <span className="ls-status-words">{children}</span> : null}
      </p>
      {after}
    </div>
  );
}

/** "This page uses it": the monitor icon in the area's colour and the words. */
export function ThisPage({
  children = "This page uses it",
}: {
  children?: ReactNode;
}) {
  return (
    <span className="nl-this-page">
      <Monitor aria-hidden="true" />
      {children}
    </span>
  );
}

export function WarnLine({ children }: { children: ReactNode }) {
  return (
    <p className="ls-warn-line">
      <TriangleAlert aria-hidden="true" className="size-4" />
      <span>{children}</span>
    </p>
  );
}
