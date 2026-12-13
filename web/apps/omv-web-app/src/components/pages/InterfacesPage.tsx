// SPDX-License-Identifier: GPL-3.0-or-later
// Network > Interfaces (docs/design/redesign-network.md 3, on phase 5 network design 3; 0.3, 0.4), for
// administrators. The page answers "how is the NAS connected": the status and the one count, the
// attention lines worst first, then the ports picture as the answer (1.1), the cable of the port this
// page uses running on to this browser. Under it "Add an interface" (each item unavailable with its
// reason when it has nothing to choose from) and the table, problems first, members indented under
// their bond or bridge; the whole row opens the interface. Read on opening and on window focus; not
// polled (the dashboard's card is the live view). A normal user who types the address gets the "only
// administrators" page, and nothing is called.
//
// VM fact (18.2 #7, P17 as agreed): a port configured outside OMV keeps its address across OMV's
// network apply, so the page's port without settings here is one plain line, with no offer to set it
// up as it is now.
import {
  Button,
  EmptyState,
  ExternalLink,
  Icon,
  IsolatedIdentifier,
  Menu,
  MenuContent,
  MenuItem,
  MenuTrigger,
  Page,
  PageAnswerHeadlineSkeleton,
  PageHeader,
  PageSection,
  PairStack,
  PortsPicture,
  RowControl,
  RowIcon,
  Skeleton,
  StatusLabel,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableToolbar,
} from "@atrium-ui/react-ui-components";
import { useNavigate } from "@tanstack/react-router";
import { CircleDashed, Monitor, Plus } from "lucide-react";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Trans, useTranslation } from "react-i18next";
import { inertBidi } from "../../format/isolate.ts";
import { useFormat } from "../../format/useFormat.ts";
import {
  useNetworkPending,
  useStoredRead,
} from "../../hooks/useInterfacesPageReads.ts";
import {
  useConnection,
  useNetworkDevices,
} from "../../hooks/useNetworkReads.ts";
import { useWiderThanFrame } from "../../hooks/useWiderThanFrame.ts";
import { CLASSIC } from "../../navigation/navigation.ts";
import type { Connection } from "../../network/connection.ts";
import type { DeviceRow } from "../../network/dto.ts";
import {
  attentionLines,
  interfaceRows,
  setUpMenu,
  type AttentionLine,
  type IfaceListRow,
  type SetUpAvailability,
  type SetUpItem,
} from "../../network/ifaceModel.ts";
import { networkSession } from "../../network/networkSession.ts";
import { clearRowFocus, newIfaceFocus } from "../../network/newIfaceFocus.ts";
import {
  portsPictureModel,
  problemsFirst,
  type PicturePort,
  type PortsPictureModel,
} from "../../network/portsPicture.ts";
import { useSession } from "../../session/sessionContext.ts";
import { useMemoryStore } from "../../shell/memoryStore.ts";
import { IfaceLink } from "../atoms/IfaceLink.tsx";
import { PageTitle } from "../atoms/PageTitle.tsx";
import { PendingMark } from "../atoms/PendingMark.tsx";
import { IfaceKind } from "../molecules/IfaceConnection.tsx";
import { NetworkConnectionLine } from "../molecules/NetworkConnectionLine.tsx";
import { ReadFailed } from "../molecules/ReadFailed.tsx";
import { ServiceAnswer } from "../molecules/ServiceAnswer.tsx";
import { ServiceWarnLine } from "../molecules/ServiceWarnLine.tsx";
import { AdminOnlyPage } from "./AdminOnlyPage.tsx";

export function InterfacesPage() {
  const { t } = useTranslation();
  const session = useSession();
  if (session.status !== "signedIn") {
    return null;
  }
  if (session.role !== "admin") {
    return <AdminOnlyPage title={t("interfaces.title")} />;
  }
  return <Interfaces />;
}

