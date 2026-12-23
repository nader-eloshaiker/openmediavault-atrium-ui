// SPDX-License-Identifier: GPL-3.0-or-later
// A plugin form's folderBrowser field (plugin contracts, section 3): a path below a mount point or a
// shared folder, typed, or chosen in the interface's own folder list. The list reads the folders of
// one folder at a time through the contract's FolderBrowser.get (admin only, read-only); the place is
// the uuid that another field of the same form holds (`dirRefIdField`), and the path is built only
// from the names the backend listed. OMV refuses `..` in a path, so the list never leaves the place.
// Every name is shown as text (UI-2).
import type { PluginIndexField } from "@atrium-ui/react-api-omv/generated";
import {
  Button,
  cn,
  Field,
  FieldControl,
  FieldError,
  FieldLabel,
  Skeleton,
} from "@atrium-ui/react-ui-components";
import { ArrowUp, ChevronRight, Folder, X } from "lucide-react";
import { useId, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useFolders } from "../../hooks/useSystemReads.ts";
import { pathOf, segmentsOf } from "../../plugins/folderPath.ts";
import { textOfValue } from "../../plugins/template.ts";

const UUID =
  /^[a-fA-F0-9]{8}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{12}$/u;

interface FolderFieldProps {
  id: string;
  field: PluginIndexField & { name: string };
  label: string;
  value: string;
  values: Readonly<Record<string, unknown>>;
  onChange: (value: unknown) => void;
  error?: string;
  disabled: boolean;
  readOnly: boolean;
  placeholder: string | undefined;
}

export function PluginFolderField({
  id,
  field,
  label,
  value,
  values,
  onChange,
  error,
  disabled,
  readOnly,
  placeholder,
}: FolderFieldProps) {
  const { t } = useTranslation();
  const listId = useId();
  const [open, setOpen] = useState<string[] | null>(null);
  const ref =
    field.dirRefIdField === undefined
      ? ""
      : textOfValue(values[field.dirRefIdField]);
  const browsable =
    UUID.test(ref) && field.dirType !== undefined && !disabled && !readOnly;
  return (
    <Field invalid={error === undefined ? undefined : true}>
      <FieldLabel className="sr-only">{label}</FieldLabel>
      <span className="flex max-w-full flex-wrap items-center gap-2">
        <FieldControl
          id={id}
          width="wide"
          name={field.name}
          value={value}
          autoComplete="off"
          spellCheck={false}
          disabled={disabled}
          readOnly={readOnly}
          placeholder={placeholder}
          className="font-mono text-sm"
          dir="ltr"
          onChange={(event) => onChange(event.target.value)}
        />
        {browsable ? (
          <Button
            variant="neutral"
            aria-expanded={open !== null}
            aria-controls={open === null ? undefined : listId}
            onClick={() => setOpen(open === null ? segmentsOf(value) : null)}
          >
            <Folder aria-hidden="true" />
            {t("pluginPages.form.folder.browse")}
          </Button>
        ) : null}
      </span>
      {browsable || value !== "" ? null : (
        <p className="text-sm text-muted-foreground">
          {t("pluginPages.form.folder.noPlace")}
        </p>
      )}
      {open !== null && browsable && field.dirType !== undefined ? (
        <FolderList
          id={listId}
          place={{ uuid: ref, type: field.dirType }}
          segments={open}
          onGo={setOpen}
          onUse={(segments) => {
            onChange(pathOf(segments));
            setOpen(null);
          }}
          onClose={() => setOpen(null)}
        />
      ) : null}
      {error === undefined ? null : <FieldError>{error}</FieldError>}
    </Field>
  );
}

function FolderList({
  id,
  place,
  segments,
  onGo,
  onUse,
  onClose,
}: {
  id: string;
  place: { uuid: string; type: "mntent" | "sharedfolder" };
  segments: string[];
  onGo: (segments: string[]) => void;
  onUse: (segments: string[]) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const read = useFolders({ ...place, path: pathOf(segments) });
  const shown = `/${segments.join("/")}`;
  const folders = [...(read.data ?? [])].sort((a, b) =>
    a.localeCompare(b, undefined, { numeric: true }),
  );
  return (
    <div
      id={id}
      role="group"
      aria-label={t("pluginPages.form.folder.listLabel", { path: shown })}
      className="flex w-full max-w-[min(40rem,100%)] flex-col gap-2 rounded-control border border-border bg-card p-2"
    >
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 px-1">
        <div
          className="flex min-w-0 flex-1 flex-wrap items-center gap-x-0.5 font-mono text-sm"
          dir="ltr"
        >
          <button
            type="button"
            className="rounded-sm px-1 text-link hover:bg-selected"
            onClick={() => onGo([])}
          >
            {t("pluginPages.form.folder.top")}
          </button>
          {segments.map((name, i) => (
            <span key={`${String(i)}-${name}`} className="flex items-center">
              <ChevronRight
                aria-hidden="true"
                className="size-3.5 text-muted-foreground"
              />
              {i === segments.length - 1 ? (
                <span className="px-1 text-foreground" aria-current="location">
                  {name}
                </span>
              ) : (
                <button
                  type="button"
                  className="rounded-sm px-1 text-link hover:bg-selected"
                  onClick={() => onGo(segments.slice(0, i + 1))}
                >
                  {name}
                </button>
              )}
            </span>
          ))}
        </div>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={t("pluginPages.form.folder.close")}
          onClick={onClose}
        >
          <X aria-hidden="true" />
        </Button>
      </div>
      <ul className="m-0 flex max-h-64 list-none flex-col overflow-y-auto p-0">
        {segments.length === 0 ? null : (
          <li>
            <FolderRow onClick={() => onGo(segments.slice(0, -1))}>
              <ArrowUp aria-hidden="true" className="size-4 shrink-0" />
              <span>{t("pluginPages.form.folder.up")}</span>
            </FolderRow>
          </li>
        )}
        {read.isPending ? (
          <li aria-busy="true" className="flex flex-col gap-1.5 px-2 py-1.5">
            <span className="sr-only" role="status">
              {t("pluginPages.form.folder.loading")}
            </span>
            <Skeleton shape="block" className="h-5 w-48" />
            <Skeleton shape="block" className="h-5 w-36" />
          </li>
        ) : read.isError ? (
          <li className="px-2 py-1.5 text-sm text-critical-label">
            {t("pluginPages.form.folder.failed")}
          </li>
        ) : folders.length === 0 ? (
          <li className="px-2 py-1.5 text-sm text-muted-foreground">
            {t("pluginPages.form.folder.empty")}
          </li>
        ) : (
          folders.map((name) => (
            <li key={name}>
              <FolderRow onClick={() => onGo([...segments, name])}>
                <Folder
                  aria-hidden="true"
                  className="size-4 shrink-0 text-muted-foreground"
                />
                <bdi dir="auto" className="truncate font-mono text-sm">
                  {name}
                </bdi>
              </FolderRow>
            </li>
          ))
        )}
      </ul>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-1 pt-2">
        <code
          className="min-w-0 truncate font-mono text-sm text-muted-foreground"
          dir="ltr"
        >
          {pathOf(segments)}
        </code>
        <Button variant="primary" size="sm" onClick={() => onUse(segments)}>
          {t("pluginPages.form.folder.use")}
        </Button>
      </div>
    </div>
  );
}

function FolderRow({
  onClick,
  children,
}: {
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex w-full min-w-0 items-center gap-2 rounded-sm px-2 py-1.5 text-start text-foreground",
        "hover:bg-selected hover:text-selected-label focus-visible:outline-2 focus-visible:outline-focus",
      )}
    >
      {children}
    </button>
  );
}
