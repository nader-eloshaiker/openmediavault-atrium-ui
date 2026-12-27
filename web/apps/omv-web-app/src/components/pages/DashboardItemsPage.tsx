// SPDX-License-Identifier: GPL-3.0-or-later
// Account > Dashboard items (journal 2026-12-23, slice 12): what the dashboard shows and in which
// order, for administrators, since only their dashboard has these sections. Atrium UI's own sections
// on one side, each add-on's items on the other, each with a switch and Move up and Move down
// buttons (no drag: every move is a key press away). The changes wait in the save dock; Save stores
// the whole choice in OMV's per-user store and marks every item on offer as shown (UI-4: nothing is
// written on opening the page). The items' names and descriptions are the plugins' own, as text.
import type { PluginIndexDashboardItem } from "@atrium-ui/react-api-omv/generated";
import { isRpcError } from "@atrium-ui/react-api-omv/transport";
import {
  Button,
  List,
  ListRow,
  Page,
  PageHeader,
  PageSection,
  Panel,
  SaveDock,
  ServerMessage,
  Skeleton,
  Switch,
} from "@atrium-ui/react-ui-components";
import { Link } from "@tanstack/react-router";
import { ArrowDown, ArrowUp, LayoutDashboard } from "lucide-react";
import { useId, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import {
  FIXED_SECTIONS,
  moveItem,
  movePlugin,
  moveSection,
  sameBoard,
  showItem,
  shownElsewhereOf,
  showSection,
  withAllSeen,
  type Board,
  type Section,
} from "../../dashboard/boardModel.ts";
import { shortTitle } from "../../dashboard/itemModel.ts";
import { useDashboardBoard } from "../../hooks/useDashboardBoard.ts";
import { PluginIcon } from "../../plugins/pluginIcons.tsx";
import { primaryEntry } from "../../plugins/pluginIndex.ts";
import { useSession } from "../../session/sessionContext.ts";
import { PageTitle } from "../atoms/PageTitle.tsx";
import { ReadFailed } from "../molecules/ReadFailed.tsx";
import { AdminOnlyPage } from "./AdminOnlyPage.tsx";

export function DashboardItemsPage() {
  const { t } = useTranslation();
  const session = useSession();
  if (session.status !== "signedIn") {
    return null;
  }
  if (session.role !== "admin") {
    return <AdminOnlyPage title={t("dashboardItems.title")} />;
  }
  return <DashboardItems />;
}

/** Move up and Move down for one row; each stays focusable at the end of the list. */
function MoveButtons({
  name,
  first,
  last,
  onMove,
}: {
  name: string;
  first: boolean;
  last: boolean;
  onMove: (step: -1 | 1) => void;
}) {
  const { t } = useTranslation();
  return (
    // A span: the buttons also sit in a panel's note, which is a paragraph.
    <span className="flex shrink-0 items-center gap-1">
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={t("dashboardItems.moveUp", { name })}
        disabled={first}
        focusableWhenDisabled
        onClick={() => onMove(-1)}
      >
        <ArrowUp aria-hidden="true" />
      </Button>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={t("dashboardItems.moveDown", { name })}
        disabled={last}
        focusableWhenDisabled
        onClick={() => onMove(1)}
      >
        <ArrowDown aria-hidden="true" />
      </Button>
    </span>
  );
}

/** One row of a list: its words, then its switch (or the reason it has none), then the moves. */
function ChoiceRow({
  name,
  words,
  tag,
  control,
  moves,
}: {
  name: ReactNode;
  words: ReactNode;
  tag?: ReactNode;
  control: ReactNode;
  moves: ReactNode;
}) {
  return (
    <ListRow ground="surface" className="items-center gap-3">
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
          <span className="font-medium text-foreground">{name}</span>
          {tag}
        </span>
        <span className="text-sm text-muted-foreground">{words}</span>
      </div>
      {control}
      {moves}
    </ListRow>
  );
}

function DashboardItems() {
  const { t } = useTranslation();
  const state = useDashboardBoard();
  const [draft, setDraft] = useState<Board | null>(null);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState<unknown>(null);
  const [saved, setSaved] = useState(false);
  const atriumId = useId();
  const addonsId = useId();

  let body: ReactNode;
  if (state.status === "loading") {
    body = (
      <div className="grid grid-cols-1 gap-(--density-gutter) @min-[64rem]/page:grid-cols-2">
        <Skeleton shape="block" className="h-72" />
        <Skeleton shape="block" className="h-72" />
      </div>
    );
  } else if (state.status === "failed") {
    body = (
      <ReadFailed
        error={state.error}
        onRetry={state.retry}
        className="max-w-2xl"
      >
        {t("dashboardItems.loadFailed")}
      </ReadFailed>
    );
  } else {
    const current = draft ?? state.board;
    const change = (next: Board) => {
      setSaved(false);
      setFailed(null);
      setDraft(next);
    };
    const changed = draft !== null && !sameBoard(draft, state.board);
    const save = () => {
      setSaving(true);
      setFailed(null);
      state
        .save(withAllSeen(current))
        .then(() => {
          setDraft(null);
          setSaved(true);
        })
        .catch((error: unknown) => setFailed(error))
        .finally(() => setSaving(false));
    };
    const sectionName = (s: Section) => t(`dashboardItems.sections.${s}.name`);
    const kindName = (item: PluginIndexDashboardItem) =>
      t(`dashboardItems.kinds.${item.kind}`);

    const atrium = (
      <Panel
        data-area="system"
        title={<span id={atriumId}>{t("dashboardItems.atrium.title")}</span>}
        icon={<LayoutDashboard aria-hidden="true" />}
      >
        <p className="mb-3 text-body text-muted-foreground">
          {t("dashboardItems.atrium.text")}
        </p>
        <List aria-labelledby={atriumId}>
          {current.sections.map((s, i) => (
            <ChoiceRow
              key={s.id}
              name={sectionName(s.id)}
              words={t(`dashboardItems.sections.${s.id}.text`)}
              control={
                FIXED_SECTIONS.has(s.id) ? null : (
                  <Switch
                    aria-label={t("dashboardItems.show", {
                      name: sectionName(s.id),
                    })}
                    checked={s.shown}
                    onCheckedChange={(on) =>
                      change(showSection(current, s.id, on))
                    }
                  />
                )
              }
              moves={
                <MoveButtons
                  name={sectionName(s.id)}
                  first={i === 0}
                  last={i === current.sections.length - 1}
                  onMove={(step) => change(moveSection(current, s.id, step))}
                />
              }
            />
          ))}
        </List>
      </Panel>
    );

    const addons =
      current.plugins.length === 0 ? (
        <Panel
          data-area="services"
          title={t("dashboardItems.addons.title")}
          icon={<PluginIcon name="puzzle" group="services" />}
        >
          <p className="text-body text-muted-foreground">
            {t("dashboardItems.addons.none")}{" "}
            <Link to="/system/plugins" className="text-link underline">
              {t("dashboardItems.addons.noneLink")}
            </Link>
          </p>
        </Panel>
      ) : (
        <section
          aria-labelledby={addonsId}
          className="flex min-w-0 flex-col gap-(--density-gutter)"
        >
          <div className="flex flex-col gap-1">
            <h2 id={addonsId} className="text-section text-foreground">
              {t("dashboardItems.addons.title")}
            </h2>
            <p className="text-body text-muted-foreground">
              {t("dashboardItems.addons.text")}
            </p>
          </div>
          {current.plugins.map((p, pi) => {
            const home = primaryEntry(p.offer.plugin);
            const classic = p.offer.plugin.dashboard?.classic ?? [];
            const elsewhere = shownElsewhereOf(p.offer.plugin, "admin");
            const names = (list: readonly { title: string }[]) =>
              new Intl.ListFormat(undefined, { type: "conjunction" }).format(
                list.map((c) => shortTitle(c.title, p.offer.title)),
              );
            return (
              <Panel
                key={p.offer.plugin.id}
                data-area={home?.group ?? "services"}
                headingLevel={3}
                title={<bdi dir="auto">{p.offer.title}</bdi>}
                icon={
                  <PluginIcon name={home?.icon} group={home?.group ?? null} />
                }
                note={
                  <span className="inline-flex items-center gap-2">
                    {t("dashboardItems.addons.count", {
                      shown: p.items.filter((i) => i.shown).length,
                      count: p.items.length,
                    })}
                    <MoveButtons
                      name={p.offer.title}
                      first={pi === 0}
                      last={pi === current.plugins.length - 1}
                      onMove={(step) =>
                        change(movePlugin(current, p.offer.plugin.id, step))
                      }
                    />
                  </span>
                }
              >
                <List
                  aria-label={t("dashboardItems.addons.listName", {
                    plugin: p.offer.title,
                  })}
                >
                  {p.items.map(({ item, shown }, i) => {
                    const name = shortTitle(item.title, p.offer.title);
                    const about = item.description?.trim() ?? "";
                    return (
                      <ChoiceRow
                        key={item.id}
                        name={<bdi dir="auto">{name}</bdi>}
                        words={
                          <>
                            {kindName(item)}
                            {about === "" ? null : (
                              <>
                                {" · "}
                                <bdi dir="auto">{about}</bdi>
                              </>
                            )}
                          </>
                        }
                        tag={
                          state.board.seen.has(item.id) ? null : (
                            <span className="rounded-sm bg-action-wash px-1.5 text-caption font-medium text-action-label">
                              {t("dashboardItems.new")}
                            </span>
                          )
                        }
                        control={
                          <Switch
                            aria-label={t("dashboardItems.show", { name })}
                            checked={shown}
                            onCheckedChange={(on) =>
                              change(showItem(current, item.id, on))
                            }
                          />
                        }
                        moves={
                          <MoveButtons
                            name={name}
                            first={i === 0}
                            last={i === p.items.length - 1}
                            onMove={(step) =>
                              change(moveItem(current, item.id, step))
                            }
                          />
                        }
                      />
                    );
                  })}
                </List>
                {elsewhere.length === 0 ? null : (
                  <p className="mt-3 text-sm text-muted-foreground">
                    {t("dashboardItems.addons.elsewhere", {
                      count: elsewhere.length,
                      names: names(elsewhere),
                    })}
                  </p>
                )}
                {classic.length === 0 ? null : (
                  <p className="mt-3 text-sm text-muted-foreground">
                    {t("dashboardItems.addons.classic", {
                      count: classic.length,
                      names: names(classic),
                    })}
                  </p>
                )}
              </Panel>
            );
          })}
        </section>
      );

    body = (
      <>
        {saved ? (
          <p role="status" className="text-body font-medium text-ok-label">
            {t("dashboardItems.saved")}{" "}
            <Link to="/" className="text-link underline">
              {t("dashboardItems.toDashboard")}
            </Link>
          </p>
        ) : null}
        <div className="grid grid-cols-1 items-start gap-(--density-gutter) @min-[64rem]/page:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          {atrium}
          {addons}
        </div>
        {changed || failed !== null ? (
          <SaveDock
            refused={failed !== null}
            aria-label={t("dashboardItems.dock")}
          >
            {failed === null ? null : (
              <div role="alert" className="flex flex-col gap-1 text-sm">
                <p className="font-medium text-critical-label">
                  {t("dashboardItems.saveFailed")}
                </p>
                {isRpcError(failed) ? (
                  <ServerMessage label={t("app.serverMessage")}>
                    {failed.message}
                  </ServerMessage>
                ) : null}
              </div>
            )}
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2.5">
              <span className="font-semibold text-foreground">
                {t("dashboardItems.unsaved")}
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="neutral"
                  onClick={() => {
                    setDraft(null);
                    setFailed(null);
                  }}
                >
                  {t("common.discard")}
                </Button>
                <Button variant="primary" loading={saving} onClick={save}>
                  {t("common.save")}
                </Button>
              </div>
            </div>
          </SaveDock>
        ) : null}
      </>
    );
  }

  return (
    <Page>
      <PageHeader
        title={<PageTitle>{t("dashboardItems.title")}</PageTitle>}
        about={t("dashboardItems.about")}
      />
      <PageSection className="@container/page flex flex-col gap-(--density-gutter)">
        {body}
      </PageSection>
    </Page>
  );
}