function Interfaces() {
  const { t } = useTranslation();
  const format = useFormat();
  const { connection, devices, refresh } = useConnection();
  const devicesQuery = useNetworkDevices();
  const stored = useStoredRead();
  const pending = useNetworkPending();
  const memory = useMemoryStore(networkSession);
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await Promise.all([
        refresh(),
        stored.query.refetch(),
        devicesQuery.refetch(),
      ]);
    } finally {
      setRefreshing(false);
    }
  };

  const menu = setUpMenu(devices, stored.read);
  const list =
    devices.state === "ok"
      ? interfaceRows({
          devices: devices.data,
          stored: stored.read,
          connection,
          savedThisSession: memory.ifacesSaved,
          pending,
        })
      : null;
  const attention =
    devices.state === "ok" && list !== null
      ? attentionLines(list.rows, devices.data, connection)
      : [];
  const picture =
    devices.state === "ok" && list !== null && list.rows.length > 0
      ? portsPictureModel(list.rows, devices.data, connection)
      : null;
  const ordered =
    devices.state === "ok" && list !== null
      ? problemsFirst(list.rows, devices.data)
      : [];

  const countLine = useCountLine(list?.rows ?? []);

  let answer: ReactNode = null;
  let content: ReactNode;
  if (devices.state === "failed") {
    answer = <ConnectionWords connection={connection} />;
    content = (
      <ReadFailed
        error={devicesQuery.error}
        onRetry={() => void onRefresh()}
        retrying={refreshing}
      >
        {t("interfaces.loadFailed")}
      </ReadFailed>
    );
  } else if (list === null) {
    answer = (
      <>
        <p className="sr-only" role="status">
          {t("interfaces.reading")}
        </p>
        <PageAnswerHeadlineSkeleton />
      </>
    );
    content = (
      <div className="flex flex-col gap-group" aria-hidden="true">
        <Skeleton className="h-40 w-full max-w-xl" />
        <div className="flex flex-col gap-pair">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-11 w-full" />
          ))}
        </div>
      </div>
    );
  } else if (list.rows.length === 0) {
    content = <EmptyState>{t("interfaces.empty")}</EmptyState>;
  } else {
    const count = countLine;
    const linked = list.rows.some(
      (r) =>
        r.connection.kind === "connected" &&
        (picture?.thisPort === null || r.devicename === picture?.thisPort),
    );
    answer = (
      <ServiceAnswer
        status={linked ? "ok" : "warning"}
        word={t(
          linked ? "interfaces.status.connected" : "interfaces.status.noLink",
        )}
        after={
          <>
            {attention.length > 0 ? <AttentionLines lines={attention} /> : null}
            <ConnectionWords connection={connection} />
          </>
        }
      >
        {count}
      </ServiceAnswer>
    );
    content = (
      <PairStack>
        {picture !== null ? (
          <Picture model={picture} count={count} format={format} />
        ) : null}
        <TableToolbar aria-label={t("interfaces.title")} className="mt-group">
          <SetUpMenu menu={menu} />
        </TableToolbar>
        <InterfacesTable
          rows={ordered}
          devices={devices.state === "ok" ? devices.data : []}
        />
      </PairStack>
    );
  }

  return (
    <Page>
      <PageHeader
        title={<PageTitle>{t("interfaces.title")}</PageTitle>}
        about={t("network.term.interface")}
      >
        {answer}
      </PageHeader>
      <PageSection>
        <PairStack>
          {content}
          {list !== null && list.virtualHidden > 0 ? (
            <p className="text-sm text-muted-foreground">
              {t("interfaces.virtualHidden", { count: list.virtualHidden })}
            </p>
          ) : null}
          <p className="text-sm">
            <ExternalLink
              href={CLASSIC.networkInterfaces}
              newTabLabel={t("app.newTab")}
            >
              {t("interfaces.classicLink")}
            </ExternalLink>
          </p>
        </PairStack>
      </PageSection>
    </Page>
  );
}

/** "3 ports with a link, 1 bond, 1 VLAN": the one count that matters (redesign-network 3). */
function useCountLine(rows: readonly IfaceListRow[]): string {
  const { t } = useTranslation();
  const ports = rows.filter(
    (r) =>
      (r.kind === "ethernet" || r.kind === "wifi") &&
      r.connection.kind === "connected",
  ).length;
  const of = (kind: IfaceListRow["kind"]) =>
    rows.filter((r) => r.kind === kind).length;
  const parts = [t("interfaces.count.ports", { count: ports })];
  const bonds = of("bond");
  const bridges = of("bridge");
  const vlans = of("vlan");
  if (bonds > 0) {
    parts.push(t("interfaces.count.bond", { count: bonds }));
  }
  if (bridges > 0) {
    parts.push(t("interfaces.count.bridge", { count: bridges }));
  }
  if (vlans > 0) {
    parts.push(t("interfaces.count.vlan", { count: vlans }));
  }
  return parts.join(", ");
}

/**
 * Which interface this page uses (network 0.4). The picture draws it when it is known; the words stay
 * for assistive technology. When it is not known, the words are in view.
 */
