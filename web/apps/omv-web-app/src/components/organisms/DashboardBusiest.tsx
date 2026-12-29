// SPDX-License-Identifier: GPL-3.0-or-later
// "What uses it now", under the live charts (dashboard/busiest.ts): the three programs using the most
// processor and memory, and the busiest network ports. For administrators only, as the charts are.
//
// One System.getTopInfo read every 10 s in the background (UI-14), only while this section is on the
// page and the tab is shown (TanStack Query stops a timer in a hidden tab). It shares its cache entry
// with the Processes page. The ports need no read of their own: they are the shell's last traffic
// sample. Each line is a meter of its share: of the whole processor, of the memory, of the link.
import type { NetworkDevice } from "@atrium-ui/react-api-omv/generated";
import { useSystemGetTopInfo } from "@atrium-ui/react-api-omv/generated";
import { CapacityMeter, cn } from "@atrium-ui/react-ui-components";
import { Link } from "@tanstack/react-router";
import { useId, useMemo, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import {
  BUSIEST_POLL_MS,
  busiestByMemory,
  busiestByProcessor,
  busiestPorts,
  programsOf,
  type BusyProgram,
} from "../../dashboard/busiest.ts";
import { formatBytes } from "../../format/format.ts";
import { useSystemInformation } from "../../hooks/useSystemInformation.ts";
import type { TrafficSample } from "../../live/liveSamples.ts";
import { processRows } from "../../processes/processes.ts";
import { routerLinkClass } from "../../shell/linkClass.ts";
import { positiveNumber } from "../../systemInformation/systemFacts.ts";

const TOP_REQUEST = { format: "json" } as const;
const MIB = 1024 ** 2;

function Column({ title, children }: { title: string; children: ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="flex min-w-0 flex-col gap-3">
      <h3 id={id} className="text-sm font-semibold text-foreground">
        {title}
      </h3>
      {children}
    </section>
  );
}

function Quiet({ children }: { children: ReactNode }) {
  return <p className="text-sm text-muted-foreground">{children}</p>;
}

export function DashboardBusiest({
  devices,
  lastTraffic,
  memTotal,
  className,
}: {
  devices: readonly NetworkDevice[] | undefined;
  /** The shell's last traffic sample. */
  lastTraffic: TrafficSample | undefined;
  /** The memory in total, bytes, from the live samples. */
  memTotal: number | null;
  className?: string;
}) {
  const { t } = useTranslation();
  const info = useSystemInformation();
  const top = useSystemGetTopInfo(TOP_REQUEST, {
    request: { background: true },
    query: { refetchInterval: BUSIEST_POLL_MS },
  });
  const cores = positiveNumber(info.data?.cpuCores);
  const processes = top.data?.processes;
  const programs = useMemo(
    () => (processes ? programsOf(processRows(processes), cores) : []),
    [processes, cores],
  );
  const ports = busiestPorts(devices ?? [], lastTraffic);

  const name = (p: BusyProgram) =>
    p.processes > 1
      ? t("dashboard.busy.programMany", { name: p.name, count: p.processes })
      : p.name;
  const percent = (v: number) =>
    t("dashboard.now.percent", {
      value:
        v < 1
          ? v.toLocaleString(undefined, { maximumFractionDigits: 1 })
          : Math.round(v),
    });
  // The chart's own unit above it, so the two figures can be compared at a glance.
  const perSecond = (v: number | null) => {
    if (v === null) {
      return t("dashboard.now.noReading");
    }
    const mib = v / MIB;
    return t("dashboard.now.rate", {
      value: mib.toLocaleString(undefined, {
        minimumFractionDigits: mib < 1 ? 2 : 1,
        maximumFractionDigits: mib < 1 ? 2 : 1,
      }),
    });
  };

  const programs3 = (list: BusyProgram[], kind: "cpu" | "memory") => {
    if (top.isError && top.data === undefined) {
      return <Quiet>{t("dashboard.busy.failed")}</Quiet>;
    }
    if (top.data === undefined) {
      return <Quiet>{t("dashboard.busy.loading")}</Quiet>;
    }
    if (list.length === 0) {
      return (
        <Quiet>
          {kind === "cpu"
            ? t("dashboard.busy.idle")
            : t("dashboard.now.noReading")}
        </Quiet>
      );
    }
    const largest = Math.max(...list.map((p) => p.memory));
    return (
      <ol className="flex flex-col gap-3">
        {list.map((p) => (
          <li key={p.name} className="min-w-0">
            {kind === "cpu" ? (
              <CapacityMeter
                label={name(p)}
                value={p.cpu}
                max={100}
                valueText={percent(p.cpu)}
              />
            ) : (
              <CapacityMeter
                label={name(p)}
                value={p.memory}
                max={memTotal ?? largest}
                valueText={formatBytes(p.memory)}
              />
            )}
          </li>
        ))}
      </ol>
    );
  };

  const largestRate = Math.max(
    1,
    ...ports.map((p) => Math.max(p.rx ?? 0, p.tx ?? 0)),
  );

  return (
    <div
      className={cn(
        "grid min-w-0 gap-x-10 gap-y-6 sm:grid-cols-2 lg:grid-cols-3",
        className,
      )}
    >
      <Column title={t("dashboard.busy.processor")}>
        {programs3(busiestByProcessor(programs), "cpu")}
      </Column>
      <Column title={t("dashboard.busy.memory")}>
        {programs3(busiestByMemory(programs), "memory")}
      </Column>
      <Column title={t("dashboard.busy.network")}>
        {ports.length === 0 ? (
          <Quiet>{t("dashboard.busy.noPorts")}</Quiet>
        ) : (
          <ol className="flex flex-col gap-3">
            {ports.map((p) => (
              <li key={p.name} className="min-w-0">
                <CapacityMeter
                  label={p.name}
                  value={Math.max(p.rx ?? 0, p.tx ?? 0)}
                  max={p.capacity ?? largestRate}
                  valueText={t("dashboard.busy.inOut", {
                    in: perSecond(p.rx),
                    out: perSecond(p.tx),
                  })}
                />
              </li>
            ))}
          </ol>
        )}
      </Column>
      <p className="text-sm text-muted-foreground sm:col-span-2 lg:col-span-3">
        {t("dashboard.busy.caption")}{" "}
        <Link to="/diagnostics/processes" className={routerLinkClass}>
          {t("dashboard.busy.allProcesses")}
        </Link>
      </p>
    </div>
  );
}
