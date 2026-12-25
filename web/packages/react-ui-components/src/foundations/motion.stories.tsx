// SPDX-License-Identifier: GPL-3.0-or-later
// Every motion token: the durations and their utilities, the curves and the shared animations, each
// with a button that plays it once, and the motion distances. Under reduced motion the tokens are
// 0ms and the base rule lands every keyframe at once, so a press shows the end state, as the
// interface does.
import type { Meta, StoryObj } from "@storybook/react-vite";
import * as React from "react";
import { useSystemReducedMotion } from "../components/motion/reduced-motion";
import { cn } from "../utils";
import {
  Entry,
  EntryList,
  FoundationPage,
  FoundationSection,
  PlayButton,
  Prose,
  ReadingsProvider,
} from "./foundations-kit";
import {
  groupsOn,
  manifest,
  tokensOf,
  VARIABLE_HOMES,
  type Token,
} from "./foundations-map";
import {
  declaredOf,
  msValue,
  readingFacts,
  usePlay,
  useReading,
  variableProbe,
  type Probe,
} from "./foundations-values";

const MOTION = manifest.tokens.filter(
  (t) =>
    ["duration", "transition-duration", "ease", "animate"].includes(
      t.namespace,
    ) || t.namespace.startsWith("default-transition"),
);
const HOMES = VARIABLE_HOMES.filter((h) => h.page === "motion");
const VARIABLES = manifest.variables.filter((v) =>
  HOMES.some((h) => h.match.test(v.name)),
);

const PROBES: readonly Probe[] = [
  ...MOTION.map((t): Probe => {
    if (t.namespace === "duration") {
      const probe = variableProbe(t.name);
      return { ...probe, read: (s) => msValue(probe.read(s)) };
    }
    if (t.namespace === "ease") {
      return {
        id: t.name,
        className: t.classes[0] ?? "",
        read: (s) => s.transitionTimingFunction,
      };
    }
    if (t.namespace === "animate") {
      return {
        id: t.name,
        className: t.classes[0] ?? "",
        read: (s) =>
          `${s.animationName}, ${msValue(s.animationDuration)}${s.animationDelay !== "0s" ? `, delay ${msValue(s.animationDelay)}` : ""}, ${s.animationIterationCount === "infinite" ? "repeats" : `${s.animationIterationCount} time`}`,
      };
    }
    return {
      id: t.name,
      className: t.classes[0] ?? "",
      read: (s) =>
        t.namespace === "default-transition-timing-function"
          ? s.transitionTimingFunction
          : msValue(s.transitionDuration),
    };
  }),
  ...VARIABLES.map((v) => variableProbe(v.name)),
];

/** A bar that fills along its length when played: the transition under test. */
function Fill({
  name,
  cls,
  style,
}: {
  name: string;
  cls: string;
  style?: React.CSSProperties;
}) {
  const { run, started, play } = usePlay();
  return (
    <div className="flex items-center gap-3">
      <PlayButton name={name} onPress={play} />
      <div className="h-2 min-w-0 flex-1 rounded-full bg-muted-strong">
        <div
          key={run}
          aria-hidden="true"
          // A duration that has no utility of its own is shown through the CSSOM, as the
          // components that read it do.
          style={style}
          className={cn(
            "h-2 origin-left rounded-full bg-selected-mark transition-[scale]",
            cls,
            started ? "scale-x-100" : "scale-x-0",
          )}
        />
      </div>
    </div>
  );
}

const SAMPLE_KIND: Readonly<
  Record<
    string,
    "block" | "leave" | "draw" | "ring" | "grow-x" | "grow-y" | "spin"
  >
> = {
  draw: "draw",
  "ring-in": "ring",
  "grow-x": "grow-x",
  "grow-y": "grow-y",
  spin: "spin",
  leave: "leave",
};