function ConnectionWords({ connection }: { connection: Connection }) {
  const drawn =
    connection.kind === "known" ||
    connection.kind === "probable" ||
    connection.kind === "unmanaged" ||
    connection.kind === "loading";
  return (
    <NetworkConnectionLine
      connection={connection}
      className={drawn ? "sr-only" : "text-sm text-muted-foreground"}
    />
  );
}

/** The ports picture (redesign-network 1.1), the answer of this page, at the column's width. */
function Picture({
  model,
  count,
  format,
}: {
  model: PortsPictureModel;
  count: string;
  format: ReturnType<typeof useFormat>;
}) {
  const { t } = useTranslation();
  const stateWord = (port: PicturePort) =>
    port.state.key === "interfaces.picture.link"
      ? port.state.speed === null
        ? t("interfaces.picture.linkNoSpeed")
        : format.speed(port.state.speed)
      : t(port.state.key);
  const mono = (name: string) => (
    <span className="font-mono">{inertBidi(name)}</span>
  );
  const label =
    model.thisPort === null
      ? t("interfaces.picture.labelUnknown", { count })
      : t("interfaces.picture.label", { count, iface: model.thisPort });
  return (
    <div className="max-w-full overflow-x-auto pt-pair">
      <PortsPicture
        label={label}
        browserLabel={t("interfaces.picture.browser")}
        hostLabel={t("interfaces.picture.nas")}
        thisPort={model.thisPort}
        ports={model.ports.map((p) => ({
          id: p.devicename,
          kind: p.kind,
          name: inertBidi(p.devicename),
          link: p.link,
          state: stateWord(p),
          tone: p.tone,
          addresses: p.addresses,
        }))}
        groups={model.groups.map((g) => ({
          id: g.devicename,
          ports: g.ports,
          title: (
            <>
              {mono(g.devicename)} {t(`iface.kind.${g.kind}`)}
            </>
          ),
          lines: g.addresses,
          pending: g.pending,
        }))}
        tags={model.tags.map((tag) => ({
          id: tag.devicename,
          on: tag.on,
          kind: tag.kind,
          title:
            tag.kind === "vlan" && tag.vlanId !== null ? (
              <>
                {t("interfaces.picture.vlan", { id: tag.vlanId })}{" "}
                {mono(tag.devicename)}
              </>
            ) : (
              <>
                {mono(tag.devicename)} {t(`iface.kind.${tag.kind}`)}
              </>
            ),
          lines: tag.addresses,
        }))}
      />
    </div>
  );
}

/** 3.2 item 3: one line each, worst first, in the warning shape, the interface a router link. */
function AttentionLines({ lines }: { lines: readonly AttentionLine[] }) {
  return (
    <div className="flex flex-col gap-line">
      {lines.map((line) => (
        <ServiceWarnLine
          key={`${line.code}:${line.iface}`}
          plain={line.code === "interfaces.attn.unmanaged"}
          icon={
            line.code === "interfaces.attn.unmanaged" ? <Monitor /> : undefined
          }
        >
          <Trans
            i18nKey={line.code}
            components={{ iface: <IfaceLink devicename={line.iface} /> }}
          />
        </ServiceWarnLine>
      ))}
    </div>
  );
}

const SET_UP_ITEMS: readonly SetUpItem[] = [
  "port",
  "wifi",
  "bond",
  "vlan",
  "bridge",
];

