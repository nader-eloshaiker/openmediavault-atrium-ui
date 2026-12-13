// SPDX-License-Identifier: GPL-3.0-or-later
// Prototype: Proxy, redesigned (docs/design/redesign-network.md 8). Whether the NAS goes through a proxy,
// as the status and the cable; three rows, each a switch with its fields in one line while it is on;
// the save bar asks for each stored password again, because a save needs them (network 0.6, 12.3).
// Development only (UI-11): nothing is read or written (UI-4).
import {
  Field,
  FieldLabel,
  Input,
  Page,
  PageSection,
  SecretField,
  type StoredSecretAnswer,
  Switch,
} from "@atrium-ui/react-ui-components";
import { Waypoints } from "lucide-react";
import { useState } from "react";
import { ClassicLine } from "../services/servicePage.tsx";
import { PROXY_OFF, PROXY_ON, type Proxy } from "./data.ts";
import { NetHeader, NetSaveBar, type Note, Status } from "./parts.tsx";
import { ProxyPath } from "./pictures.tsx";

export function ProxyLab({ state, onNote }: { state: string; onNote: Note }) {
  const start = state === "off" ? PROXY_OFF : PROXY_ON;
  const [saved, setSaved] = useState<readonly Proxy[]>(start);
  const [draft, setDraft] = useState<readonly Proxy[]>(
    state === "changed"
      ? start.map((p) => (p.kind === "HTTPS" ? { ...p, port: "3128" } : p))
      : start,
  );
  const [typed, setTyped] = useState<Record<string, string>>({});
  const [choice, setChoice] = useState<Record<string, StoredSecretAnswer>>({});

  const changed = draft.filter(
    (p, n) => JSON.stringify(p) !== JSON.stringify(saved[n]),
  );
  const on = saved.filter((p) => p.on);
  const first = on[0];
  const stored = draft.filter((p) => p.on && p.passwordSet);
  const missing = stored.filter(
    (p) =>
      choice[p.kind] !== "remove" &&
      !(choice[p.kind] === "keep" && typed[p.kind]),
  );

  const set = (kind: Proxy["kind"], patch: Partial<Proxy>) => {
    setDraft((d) => d.map((p) => (p.kind === kind ? { ...p, ...patch } : p)));
  };

  return (
    <Page className="max-w-5xl">
      <NetHeader
        icon={<Waypoints />}
        title="Proxy"
        about={
          <p>
            Updates and programs on the NAS that fetch from the internet go
            through the proxy. This page does not go through it.
          </p>
        }
        picture={
          <ProxyPath
            proxy={first ? `${first.host}:${first.port}` : null}
            label={
              first
                ? `The NAS reaches the internet through ${first.host}`
                : "The NAS reaches the internet directly"
            }
          />
        }
      >
        <Status
          status={on.length ? "ok" : "unknown"}
          word={
            on.length ? `On for ${on.map((p) => p.kind).join(" and ")}` : "Off"
          }
        >
          {first
            ? `The NAS reaches the internet through ${first.host}.`
            : "The NAS reaches the internet directly."}
        </Status>
      </NetHeader>

      <PageSection id="proxies" heading="Settings">
        <div className="ls-settings">
          {draft.map((p) => {
            const was = saved.find((s) => s.kind === p.kind);
            return (
              <div key={p.kind} className="nl-proxy">
                <div className="nl-proxy-head">
                  <Switch
                    aria-label={`${p.kind} proxy`}
                    checked={p.on}
                    onCheckedChange={(checked) => {
                      set(p.kind, { on: checked });
                    }}
                  />
                  <span className="nl-proxy-kind">{p.kind}</span>
                  {p.on ? null : <span className="nl-proxy-off">Off</span>}
                </div>
                {p.on ? (
                  <div className="nl-proxy-fields">
                    <Field>
                      <FieldLabel>Host</FieldLabel>
                      <Input
                        width="name"
                        className="font-mono"
                        value={p.host}
                        onChange={(event) => {
                          set(p.kind, { host: event.target.value });
                        }}
                      />
                    </Field>
                    <Field>
                      <FieldLabel>Port</FieldLabel>
                      <Input
                        width="number"
                        className="font-mono"
                        value={p.port}
                        onChange={(event) => {
                          set(p.kind, { port: event.target.value });
                        }}
                      />
                      {was && was.port !== p.port ? (
                        <p className="nl-was">
                          Now: <code>{was.port}</code>
                        </p>
                      ) : null}
                    </Field>
                    <Field>
                      <FieldLabel>User</FieldLabel>
                      <Input
                        width="name"
                        value={p.user}
                        onChange={(event) => {
                          set(p.kind, { user: event.target.value });
                        }}
                      />
                    </Field>
                    {p.passwordSet ? (
                      <span className="nl-proxy-password">Password: set</span>
                    ) : null}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
        <ClassicLine
          link="Proxy in the classic interface"
          href="/#/network/proxy"
        />
      </PageSection>

      <NetSaveBar
        count={changed.length}
        words={changed.map((p) => `The ${p.kind} proxy`).join(", ")}
        impact={{ class: "none" }}
        saveBlocked={missing.length > 0}
        secrets={
          stored.length ? (
            <div className="nl-bar-secrets">
              {stored.map((p) => (
                <SecretField
                  key={p.kind}
                  label={`The ${p.kind} proxy password`}
                  autoComplete="off"
                  revealLabel="Show password"
                  onChange={(event) => {
                    const value = event.target.value;
                    setTyped((t) => ({ ...t, [p.kind]: value }));
                  }}
                  storedChoice={{
                    setLabel: "Password: set",
                    keepLabel: "Keep it: type it again",
                    removeLabel: "Remove the stored password",
                    choice: choice[p.kind] ?? null,
                    onChoiceChange: (c) => {
                      setChoice((all) => ({ ...all, [p.kind]: c }));
                    },
                    inputLabel: "Password",
                  }}
                />
              ))}
            </div>
          ) : undefined
        }
        onDiscard={() => {
          setDraft(saved);
          setTyped({});
          setChoice({});
        }}
        onSaved={() => {
          setSaved(draft);
          setTyped({});
          onNote("Saved. The change waits in the band until it is applied.");
        }}
      />
    </Page>
  );
}
