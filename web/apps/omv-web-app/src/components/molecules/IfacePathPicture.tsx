// SPDX-License-Identifier: GPL-3.0-or-later
// One interface as the path from this browser (or other computers) through its port to the NAS at its
// address (docs/design/redesign-network.md 1.2), on the library's FlowPicture: the cable and plugs of
// the service pages' pictures. This page's interface carries packets while the page is open; another
// interface is drawn still from "Other computers"; no link is a loose cable. In the change flow it is
// drawn twice, Now and After, the After cable cut where a change will lose this page (Moves), dashed
// with a "?" where it may (May cut), or paused (a short stop). Names and addresses come from the NAS
// and are text (UI-2). One image to assistive technology, named by `label`.
import {
  FlowPicture,
  Icon,
  type FlowJoinState,
} from "@atrium-ui/react-ui-components";
import { Laptop, Monitor } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { inertBidi } from "../../format/isolate.ts";
import type { KindKey } from "../../network/ifaceModel.ts";

export type PathState = "live" | "still" | FlowJoinState;

const KIND_ICON = {
  ethernet: "net-ethernet",
  wifi: "net-wifi",
  bond: "net-bond",
  vlan: "net-vlan",
  bridge: "net-bridge",
  virtual: "net-ethernet",
  other: "net-ethernet",
} as const;

export function IfacePathPicture({
  from,
  kind,
  name,
  host,
  address,
  oldAddress,
  state,
  label,
  className,
}: {
  /** This page uses the interface, or it is another one. */
  from: "browser" | "others";
  kind: KindKey;
  name: string;
  /** The NAS's name, under its icon. */
  host: string;
  /** The address the NAS has (or will have) on this interface; null when it has none. */
  address: string | null;
  /** The address this page loses, struck through (Moves). */
  oldAddress?: string | null;
  state: PathState;
  label: string;
  className?: string;
}) {
  const { t } = useTranslation();
  const sub: ReactNode =
    address === null && !oldAddress ? null : (
      <>
        {oldAddress ? (
          <s className="font-mono whitespace-nowrap text-tertiary-foreground">
            {inertBidi(oldAddress)}
          </s>
        ) : null}
        {address === null ? null : (
          <span
            className={
              oldAddress
                ? "font-mono font-semibold whitespace-nowrap text-action-label"
                : "font-mono whitespace-nowrap"
            }
          >
            {inertBidi(address)}
          </span>
        )}
      </>
    );
  const special = state === "live" || state === "still" ? undefined : state;
  return (
    <FlowPicture
      size="compact"
      className={className}
      label={label}
      live={state === "live" ? true : state === "still" ? false : undefined}
      joinStates={[special, special === "loose" ? "loose" : undefined]}
      joins={[state === "loose" ? t("iface.path.noLink") : null, null]}
      steps={[
        {
          id: "from",
          icon: from === "browser" ? <Laptop /> : <Monitor />,
          name:
            from === "browser"
              ? t("interfaces.picture.browser")
              : t("iface.path.others"),
        },
        {
          id: "port",
          icon: <Icon name={KIND_ICON[kind]} size={24} motion="none" />,
          name: <span className="font-mono">{inertBidi(name)}</span>,
          current: true,
        },
        {
          id: "nas",
          icon: <Icon name="nas" size={24} motion="none" />,
          name: inertBidi(host),
          sub,
        },
      ]}
    />
  );
}

/** Now and After, one above the other (1.2), for the change flow's review. */
export function PathNowAfter({
  now,
  after,
}: {
  now: ReactNode;
  after: ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <div className="@container flex flex-col gap-3">
      {(
        [
          ["now", now],
          ["after", after],
        ] as const
      ).map(([id, picture]) => (
        <div
          key={id}
          className="grid grid-cols-[3.5rem_minmax(0,1fr)] items-start gap-2 @max-[28rem]:grid-cols-1"
        >
          <span className="pt-5 text-sm font-semibold text-muted-foreground @max-[28rem]:pt-0">
            {t(id === "now" ? "iface.path.now" : "iface.path.after")}
          </span>
          <div className="min-w-0 overflow-x-auto">{picture}</div>
        </div>
      ))}
    </div>
  );
}