/** 3.2 item 4: "Set up…", each item unavailable with its reason when it has nothing to choose from. */
function SetUpMenu({ menu }: { menu: Record<SetUpItem, SetUpAvailability> }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const reasonId = useId();
  const go = (item: SetUpItem) => {
    switch (item) {
      case "port":
        void navigate({ to: "/network/interfaces/add/port" });
        break;
      case "wifi":
        void navigate({ to: "/network/interfaces/add/wifi" });
        break;
      case "bond":
        void navigate({ to: "/network/interfaces/add/bond" });
        break;
      case "vlan":
        void navigate({ to: "/network/interfaces/add/vlan" });
        break;
      case "bridge":
        void navigate({ to: "/network/interfaces/add/bridge" });
        break;
    }
  };
  // A read the menu needs failed: the whole menu is unavailable, with the reason beside it.
  const whole = menu.port.available ? null : menu.port.code;
  if (
    whole === "interfaces.loadFailed" ||
    whole === "interfaces.settingsFailed"
  ) {
    return (
      <span className="flex flex-wrap items-center gap-2">
        <Button
          variant="neutral"
          disabled
          focusableWhenDisabled
          aria-describedby={reasonId}
        >
          {t("interfaces.add.label")}
        </Button>
        <span id={reasonId} className="text-sm text-muted-foreground">
          {t(whole)}
        </span>
      </span>
    );
  }
  return (
    <Menu>
      <MenuTrigger render={<Button variant="primary" />}>
        <Plus aria-hidden="true" />
        {t("interfaces.add.label")}
      </MenuTrigger>
      <MenuContent align="start">
        {SET_UP_ITEMS.map((item) => {
          const availability = menu[item];
          return (
            <MenuItem
              key={item}
              disabled={!availability.available}
              onClick={() => go(item)}
            >
              <span className="flex flex-col">
                <span>{t(`interfaces.add.${item}`)}</span>
                {availability.available ? null : (
                  <span className="text-sm text-muted-foreground">
                    {t(availability.code)}
                  </span>
                )}
              </span>
            </MenuItem>
          );
        })}
      </MenuContent>
    </Menu>
  );
}

/**
 * While the table is wider than its frame it scrolls in its own region with the first column fixed
 * (3.2 item 5): at any window width, since the side navigation narrows the page too. Narrower than
 * 40rem it stacks instead ("Table"), fits, and nothing is fixed. The pinned cell holds the row's link,
 * so it is marked `data-row-pin` (css-ui-style src/rows.css): the whole row in view still opens the
 * interface, and the chevron keeps its room at the pinned cell's end.
 */
const PINNED = "sticky start-0 z-10";
const PINNED_CELL = `${PINNED} pe-[calc(var(--density-cell-x)+1.5rem)]`;

const KIND_ICON = {
  ethernet: "net-ethernet",
  wifi: "net-wifi",
  bond: "net-bond",
  vlan: "net-vlan",
  bridge: "net-bridge",
  virtual: "net-ethernet",
  other: "net-ethernet",
} as const;

