// SPDX-License-Identifier: GPL-3.0-or-later
// What an interface uses now, as one line of labelled values under its status (docs/design/
// redesign-network.md 4: the fact list of the old page made one line, so it stays in view while the
// settings change under it). From Network.getInformation: IPv4 with its prefix, Gateway, IPv6, the
// MAC address and the MTU, each address with its copy button; for a VLAN its ID and parent, for a bond
// or bridge its ports as links. Everything from the NAS is text (UI-2).
import {
  CopyButton,
  IsolatedIdentifier,
  Skeleton,
} from "@atrium-ui/react-ui-components";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { inertBidi } from "../../format/isolate.ts";
import { useInterfaceInformation } from "../../hooks/useNetworkReads.ts";
import { vlanParent } from "../../network/connection.ts";
import type { DeviceRow } from "../../network/dto.ts";
import { addressInUse, kindOf } from "../../network/ifaceModel.ts";
import { IfaceLink } from "../atoms/IfaceLink.tsx";
import { IfaceReadFailed } from "./IfaceReadFailed.tsx";

function Item({
  label,
  children,
  copy,
}: {
  label: string;
  children: ReactNode;
  /** The value's copy button, when it is an address. */
  copy?: { text: string; label: string };
}) {
  const { t } = useTranslation();
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <dt className="text-caption text-muted-foreground">{label}</dt>
      <dd className="m-0 flex items-center gap-0.5 text-sm text-foreground">
        {children}
        {copy === undefined ? null : (
          <CopyButton
            text={copy.text}
            label={copy.label}
            copiedLabel={t("common.copied")}
            selectedLabel={t("common.copySelected")}
          />
        )}
      </dd>
    </div>
  );
}

export function IfaceNowLine({
  device,
}: {
  /** The interface's row of enumerateDevicesList (its name matched there). */
  device: DeviceRow;
}) {
  const { t } = useTranslation();
  const info = useInterfaceInformation(device.devicename);
  const name = device.devicename;
  if (info.data === undefined && info.isError) {
    return (
      <IfaceReadFailed
        sentence="iface.loadNowFailed"
        iface={name}
        error={info.error}
        onRetry={() => void info.refetch()}
        retrying={info.isFetching}
      />
    );
  }
  if (info.data === undefined) {
    return (
      <div aria-busy="true">
        <p role="status" className="sr-only">
          {t("iface.loadingNow")}
        </p>
        <Skeleton className="h-10 w-full max-w-xl" />
      </div>
    );
  }
  const now = info.data;
  const v4 = addressInUse(now, 4);
  const v6 = addressInUse(now, 6);
  const kind = kindOf({ type: device.type, vlanid: device.vlanid });
  const parent = kind === "vlan" ? vlanParent(device) : null;
  const members =
    kind === "bond" || kind === "bridge" ? [...(device.slaves ?? [])] : [];
  const gateway = now.gateway.trim();
  const mac = now.ether.trim().toLowerCase();
  const mtu = String(now.mtu).trim();
  const mono = (text: string) => <IsolatedIdentifier value={inertBidi(text)} />;
  const copy = (what: string, text: string) => ({
    text,
    label: t("iface.nowLine.copy", { what, iface: inertBidi(name) }),
  });
  return (
    <dl
      aria-label={t("iface.now")}
      className="m-0 flex flex-wrap gap-x-7 gap-y-2.5"
    >
      <Item
        label={t("iface.fact.ipv4")}
        copy={v4 === null ? undefined : copy(t("iface.fact.ipv4"), v4.text)}
      >
        {v4 === null ? (
          <span className="text-muted-foreground">
            {t("interfaces.noAddress")}
          </span>
        ) : (
          mono(v4.text)
        )}
      </Item>
      {gateway === "" ? null : (
        <Item
          label={t("iface.fact.gateway")}
          copy={copy(t("iface.fact.gateway"), gateway)}
        >
          {mono(gateway)}
        </Item>
      )}
      {v6 === null ? null : (
        <Item
          label={t("iface.fact.ipv6")}
          copy={copy(t("iface.fact.ipv6"), v6.text)}
        >
          <span className="flex flex-wrap items-baseline gap-x-1.5">
            {mono(v6.text)}
            {v6.linkLocal ? (
              <span className="text-caption text-muted-foreground">
                {t("interfaces.linkLocal")}
              </span>
            ) : null}
          </span>
        </Item>
      )}
      {mac === "" ? null : (
        <Item label={t("iface.fact.mac")} copy={copy(t("iface.fact.mac"), mac)}>
          {mono(mac)}
        </Item>
      )}
      {mtu === "" ? null : <Item label={t("iface.fact.mtu")}>{mono(mtu)}</Item>}
      {parent === null ? null : (
        <Item label={t("iface.fact.vlanLabel")}>
          <span className="flex flex-wrap items-baseline gap-x-1.5">
            {mono(String(now.vlanid))}
            <span className="text-muted-foreground">
              {t("iface.nowLine.on")}
            </span>
            <IfaceLink devicename={parent} />
          </span>
        </Item>
      )}
      {members.length === 0 ? null : (
        <Item
          label={
            kind === "bridge"
              ? t("iface.fact.bridgeMembers")
              : t("iface.fact.members")
          }
        >
          <span className="flex flex-wrap gap-x-2">
            {members.map((m) => (
              <IfaceLink key={m} devicename={m} />
            ))}
          </span>
        </Item>
      )}
    </dl>
  );
}
