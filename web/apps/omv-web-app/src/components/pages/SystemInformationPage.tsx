// SPDX-License-Identifier: GPL-3.0-or-later
// Diagnostics > System information, for administrators: what the NAS is, what it runs and how busy it
// is, in four short lists, and the same facts as plain text to paste into a forum post. Its one read
// is System.getInformation, the shell's own poll (useSystemInformation): the page adds no timer, and
// the live values (time, uptime, load, memory) change when the shell's read does. A value the reply
// leaves out is "Not reported" for that fact only. A normal user who types the address gets the "only
// administrators" page, and nothing is called first (UI-4).
import {
  getSystemGetInformationQueryOptions,
  type SystemInformation,
} from "@atrium-ui/react-api-omv/generated";
import {
  Button,
  CapacityMeter,
  CopyButton,
  FactList,
  FactListItem,
  FactListLabel,
  FactListSkeleton,
  FactListValue,
  Page,
  PageHeader,
  PageSection,
} from "@atrium-ui/react-ui-components";
import { Link } from "@tanstack/react-router";
import { Cpu, Gauge, Package, Server } from "lucide-react";
import type { ReactElement, ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { memoryUsage } from "../../dashboard/dashboard.ts";
import { formatBytes, parseByteCount } from "../../format/format.ts";
import { useFormat } from "../../format/useFormat.ts";
import { useForegroundRead } from "../../hooks/useMonitoringReads.ts";
import { useSystemInformation } from "../../hooks/useSystemInformation.ts";
import { LIVE_PAGE_MS } from "../../live/liveDemand.ts";
import { useLiveInterval } from "../../live/useLive.ts";
import { useSession } from "../../session/sessionContext.ts";
import { routerLinkClass } from "../../shell/linkClass.ts";
import {
  factsAsText,
  loadFigures,
  positiveNumber,
  presentText,
  processorReported,
} from "../../systemInformation/systemFacts.ts";
import { PageTitle } from "../atoms/PageTitle.tsx";
import { ReadFailed } from "../molecules/ReadFailed.tsx";
import { AdminOnlyPage } from "./AdminOnlyPage.tsx";

export function SystemInformationPage() {
  const { t } = useTranslation();
  const session = useSession();
  if (session.status !== "signedIn") {
    return null;
  }
  if (session.role !== "admin") {
    return <AdminOnlyPage title={t("systemInformation.title")} />;
  }
  return <SystemInformationView />;
}

type GroupId = "nas" | "hardware" | "software" | "load";
type FactId =
  | "name"
  | "time"
  | "uptime"
  | "processor"
  | "cores"
  | "speed"
  | "memory"
  | "version"
  | "kernel"
  | "updates"
  | "restart"
  | "changes"
  | "cpu"
  | "load"
  | "memoryUsed"
  | "memoryAvailable";

/** One fact: its words for the page and the copy, and, where words are not enough, what is drawn. */
interface Fact {
  id: FactId;
  label: string;
  /** The value in words, as the copy has it; null when the reply does not give it. */
  value: string | null;
  /** Drawn in place of the words: the memory meter, the link to the updates. */
  shown?: ReactNode;
  /** A name compared character by character (the host name, the kernel release), in the code face. */
  identifier?: boolean;
}

interface Group {
  id: GroupId;
  title: string;
  icon: ReactElement;
  facts: Fact[];
}

const GROUPS: readonly { id: GroupId; icon: ReactElement; rows: number }[] = [
  { id: "nas", icon: <Server />, rows: 3 },
  { id: "hardware", icon: <Cpu />, rows: 4 },
  { id: "software", icon: <Package />, rows: 5 },
  { id: "load", icon: <Gauge />, rows: 4 },
];

/** The reply as four headed lists of facts, in the order the page shows them. */
function useFactGroups(info: SystemInformation): Group[] {
  const { t } = useTranslation();
  const format = useFormat();
  const title = (id: GroupId) => t(`systemInformation.group.${id}`);
  const label = (id: FactId): string => t(`systemInformation.fact.${id}`);

  const cores = positiveNumber(info.cpuCores);
  const mhz = positiveNumber(info.cpuMhz);
  const memTotal = parseByteCount(info.memTotal);
  const memAvailable = parseByteCount(info.memAvailable);
  const memory = memoryUsage(info);
  const memoryText =
    memory === null
      ? null
      : t("processes.memoryValue", {
          used: formatBytes(memory.used),
          total: formatBytes(memory.total),
          percent: format.percent(memory.percent),
        });
  const load = loadFigures(info.loadAverage);
  const updates = info.availablePkgUpdates;
  const updatesText =
    updates === undefined
      ? null
      : updates > 0
        ? t("dashboard.facts.updatesCount", { count: updates })
        : t("dashboard.facts.updatesNone");
  const yesNo = (
    value: boolean | undefined,
    yes: string,
    no: string,
  ): string | null => (value === undefined ? null : value ? yes : no);

  const facts: Record<GroupId, Fact[]> = {
    nas: [
      {
        id: "name",
        label: label("name"),
        value: presentText(info.hostname),
        identifier: true,
      },
      { id: "time", label: label("time"), value: presentText(info.time) },
      {
        id: "uptime",
        label: label("uptime"),
        value:
          typeof info.uptime === "number" ? format.duration(info.uptime) : null,
      },
    ],
    hardware: [
      {
        id: "processor",
        label: label("processor"),
        value: presentText(info.cpuModelName),
      },
      // A board that reports nothing of its processor gets the one "Not reported" row, not three.
      ...(processorReported(info)
        ? [
            {
              id: "cores",
              label: label("cores"),
              value: cores === null ? null : format.count(cores),
            } as const,
            {
              id: "speed",
              label: label("speed"),
              value:
                mhz === null
                  ? null
                  : t("systemInformation.mhz", {
                      value: format.count(Math.round(mhz)),
                    }),
            } as const,
          ]
        : []),
      {
        id: "memory",
        label: label("memory"),
        value: memTotal === null ? null : formatBytes(memTotal),
      },
    ],
    software: [
      {
        id: "version",
        label: label("version"),
        value: presentText(info.version),
      },
      {
        id: "kernel",
        label: label("kernel"),
        value: presentText(info.kernel),
        identifier: true,
      },
      {
        id: "updates",
        label: label("updates"),
        value: updatesText,
        shown:
          updates !== undefined && updates > 0 ? (
            <Link to="/system/updatemgmt" className={routerLinkClass}>
              {updatesText}
            </Link>
          ) : undefined,
      },
      {
        id: "restart",
        label: label("restart"),
        value: yesNo(
          info.rebootRequired,
          t("systemInformation.restartNeeded"),
          t("systemInformation.restartNotNeeded"),
        ),
      },
      {
        id: "changes",
        label: label("changes"),
        value: yesNo(
          info.configDirty,
          t("systemInformation.changesWaiting"),
          t("systemInformation.changesApplied"),
        ),
      },
    ],
    load: [
      {
        id: "cpu",
        label: label("cpu"),
        value:
          typeof info.cpuUtilization === "number"
            ? format.percent(info.cpuUtilization)
            : null,
      },
      {
        id: "load",
        label: label("load"),
        value: load === null ? null : t("dashboard.live.loadValue", load),
      },
      {
        id: "memoryUsed",
        label: label("memoryUsed"),
        value: memoryText,
        shown:
          memory === null ? undefined : (
            <CapacityMeter
              label={<span className="sr-only">{label("memoryUsed")}</span>}
              value={memory.used}
              max={memory.total}
              valueText={memoryText ?? ""}
            />
          ),
      },
      {
        id: "memoryAvailable",
        label: label("memoryAvailable"),
        value: memAvailable === null ? null : formatBytes(memAvailable),
      },
    ],
  };
  return GROUPS.map((g) => ({
    id: g.id,
    title: title(g.id),
    icon: g.icon,
    facts: facts[g.id],
  }));
}

function FactRow({ fact }: { fact: Fact }) {
  const { t } = useTranslation();
  return (
    <FactListItem>
      <FactListLabel>{fact.label}</FactListLabel>
      {fact.value === null ? (
        <FactListValue variant="missing">
          {t("common.notReported")}
        </FactListValue>
      ) : (
        <FactListValue variant={fact.identifier ? "identifier" : "text"}>
          {fact.shown ?? fact.value}
        </FactListValue>
      )}
    </FactListItem>
  );
}

function SystemInformationView() {
  const { t } = useTranslation();
  const read = useForegroundRead();
  const info = useSystemInformation();
  const data = info.data;

  const readNow = () => void read(getSystemGetInformationQueryOptions());

  if (data === undefined && info.isError) {
    return (
      <Frame
        header={
          <ReadFailed
            error={info.error}
            onRetry={readNow}
            retrying={info.isFetching}
          >
            {t("systemInformation.loadFailed")}
          </ReadFailed>
        }
      />
    );
  }

  if (data === undefined) {
    return (
      <Frame
        header={
          <p role="status" className="sr-only">
            {t("systemInformation.loading")}
          </p>
        }
      >
        <Sections>
          {GROUPS.map((g) => (
            <Section
              key={g.id}
              title={t(`systemInformation.group.${g.id}`)}
              icon={g.icon}
            >
              <div aria-busy="true">
                <FactListSkeleton rows={g.rows} className={LABEL_COLUMN} />
              </div>
            </Section>
          ))}
        </Sections>
      </Frame>
    );
  }

  return (
    <Loaded
      reply={data}
      updatedAt={info.dataUpdatedAt}
      stale={info.isRefetchError}
      retrying={info.isFetching}
      onRetry={readNow}
    />
  );
}

function Loaded({
  reply,
  updatedAt,
  stale,
  retrying,
  onRetry,
}: {
  reply: SystemInformation;
  /** When the shown reply arrived, on this computer's clock. */
  updatedAt: number;
  /** The last background read failed: the facts are the ones read before. */
  stale: boolean;
  retrying: boolean;
  onRetry: () => void;
}) {
  const { t } = useTranslation();
  const format = useFormat();
  const interval = useLiveInterval("admin");
  const groups = useFactGroups(reply);
  const time = format.clock(updatedAt);
  const seconds = Math.round(
    (interval === false ? LIVE_PAGE_MS : interval) / 1000,
  );
  const text = factsAsText(
    groups.flatMap((g) => g.facts),
    t("common.notReported"),
  );
  return (
    <Frame
      header={
        // A column, so the field the copy falls back to (no clipboard over plain HTTP) takes the
        // width under the button and the line below stays under it.
        <div className="flex flex-col gap-pair">
          <CopyButton
            size="md"
            text={text}
            label={t("systemInformation.copy")}
            copiedLabel={t("systemInformation.copied")}
            selectedLabel={t("common.copySelected")}
            className="max-w-2xl"
          />
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <p className="text-xs text-muted-foreground tabular-nums">
              {stale
                ? t("systemInformation.stale", { time })
                : t("systemInformation.fresh", { count: seconds, time })}
            </p>
            {stale ? (
              <Button
                variant="neutral"
                size="sm"
                loading={retrying}
                onClick={onRetry}
              >
                {t("common.tryAgain")}
              </Button>
            ) : null}
          </div>
        </div>
      }
    >
      <Sections>
        {groups.map((g) => (
          <Section key={g.id} title={g.title} icon={g.icon}>
            <FactList className={LABEL_COLUMN}>
              {g.facts.map((fact) => (
                <FactRow key={fact.id} fact={fact} />
              ))}
            </FactList>
          </Section>
        ))}
      </Sections>
    </Frame>
  );
}

// One label column for every list, so the values line up from one list to the next.
const LABEL_COLUMN = "sm:grid-cols-[11rem_minmax(0,1fr)]";

/** The four lists: one under the other, and two side by side on a wide page. */
function Sections({ children }: { children: ReactNode }) {
  return (
    <div className="grid grid-cols-1 items-start gap-section @min-[64rem]/page:grid-cols-2 @min-[64rem]/page:gap-x-12">
      {children}
    </div>
  );
}

function Section({
  title,
  icon,
  children,
}: {
  title: string;
  icon: ReactElement;
  children: ReactNode;
}) {
  return (
    <PageSection heading={title} icon={icon}>
      {children}
    </PageSection>
  );
}

/** The page: its title and intro, what the header says after them, then its sections. */
function Frame({
  header,
  children,
}: {
  header: ReactNode;
  children?: ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <Page>
      <PageHeader
        title={<PageTitle>{t("systemInformation.title")}</PageTitle>}
        about={t("systemInformation.intro")}
      >
        {header}
      </PageHeader>
      {children}
    </Page>
  );
}