/** 3.2 item 5, in the order of redesign-network 3: problems first, members under their parent. */
function InterfacesTable({
  rows,
  devices,
}: {
  rows: readonly IfaceListRow[];
  devices: readonly DeviceRow[];
}) {
  const { t } = useTranslation();
  const tableRef = useRef<HTMLTableElement>(null);
  const pinned = useWiderThanFrame(tableRef);
  // A new interface was just saved on the add page: its row takes focus once listed (5.7).
  const wanted = useMemoryStore(newIfaceFocus).devicename;
  useEffect(() => {
    if (wanted === null || tableRef.current === null) {
      return;
    }
    const row = Array.from(
      tableRef.current.querySelectorAll<HTMLTableRowElement>("tr[data-iface]"),
    ).find((tr) => tr.dataset.iface === wanted);
    const link = row?.querySelector<HTMLElement>("a");
    if (link !== undefined && link !== null) {
      link.focus();
      clearRowFocus();
    }
  }, [wanted, rows]);
  return (
    <Table ref={tableRef} frameLabel={t("interfaces.title")}>
      <TableHeader>
        <TableRow>
          <TableHead className={pinned ? `${PINNED} bg-muted` : undefined}>
            {t("interfaces.col.iface")}
          </TableHead>
          <TableHead>{t("interfaces.col.connection")}</TableHead>
          <TableHead>{t("interfaces.col.ipv4")}</TableHead>
          <TableHead>{t("interfaces.col.ipv6")}</TableHead>
          <TableHead>{t("interfaces.col.mac")}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((row) => {
          const mac =
            devices.find((d) => d.devicename === row.devicename)?.ether ?? "";
          return (
            <TableRow
              key={row.devicename}
              className="@min-[40rem]:max-[720px]:*:h-11"
              data-depth={row.depth}
              data-iface={row.devicename}
            >
              <TableCell
                narrow="title"
                data-row-pin={pinned ? "" : undefined}
                className={`@min-[40rem]:max-w-72 @min-[40rem]:min-w-44 ${pinned ? PINNED_CELL : ""}`}
              >
                <div
                  className={
                    row.depth === 0
                      ? "flex items-center gap-3"
                      : row.depth === 1
                        ? "flex items-center gap-3 ps-7"
                        : "flex items-center gap-3 ps-14"
                  }
                >
                  <RowIcon className="text-area">
                    <Icon name={KIND_ICON[row.kind]} size={24} motion="none" />
                  </RowIcon>
                  <div className="flex min-w-0 flex-col gap-0.5">
                    <span className="font-mono font-semibold [overflow-wrap:anywhere]">
                      <IfaceLink devicename={row.devicename} row />
                    </span>
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      {row.partOf !== null ? (
                        <span className="text-sm text-muted-foreground">
                          <Trans
                            i18nKey="interfaces.partOf"
                            components={{
                              parent: (
                                <OtherIfaceLink devicename={row.partOf} />
                              ),
                            }}
                          />
                        </span>
                      ) : row.runsOn !== null ? (
                        <span className="text-sm text-muted-foreground">
                          <Trans
                            i18nKey="interfaces.runsOn"
                            components={{
                              parent: (
                                <OtherIfaceLink devicename={row.runsOn} />
                              ),
                            }}
                          />
                        </span>
                      ) : (
                        <IfaceKind kind={row.kind} />
                      )}
                      {row.notApplied ? <PendingMark /> : null}
                    </span>
                    {row.thisPage ? (
                      <span className="flex items-center gap-1.5 text-sm">
                        <Monitor
                          aria-hidden="true"
                          className="size-4 shrink-0 text-area"
                        />
                        {t("interfaces.thisPage")}
                      </span>
                    ) : null}
                  </div>
                </div>
              </TableCell>
              <TableCell
                label={t("interfaces.col.connection")}
                className="@min-[40rem]:min-w-36"
              >
                <ConnectionCell row={row} />
              </TableCell>
              <TableCell
                label={t("interfaces.col.ipv4")}
                className="@min-[40rem]:min-w-44"
              >
                <FamilyCell family={row.ipv4} />
              </TableCell>
              <TableCell
                label={t("interfaces.col.ipv6")}
                className="@min-[40rem]:min-w-44"
              >
                <FamilyCell family={row.ipv6} />
              </TableCell>
              <TableCell
                label={t("interfaces.col.mac")}
                narrow={mac === "" ? "hidden" : undefined}
              >
                {mac === "" ? null : (
                  <span className="whitespace-nowrap">
                    <IsolatedIdentifier value={inertBidi(mac)} />
                  </span>
                )}
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}

/** "1 Gbit/s" (OK), "No link" (warning when set up, neutral when not), "Not set up" (neutral). */
function ConnectionCell({ row }: { row: IfaceListRow }) {
  const { t } = useTranslation();
  const format = useFormat();
  const notSetUp =
    row.partOf === null && row.ipv4.how === "interfaces.how.notSetUp";
  if (row.connection.kind === "connected") {
    return (
      <StatusLabel status="ok">
        {row.connection.speed === null
          ? t("interfaces.picture.linkNoSpeed")
          : format.speed(row.connection.speed)}
      </StatusLabel>
    );
  }
  if (notSetUp) {
    return (
      <StatusLabel status="unknown">
        {t("interfaces.picture.notSetUp")}
      </StatusLabel>
    );
  }
  return (
    <StatusLabel status={row.settings !== null ? "warning" : "unknown"}>
      {t("interfaces.picture.noLink")}
    </StatusLabel>
  );
}

/** Another interface named in a row: its own link, above the row's, so it opens that interface. */
function OtherIfaceLink({ devicename }: { devicename: string }) {
  return (
    <RowControl render={<span />} className="inline">
      <IfaceLink devicename={devicename} />
    </RowControl>
  );
}

/** How a family gets its address, and the address in use with its size, or "No address". */
function FamilyCell({ family }: { family: IfaceListRow["ipv4"] }) {
  const { t } = useTranslation();
  return (
    <span className="flex flex-col gap-0.5">
      <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
        {family.how === "interfaces.how.notSetUp" ? (
          <CircleDashed aria-hidden="true" className="size-4 shrink-0" />
        ) : null}
        {t(family.how)}
      </span>
      {family.inUse === null ? (
        <span className="text-sm text-muted-foreground">
          {t("interfaces.noAddress")}
        </span>
      ) : (
        <span className="flex flex-wrap items-baseline gap-x-1.5 [overflow-wrap:anywhere]">
          <IsolatedIdentifier value={inertBidi(family.inUse.text)} />
          {family.inUse.linkLocal ? (
            <span className="text-sm text-muted-foreground">
              {t("interfaces.linkLocal")}
            </span>
          ) : null}
        </span>
      )}
    </span>
  );
}