function Animated({ token }: { token: Token }) {
  const { run, play } = usePlay();
  const [spinning, setSpinning] = React.useState(false);
  React.useEffect(() => {
    if (!spinning) {
      return;
    }
    const timer = window.setTimeout(() => {
      setSpinning(false);
    }, 2000);
    return () => {
      window.clearTimeout(timer);
    };
  }, [spinning]);
  const kind = SAMPLE_KIND[token.key] ?? "block";
  const cls = token.classes[0] ?? "";
  // Before the first press the sample stands at its end state: nothing moves on arrival.
  const on = kind === "spin" ? spinning : run > 0;
  const animation = on ? cls : "";
  let sample: React.ReactNode;
  switch (kind) {
    case "draw":
      sample = (
        <svg viewBox="0 0 160 16" className="h-4 w-40" aria-hidden="true">
          <path
            d="M2 8h156"
            pathLength={1}
            className={cn(
              "fill-none stroke-selected-mark [stroke-dasharray:1] [stroke-width:3]",
              animation,
            )}
          />
        </svg>
      );
      break;
    case "ring":
      sample = (
        <svg
          viewBox="0 0 32 32"
          className="size-10 -rotate-90"
          aria-hidden="true"
        >
          <circle
            cx="16"
            cy="16"
            r="12"
            className="fill-none stroke-usage-track [stroke-width:4]"
          />
          <circle
            cx="16"
            cy="16"
            r="12"
            pathLength={100}
            strokeDashoffset={30}
            className={cn(
              "fill-none stroke-usage [stroke-dasharray:100] [stroke-width:4]",
              animation,
            )}
          />
        </svg>
      );
      break;
    case "grow-x":
      sample = (
        <div className="h-2 w-40 rounded-full bg-usage-empty">
          <div
            className={cn(
              "h-2 w-28 origin-left rounded-full bg-usage",
              animation,
            )}
          />
        </div>
      );
      break;
    case "grow-y":
      sample = (
        <div className="flex h-12 items-end gap-1">
          {(["h-6", "h-10", "h-8", "h-12"] as const).map((h) => (
            <div
              key={h}
              className={cn(
                "w-3 origin-bottom rounded-sm bg-series-1",
                h,
                animation,
              )}
            />
          ))}
        </div>
      );
      break;
    case "spin":
      sample = (
        <svg
          viewBox="0 0 24 24"
          className={cn("size-6", animation)}
          aria-hidden="true"
        >
          <circle
            cx="12"
            cy="12"
            r="9"
            className="fill-none stroke-muted-strong [stroke-width:3]"
          />
          <path
            d="M12 3a9 9 0 0 1 9 9"
            className="fill-none stroke-selected-mark [stroke-width:3]"
          />
        </svg>
      );
      break;
    case "leave":
      sample = (
        <div className={cn("grid grid-rows-[1fr]", animation)}>
          <div className="min-h-0 overflow-hidden">
            <p className="w-fit rounded-control bg-muted-strong px-3 py-2 text-sm">
              The NAS needs a restart
            </p>
          </div>
        </div>
      );
      break;
    default:
      sample = (
        <p
          className={cn(
            "w-fit rounded-control bg-muted-strong px-3 py-2 text-sm",
            animation,
          )}
        >
          Disk sdb added
        </p>
      );
  }
  return (
    <div className="flex flex-wrap items-center gap-4">
      <PlayButton
        name={cls}
        onPress={() => {
          if (kind === "spin") {
            setSpinning(true);
          } else {
            play();
          }
        }}
      />
      <div key={run} className="min-w-0">
        {sample}
      </div>
    </div>
  );
}

function MotionEntry({ token }: { token: Token }) {
  const reading = useReading(token.name);
  const declared = declaredOf(token);
  const cls = token.classes[0] ?? "";
  const sample =
    token.namespace === "animate" ? (
      <Animated token={token} />
    ) : token.namespace === "duration" ? (
      <Fill
        name={token.name}
        cls="ease-standard"
        style={{ transitionDuration: `var(${token.name})` }}
      />
    ) : token.namespace === "ease" ? (
      <Fill name={cls} cls={cn("duration-glide", cls)} />
    ) : (
      <Fill name={cls} cls={cls} />
    );
  const readers = manifest.tokens
    .filter((t) => t.reads.includes(token.name))
    .map((t) => t.classes[0] ?? t.name);
  return (
    <Entry
      name={cls || token.name}
      sample={sample}
      facts={[
        { label: "Variable", value: declared.chain.join(" → ") },
        { label: "Declared", value: declared.light },
        ...(token.namespace === "duration"
          ? [
              {
                label: "Class",
                value: readers.length > 0 ? readers.join(", ") : "none",
              },
            ]
          : []),
        ...readingFacts(reading),
      ]}
    />
  );
}

function VariableEntry({ name }: { name: string }) {
  const reading = useReading(name);
  const variable = manifest.variables.find((v) => v.name === name);
  return (
    <Entry
      name={name}
      facts={[
        { label: "Declared", value: variable?.declared[0]?.value ?? "" },
        { label: "Read by", value: variable?.readBy.join(", ") ?? "" },
        ...readingFacts(reading),
      ]}
    />
  );
}

function MotionPage() {
  const reduced = useSystemReducedMotion();
  return (
    <ReadingsProvider probes={PROBES}>
      <FoundationPage
        title="Motion"
        intro={
          <>
            <p>
              Motion answers an action or a change of state. A state loops for
              as long as it holds; an event plays once and rests. Every
              duration, curve and animation the stylesheet configures,{" "}
              {MOTION.length} tokens; press Play to run one.
            </p>
            {reduced ? (
              <p className="text-foreground">
                This computer asks for reduced motion, so every duration is 0ms
                and each motion lands at its end at once, as it does in the
                interface.
              </p>
            ) : null}
          </>
        }
      >
        {groupsOn("motion").map((group) => (
          <FoundationSection
            key={group.id}
            heading={group.name}
            lead={
              <p className="text-muted-foreground">
                <Prose text={group.about} />
              </p>
            }
          >
            <EntryList label={group.name}>
              {tokensOf(group.id).map((t) => (
                <MotionEntry key={t.name} token={t} />
              ))}
            </EntryList>
          </FoundationSection>
        ))}
        {HOMES.map((home) => (
          <FoundationSection
            key={home.name}
            heading={home.name}
            lead={
              <p className="text-muted-foreground">
                <Prose text={home.about} />
              </p>
            }
          >
            <EntryList label={home.name}>
              {VARIABLES.filter((v) => home.match.test(v.name)).map((v) => (
                <VariableEntry key={v.name} name={v.name} />
              ))}
            </EntryList>
          </FoundationSection>
        ))}
      </FoundationPage>
    </ReadingsProvider>
  );
}

const meta = {
  title: "Foundations/Motion",
  parameters: { layout: "fullscreen" },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

/** Every duration, curve and animation, each played once on a press. */
export const EveryMotion: Story = {
  render: () => <MotionPage />,
};
