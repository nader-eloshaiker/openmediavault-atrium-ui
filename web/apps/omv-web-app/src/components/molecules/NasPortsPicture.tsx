// SPDX-License-Identifier: GPL-3.0-or-later
// The ports picture of the NAS (docs/design/redesign-network.md 1.1) from its model (portsPicture.ts):
// the answer of the Interfaces page, and on Add an interface the rail's picture with the new interface
// drawn in the pending stroke. Names from the NAS are text (UI-2).
import { PortsPicture } from "@atrium-ui/react-ui-components";
import { useTranslation } from "react-i18next";
import { inertBidi } from "../../format/isolate.ts";
import { useFormat } from "../../format/useFormat.ts";
import type {
  PicturePort,
  PortsPictureModel,
} from "../../network/portsPicture.ts";

/** The ports picture (redesign-network 1.1), at the column's width. */
export function NasPortsPicture({
  model,
  count,
  label: given,
}: {
  model: PortsPictureModel;
  /** The count line, for the picture's name. */
  count: string;
  /** Another name for the picture (Add an interface's rail). */
  label?: string;
}) {
  const { t } = useTranslation();
  const format = useFormat();
  const stateWord = (port: PicturePort) =>
    port.state.key === "interfaces.picture.link"
      ? port.state.speed === null
        ? t("interfaces.picture.linkNoSpeed")
        : format.speed(port.state.speed)
      : t(port.state.key);
  const mono = (name: string) => (
    <span className="font-mono">{inertBidi(name)}</span>
  );
  /** A new interface's name is "" until the form knows it: "New VLAN". */
  const named = (name: string, kind: "bond" | "bridge" | "vlan") =>
    name === "" ? (
      t("interfaces.picture.newOf", { kind: t(`iface.kind.${kind}`) })
    ) : (
      <>
        {mono(name)} {t(`iface.kind.${kind}`)}
      </>
    );
  const label =
    given ??
    (model.thisPort === null
      ? t("interfaces.picture.labelUnknown", { count })
      : t("interfaces.picture.label", { count, iface: model.thisPort }));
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
          title: named(g.devicename, g.kind),
          lines: g.addresses,
          pending: g.pending,
        }))}
        tags={model.tags.map((tag) => ({
          id: tag.devicename,
          on: tag.on,
          kind: tag.kind,
          title:
            tag.kind === "vlan" &&
            tag.vlanId !== null &&
            tag.devicename !== "" ? (
              <>
                {t("interfaces.picture.vlan", { id: tag.vlanId })}{" "}
                {mono(tag.devicename)}
              </>
            ) : (
              named(tag.devicename, tag.kind)
            ),
          lines: tag.addresses,
          pending: tag.pending,
        }))}
      />
    </div>
  );
}
