// SPDX-License-Identifier: GPL-3.0-or-later
// Network > Proxy (phase 5 network design 12), for administrators: whether the NAS uses a proxy to
// reach the internet, for the web, the secure web and file transfer. Read on opening and on window
// focus (not while the form holds unsaved work); every stored password is replaced by whether it is
// set before anything sees the reply (the transport, UI-6). The header answers whether the NAS goes
// through a proxy (redesign-network 8): the status, the proxy it uses, and the proxy cable beside it.
// A normal user who types the address gets the "only administrators" page, and nothing is called.
import {
  ExternalLink,
  FlowPicture,
  Icon,
  Page,
  PageHeader,
  PageSection,
  Skeleton,
} from "@atrium-ui/react-ui-components";
import { Globe, Server } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  useConnection,
  useGeneralSettings,
  useProxySettings,
} from "../../hooks/useNetworkReads.ts";
import { useSystemInformation } from "../../hooks/useSystemInformation.ts";
import { CLASSIC } from "../../navigation/navigation.ts";
import type { ProxySettings } from "../../network/dto.ts";
import { networkSession } from "../../network/networkSession.ts";
import { PROXY_KINDS } from "../../network/proxyModel.ts";
import { pendingModules } from "../../pending/modules.ts";
import { useSession } from "../../session/sessionContext.ts";
import { useMemoryStore } from "../../shell/memoryStore.ts";
import { PageTitle } from "../atoms/PageTitle.tsx";
import { ReadFailed } from "../molecules/ReadFailed.tsx";
import { ServiceAnswer } from "../molecules/ServiceAnswer.tsx";
import { ProxyForm } from "../organisms/ProxyForm.tsx";
import { AdminOnlyPage } from "./AdminOnlyPage.tsx";

export function ProxyPage() {
  const { t } = useTranslation();
  const session = useSession();
  if (session.status !== "signedIn") {
    return null;
  }
  if (session.role !== "admin") {
    return <AdminOnlyPage title={t("proxy.title")} />;
  }
  return <Proxy />;
}

function Proxy() {
  const { t } = useTranslation();
  const [dirty, setDirty] = useState(false);
  const proxy = useProxySettings({ focus: !dirty });
  const { location } = useConnection({ focus: !dirty });
  const general = useGeneralSettings({ focus: !dirty });
  const info = useSystemInformation();
  const memory = useMemoryStore(networkSession);
  const modules = pendingModules(info.data?.dirtyModules);
  const pending =
    memory.proxySaved &&
    (modules.includes("apt") || modules.includes("profile"));

  let content;
  if (proxy.data === undefined && proxy.isError) {
    content = (
      <ReadFailed
        error={proxy.error}
        onRetry={() => void proxy.refetch()}
        retrying={proxy.isFetching}
      >
        {t("proxy.loadFailed")}
      </ReadFailed>
    );
  } else if (proxy.data === undefined) {
    content = (
      <div aria-busy="true" className="flex max-w-4xl flex-col gap-5">
        <p role="status" className="sr-only">
          {t("proxy.loading")}
        </p>
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            aria-hidden="true"
            className="flex items-center justify-between gap-4"
          >
            <Skeleton className="w-24" />
            <Skeleton shape="block" className="h-6 w-11" />
          </div>
        ))}
      </div>
    );
  } else {
    content = (
      <ProxyForm
        saved={proxy.data}
        location={location}
        onDirtyChange={setDirty}
      />
    );
  }

  return (
    <Page>
      <PageHeader
        title={<PageTitle>{t("proxy.title")}</PageTitle>}
        about={t("proxy.uses")}
        aside={
          proxy.data === undefined ? null : (
            <ProxyCable
              stored={proxy.data}
              nasName={general.data?.hostname ?? "NAS"}
            />
          )
        }
      >
        {proxy.data === undefined ? null : (
          <ProxyAnswer stored={proxy.data} pending={pending} />
        )}
      </PageHeader>
      <PageSection>{content}</PageSection>
      <footer className="text-sm text-muted-foreground">
        <ExternalLink href={CLASSIC.proxy} newTabLabel={t("app.newTab")}>
          {t("proxy.classicLink")}
        </ExternalLink>
      </footer>
    </Page>
  );
}

/** The proxies that are on, in order, with the address of the first. */
function inUse(stored: ProxySettings) {
  const on = PROXY_KINDS.filter((kind) => stored[`${kind}enable`]);
  const firstOn = on[0];
  const address =
    firstOn === undefined
      ? null
      : `${stored[`${firstOn}host`]}:${String(stored[`${firstOn}port`])}`;
  return {
    on,
    address,
    host: firstOn === undefined ? null : stored[`${firstOn}host`],
  };
}

/** The answer (redesign-network 8): "On for HTTP and HTTPS" or "Off", and where the NAS goes. */
function ProxyAnswer({
  stored,
  pending,
}: {
  stored: ProxySettings;
  pending: boolean;
}) {
  const { t, i18n } = useTranslation();
  const { on, host } = inUse(stored);
  const names = on.map((kind) => t(`proxy.${kind}`));
  const list = new Intl.ListFormat(i18n.language, {
    style: "long",
    type: "conjunction",
  }).format(names);
  return (
    <ServiceAnswer
      status={on.length > 0 ? "ok" : "disabled"}
      word={
        on.length > 0 ? t("proxy.answer.on", { list }) : t("proxy.answer.off")
      }
      pending={pending}
      after={
        <p className="text-sm text-muted-foreground">
          {host === null
            ? t("proxy.answer.direct")
            : t("proxy.answer.through", { host })}
        </p>
      }
    />
  );
}

/** The proxy cable (redesign-network 1.4): the NAS, the proxy when one is on, the internet. */
function ProxyCable({
  stored,
  nasName,
}: {
  stored: ProxySettings;
  nasName: string;
}) {
  const { t } = useTranslation();
  const { address } = inUse(stored);
  const nas = {
    id: "nas",
    icon: <Icon name="nas" size={24} motion="none" />,
    name: nasName,
    current: true,
  };
  const internet = {
    id: "internet",
    icon: <Globe />,
    name: t("proxy.cable.internet"),
  };
  return address === null ? (
    <FlowPicture
      steps={[nas, internet]}
      joins={[t("proxy.cable.direct")]}
      live={false}
      size="compact"
      label={t("proxy.cable.labelDirect", { nas: nasName })}
    />
  ) : (
    <FlowPicture
      steps={[
        nas,
        {
          id: "proxy",
          icon: <Server />,
          name: t("proxy.cable.proxy"),
          sub: <code className="font-mono">{address}</code>,
        },
        internet,
      ]}
      live
      size="compact"
      label={t("proxy.cable.label", { nas: nasName, address })}
    />
  );
}
