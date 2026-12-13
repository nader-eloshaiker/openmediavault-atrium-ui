// SPDX-License-Identifier: GPL-3.0-or-later
// Prototype: General, redesigned (docs/design/redesign-network.md 6). The name itself as the answer, the
// names other computers find the NAS by, with copy buttons, then the two settings, and the save bar that
// lists what a new name changes. When this page was opened by the old name, the change moves this page.
// Development only (UI-11): nothing is read or written (UI-4).
import {
  CopyButton,
  Field,
  FieldLabel,
  Input,
  Page,
  PageSection,
} from "@atrium-ui/react-ui-components";
import { Globe } from "lucide-react";
import { useState } from "react";
import { DOMAIN, HOST } from "./data.ts";
import {
  type Impact,
  NetHeader,
  NetSaveBar,
  type Note,
  type Review,
} from "./parts.tsx";
import { NetPath, NowAfter } from "./pictures.tsx";
import { RECOVERY_MOVED } from "./recovery.ts";

export function GeneralLab({ state, onNote }: { state: string; onNote: Note }) {
  const begin = state === "name" ? HOST : "nas2";
  const [saved, setSaved] = useState({ host: HOST, domain: DOMAIN });
  const [host, setHost] = useState(begin);
  const [domain, setDomain] = useState(DOMAIN);

  const full = (h: string, d: string) => (d ? `${h}.${d}` : h);
  const changed = [host !== saved.host, domain !== saved.domain].filter(
    Boolean,
  ).length;
  const words = [
    host !== saved.host ? "The hostname" : "",
    domain !== saved.domain ? "the domain" : "",
  ]
    .filter(Boolean)
    .join(", ");

  // This page was opened as http://nas/ui/: a new hostname moves it (network 2.3).
  const impact: Impact =
    host !== saved.host
      ? {
          class: "moves",
          text: `This page was opened as ${saved.host}. After the change the NAS answers as ${host}.`,
        }
      : changed > 0
        ? { class: "brief" }
        : { class: "none" };
  const others =
    host !== saved.host
      ? [
          `SMB and NFS clients that connect to \\\\${saved.host} must use \\\\${host}.`,
          "Bookmarks and Rsync jobs that use the old name stop working.",
          "The certificate of this page names the old host. Make a new one.",
          "Your router may show the old name until the NAS asks for its address again.",
          "Windows computers see only the first 15 characters of the name.",
        ]
      : [];
  const review: Review | undefined =
    host !== saved.host
      ? {
          title: "Review the new name",
          picture: (
            <NowAfter
              now={
                <NetPath
                  from="browser"
                  port="enp2s0"
                  kind="ethernet"
                  toPort="live"
                  address={saved.host}
                  label={`Now: this browser reaches the NAS as ${saved.host}`}
                />
              }
              after={
                <NetPath
                  from="browser"
                  port="enp2s0"
                  kind="ethernet"
                  toPort="cut"
                  word={`Stops at ${saved.host}`}
                  oldAddress={saved.host}
                  address={host}
                  label={`After: this page stops working as ${saved.host}; the NAS answers as ${host}`}
                />
              }
            />
          ),
          rows: [
            { label: "Hostname", now: saved.host, after: host },
            {
              label: "Full name",
              now: full(saved.host, saved.domain),
              after: full(host, domain),
            },
          ],
          confirmText: host,
          confirmPrompt: `Type the new name to confirm it: ${host}`,
          current: `Hostname ${saved.host}, domain ${saved.domain}.`,
          recovery: RECOVERY_MOVED,
          movedTo: `http://${host}/ui/`,
        }
      : undefined;

  const found = [
    saved.host,
    `${saved.host}.local`,
    `\\\\${saved.host}`,
    `smb://${saved.host}`,
  ];

  return (
    <Page className="max-w-5xl">
      <NetHeader
        icon={<Globe />}
        title="General"
        about={
          <p>
            Other computers find the NAS by this name: in the file manager, in
            the router's list and in the address bar.
          </p>
        }
      >
        <div className="nl-name">
          <code>{saved.host}</code>
          {saved.domain ? <span>.{saved.domain}</span> : null}
        </div>
        <div className="nl-found">
          <span className="nl-found-label">Found as</span>
          {found.map((f) => (
            <span key={f} className="nl-found-item">
              <code>{f}</code>
              <CopyButton
                text={f}
                label={`Copy ${f}`}
                copiedLabel="Copied"
                selectedLabel="Selected. Press Ctrl+C to copy."
                size="icon-sm"
              />
            </span>
          ))}
        </div>
      </NetHeader>

      <PageSection id="name" heading="Settings">
        <div className="ls-settings">
          <NameRow
            label="Hostname"
            value={host}
            was={saved.host}
            onChange={setHost}
          />
          <NameRow
            label="Domain"
            value={domain}
            was={saved.domain}
            onChange={setDomain}
          />
        </div>
      </PageSection>

      <NetSaveBar
        count={changed}
        words={words.charAt(0).toUpperCase() + words.slice(1)}
        impact={impact}
        others={others}
        review={review}
        reviewOpen={state === "review"}
        onDiscard={() => {
          setHost(saved.host);
          setDomain(saved.domain);
        }}
        onSaved={() => {
          setSaved({ host, domain });
          onNote("Saved. The change waits in the band until it is applied.");
        }}
      />
    </Page>
  );
}

function NameRow({
  label,
  value,
  was,
  onChange,
}: {
  label: string;
  value: string;
  was: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="ls-setting">
      <Field>
        <FieldLabel>{label}</FieldLabel>
        <Input
          width="name"
          className="font-mono"
          value={value}
          onChange={(event) => {
            onChange(event.target.value);
          }}
        />
        {value !== was ? (
          <p className="nl-was">
            Now: <code>{was}</code>
          </p>
        ) : null}
      </Field>
    </div>
  );
}
