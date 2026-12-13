// SPDX-License-Identifier: GPL-3.0-or-later
// Prototype: Add an interface, redesigned (docs/design/redesign-network.md 5). The form pattern: the
// questions on the left, the rail with the ports picture showing the new interface as it will be, the
// summary of what it does (to this page too) and the action bar. Development only (UI-11): nothing is
// read or written (UI-4).
import {
  BreadcrumbItem,
  Breadcrumbs,
  Button,
  Checkbox,
  useFormLayoutWide,
} from "@atrium-ui/react-ui-components";
import { Monitor, Plus } from "lucide-react";
import { useRef, useState } from "react";
import { ChoiceCards, FormLayout, FormSection } from "../forms/parts.tsx";
import { FREE_PORTS, type Method4, ONE_PORT } from "./data.ts";
import { NetHeader, type Note } from "./parts.tsx";
import { KindIcon, PortsPicture } from "./pictures.tsx";

type Mode = "active-backup" | "802.3ad" | "balance-alb";

export function AddIfaceLab({
  state,
  onNote,
}: {
  state: string;
  onNote: Note;
}) {
  const bond = state === "bond";
  const layoutRef = useRef<HTMLDivElement>(null);
  const wide = useFormLayoutWide(layoutRef);
  const [port, setPort] = useState<string>(FREE_PORTS[0].name);
  const [ports, setPorts] = useState<readonly string[]>(["enp6s0", "enp7s0"]);
  const [mode, setMode] = useState<Mode>("802.3ad");
  const [method, setMethod] = useState<Method4>("DHCP");

  const name = bond ? "bond1" : port;
  const taken = bond ? ports : [port];
  const sentences = [
    bond
      ? `${name} joins ${taken.join(" and ")} in ${mode} and gets its address by ${method === "DHCP" ? "DHCP" : "a static address"}.`
      : `${name} gets its IPv4 address by ${method === "DHCP" ? "DHCP" : "a static address"}. IPv6 stays off.`,
    ...(bond
      ? [
          `${taken.join(" and ")} become ports of ${name} and have no settings of their own.`,
        ]
      : []),
  ];

  const actions = (placement: "rail" | "bar") => (
    <div
      className="lzj-actions"
      data-slot={placement === "rail" ? "action-bar" : undefined}
      data-placement={placement}
      role={placement === "bar" ? "region" : undefined}
      aria-label={placement === "bar" ? "Add" : undefined}
    >
      <div className="lzj-actions-buttons">
        <Button
          variant="primary"
          onClick={() => {
            onNote(`Saves ${name}. It waits in the band until it is applied.`);
          }}
        >
          <Plus aria-hidden="true" />
          Add {name}
        </Button>
        <Button
          variant="plain"
          onClick={() => {
            onNote("Cancel would return to Interfaces.");
          }}
        >
          Cancel
        </Button>
      </div>
    </div>
  );

  const questions = (
    <>
      {bond ? (
        <>
          <FormSection question="Ports">
            <div className="flex flex-col gap-2">
              {FREE_PORTS.map((p) => (
                <label key={p.name} className="nl-check-row">
                  <Checkbox
                    checked={ports.includes(p.name)}
                    onCheckedChange={(on) => {
                      setPorts((list) =>
                        on
                          ? [...list, p.name]
                          : list.filter((x) => x !== p.name),
                      );
                    }}
                  />
                  <code className="nl-iface-name">{p.name}</code>
                  <span className="nl-iface-kind">
                    {p.link}, MAC <code>{p.mac}</code>
                  </span>
                </label>
              ))}
            </div>
          </FormSection>
          <FormSection question="Mode">
            <ChoiceCards<Mode>
              label="Mode"
              name="mode"
              value={mode}
              onChange={setMode}
              options={[
                {
                  value: "active-backup",
                  title: "active-backup",
                  line: "One port at a time. No switch support needed.",
                },
                {
                  value: "802.3ad",
                  title: "802.3ad",
                  line: "Both ports at once. Needs a switch that supports LACP.",
                },
                {
                  value: "balance-alb",
                  title: "balance-alb",
                  line: "Spreads traffic over the ports. No switch support needed.",
                },
              ]}
            />
          </FormSection>
        </>
      ) : (
        <FormSection question="Port">
          <ChoiceCards<string>
            label="Port"
            name="port"
            value={port}
            onChange={setPort}
            options={FREE_PORTS.map((p) => ({
              value: p.name,
              title: p.name,
              line: `${p.link}, MAC ${p.mac}`,
            }))}
          />
        </FormSection>
      )}
      <FormSection question="IPv4">
        <ChoiceCards<Method4>
          label="IPv4"
          name="ipv4"
          value={method}
          onChange={setMethod}
          options={[
            {
              value: "DHCP",
              title: "DHCP",
              line: "The router gives the address.",
            },
            {
              value: "Static",
              title: "Static",
              line: "An address you choose.",
            },
            { value: "Off", title: "Off", line: "No IPv4 on this interface." },
          ]}
        />
      </FormSection>
      <FormSection question="IPv6">
        <p className="nl-network">
          Off.{" "}
          <button
            type="button"
            className="nl-link-button"
            onClick={() => {
              onNote("Opens the IPv6 choices in place.");
            }}
          >
            Change
          </button>
        </p>
      </FormSection>
    </>
  );

  const rail = (
    <>
      <div className="nl-rail-picture">
        <PortsPicture
          ifaces={ONE_PORT}
          thisPage="enp2s0"
          draft={{
            ports: taken,
            lines: bond ? [name, `${mode}, ${method}`] : [method],
            bracket: bond,
          }}
          label={`The ports with ${name} added`}
        />
      </div>
      <ul className="nl-summary">
        {sentences.map((s) => (
          <li key={s}>{s}</li>
        ))}
        <li className="nl-summary-page">
          <Monitor aria-hidden="true" />
          This page may stop for a few seconds when the network restarts.
        </li>
      </ul>
      {wide ? actions("rail") : null}
    </>
  );

  return (
    <>
      <div className="nl-form-head">
        <NetHeader
          before={
            <Breadcrumbs aria-label="Breadcrumb">
              <BreadcrumbItem
                href="#interfaces"
                onClick={(event) => {
                  event.preventDefault();
                  onNote("Opens Interfaces.");
                }}
              >
                Interfaces
              </BreadcrumbItem>
            </Breadcrumbs>
          }
          icon={<KindIcon kind={bond ? "bond" : "ethernet"} />}
          title={bond ? "Add a bond" : "Add an Ethernet port"}
        />
      </div>
      <FormLayout
        layoutRef={layoutRef}
        wide={wide}
        busy={false}
        questions={questions}
        rail={rail}
        bar={actions("bar")}
      />
    </>
  );
}
