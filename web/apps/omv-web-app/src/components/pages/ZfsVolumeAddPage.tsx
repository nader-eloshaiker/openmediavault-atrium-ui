// SPDX-License-Identifier: GPL-3.0-or-later
// Create a volume on a pool (slice 23): the form with its rail, without a typed field (nothing is
// erased). Refused, in place of the form, while the pool is Unknown, cannot be used or is full, or is
// being changed by this session. Opening it only reads (R9). A normal user gets the "only
// administrators" page.
import {
  EmptyState,
  FormHeader,
  Icon,
  Page,
} from "@atrium-ui/react-ui-components";
import { Link, useParams } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { usePageTitle } from "../../hooks/usePageTitle.ts";
import { useZfsPoolView } from "../../hooks/useZfsView.ts";
import { useZfsWords } from "../../hooks/useZfsWords.tsx";
import { useSession } from "../../session/sessionContext.ts";
import { routerLinkClass } from "../../shell/linkClass.ts";
import { useMemoryStore } from "../../shell/memoryStore.ts";
import { addFsBlocker } from "../../zfs/zfsModel.ts";
import { zfsSession } from "../../zfs/zfsSession.ts";
import { ReadFailed } from "../molecules/ReadFailed.tsx";
import { ZfsNotInstalled } from "../molecules/ZfsNotInstalled.tsx";
import { ZfsVolumeAddDecisions } from "../organisms/ZfsVolumeAddDecisions.tsx";
import { AdminOnlyPage } from "./AdminOnlyPage.tsx";
import { ZfsFormCrumbs } from "./ZfsCreatePage.tsx";

export function ZfsVolumeAddRoutePage() {
  const { pool } = useParams({
    from: "/_signedIn/storage/zfs/pools/$pool/add-volume",
  });
  const { t } = useTranslation();
  const session = useSession();
  if (session.status !== "signedIn") {
    return null;
  }
  if (session.role !== "admin") {
    return <AdminOnlyPage title={t("zfs.title")} />;
  }
  return <ZfsVolumeAdd address={pool} />;
}

function ZfsVolumeAdd({ address }: { address: string | null }) {
  const { t } = useTranslation();
  const words = useZfsWords();
  const v = useZfsPoolView(address);
  const memory = useMemoryStore(zfsSession);
  const pool = v.view?.row.path ?? address ?? "";
  const titleRef = usePageTitle<HTMLSpanElement>(
    t("zfs.volumes.add.documentTitle", { pool }),
  );
  const view = v.view;
  // The file systems' rule: a volume is refused on the same pools.
  const blocker =
    view === null
      ? null
      : addFsBlocker(
          view.state,
          view.row.capacity,
          memory.changing.includes(pool),
        );

  let content: ReactNode;
  if (v.missing) {
    content = <ZfsNotInstalled />;
  } else if (address === null || (v.rows !== undefined && view === null)) {
    content = (
      <EmptyState
        action={
          <Link to="/storage/zfs" className={routerLinkClass}>
            {t("zfsPool.showAll")}
          </Link>
        }
      >
        {t("zfsPool.notFound")}
      </EmptyState>
    );
  } else if (v.list.isError) {
    content = (
      <ReadFailed error={v.list.error} onRetry={() => void v.list.refetch()}>
        {t("zfsPool.loadFailed")}
      </ReadFailed>
    );
  } else if (
    view === null ||
    v.rows === undefined ||
    view.reportRead === "loading"
  ) {
    content = (
      <p role="status" aria-busy="true" className="text-muted-foreground">
        {t("addStorage.loading")}
      </p>
    );
  } else if (blocker !== null) {
    content = (
      <div className="flex max-w-160 flex-col gap-pair">
        <p className="font-semibold">{t("zfs.volumes.add.refused")}</p>
        <p className="max-w-prose">{words.blockerText(blocker)}</p>
        <p>
          <Link
            to="/storage/zfs/pools/$pool"
            params={{ pool }}
            className={routerLinkClass}
          >
            {t("zfsFsAdd.backToPool", { pool })}
          </Link>
        </p>
      </div>
    );
  } else {
    content = (
      <ZfsVolumeAddDecisions
        view={view}
        rows={v.rows}
        onRead={() => v.list.refetch()}
      />
    );
  }

  return (
    // A create form: its questions are answered once, so its notes start in view.
    <Page opening={address} helpStartShown>
      <div className="flex flex-col gap-8">
        <FormHeader
          parent={<ZfsFormCrumbs pool={address} />}
          title={
            <span ref={titleRef} tabIndex={-1} className="outline-hidden">
              {t("zfs.volumes.add.title", { pool })}
            </span>
          }
          line={t("zfs.volumes.add.line")}
          icon={<Icon name="disk" mark="create" size={24} motion="none" />}
        />
        {content}
      </div>
    </Page>
  );
}
