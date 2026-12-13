// SPDX-License-Identifier: GPL-3.0-or-later
// Every state of each network picture (docs/design/redesign-network.md 1 and 10), with no frame round
// any of them. Development only (UI-11).
import { Page, PageHeader, PageSection } from "@atrium-ui/react-ui-components";
import type { ReactNode } from "react";
import { MANY_PORTS, ONE_PORT } from "./data.ts";
import {
  FirewallLanes,
  type Lane,
  NetPath,
  NowAfter,
  PortsPicture,
  ProxyPath,
} from "./pictures.tsx";

function Item({
  caption,
  wide,
  children,
}: {
  caption: string;
  wide?: boolean;
  children: ReactNode;
}) {
  return (
    <figure className="nl-gallery-item" data-wide={wide || undefined}>
      {children}
      <figcaption>{caption}</figcaption>
    </figure>
  );
}

const lanes = (
  page: Lane["state"],
  ssh: Lane["state"],
  other: Lane["state"],
): Lane[] => [
  {
    id: "page",
    name: "This page",
    port: "80",
    state: page,
    result:
      page === "in"
        ? "Let in"
        : page === "blocked"
          ? "Blocked"
          : page === "some"
            ? "Only 192.0.2.0/24"
            : "Cannot tell",
  },
  {
    id: "ssh",
    name: "SSH",
    port: "22",
    state: ssh,
    result:
      ssh === "in"
        ? "Let in"
        : ssh === "blocked"
          ? "Blocked"
          : "Only 192.0.2.0/24",
  },
  {
    id: "other",
    name: "Other traffic",
    state: other,
    result: other === "in" ? "Accepted" : "Dropped",
  },
];

export function NetworkPictures() {
  return (
    <Page className="max-w-6xl">
      <PageHeader
        title={<h1 className="text-title text-foreground">Network pictures</h1>}
      />

      <PageSection id="ports" heading="The ports">
        <div className="nl-gallery">
          <Item caption="One port, this page uses it" wide>
            <PortsPicture ifaces={ONE_PORT} thisPage="enp2s0" label="enp2s0" />
          </Item>
          <Item
            caption="Ports, a bond with a VLAN, a port with no link, Wi-Fi not set up"
            wide
          >
            <PortsPicture
              ifaces={MANY_PORTS}
              thisPage="enp2s0"
              label="The ports"
            />
          </Item>
          <Item caption="This page's port not known" wide>
            <PortsPicture
              ifaces={MANY_PORTS}
              thisPage={null}
              label="The ports"
            />
          </Item>
          <Item caption="Add a bond: the new bond in the pending stroke" wide>
            <PortsPicture
              ifaces={ONE_PORT}
              thisPage="enp2s0"
              draft={{
                ports: ["enp6s0", "enp7s0"],
                lines: ["bond1", "802.3ad, DHCP"],
                bracket: true,
              }}
              label="The ports with the new bond"
            />
          </Item>
        </div>
      </PageSection>

      <PageSection id="path" heading="One interface">
        <div className="nl-gallery">
          <Item caption="This page uses it">
            <NetPath
              from="browser"
              port="enp2s0"
              kind="ethernet"
              toPort="live"
              address="192.0.2.10"
              label="This browser reaches nas at 192.0.2.10 through enp2s0"
            />
          </Item>
          <Item caption="Another interface">
            <NetPath
              from="others"
              port="bond0"
              kind="bond"
              toPort="still"
              address="192.0.2.20"
              label="Other computers reach nas at 192.0.2.20 through bond0"
            />
          </Item>
          <Item caption="No link">
            <NetPath
              from="others"
              port="enp5s0"
              kind="ethernet"
              toPort="loose"
              word="No link"
              address="No address"
              label="enp5s0 has no link"
            />
          </Item>
          <Item caption="Wi-Fi">
            <NetPath
              from="others"
              port="wlan0"
              kind="wifi"
              toPort="still"
              address="192.0.2.40"
              label="Other computers reach nas at 192.0.2.40 through wlan0"
            />
          </Item>
          <Item caption="A new static address: this page moves">
            <NowAfter
              now={
                <NetPath
                  from="browser"
                  port="enp2s0"
                  kind="ethernet"
                  toPort="live"
                  address="192.0.2.10"
                  label="Now: this browser reaches nas at 192.0.2.10"
                />
              }
              after={
                <NetPath
                  from="browser"
                  port="enp2s0"
                  kind="ethernet"
                  toPort="cut"
                  word="Stops at 192.0.2.10"
                  oldAddress="192.0.2.10"
                  address="192.0.2.20"
                  label="After: this page stops working at 192.0.2.10; the NAS is at 192.0.2.20"
                />
              }
            />
          </Item>
          <Item caption="DHCP chosen: may cut">
            <NowAfter
              now={
                <NetPath
                  from="browser"
                  port="enp2s0"
                  kind="ethernet"
                  toPort="live"
                  address="192.0.2.10"
                  label="Now: this browser reaches nas at 192.0.2.10"
                />
              }
              after={
                <NetPath
                  from="browser"
                  port="enp2s0"
                  kind="ethernet"
                  toPort="unsure"
                  word="The router chooses"
                  address="From DHCP"
                  label="After: the router chooses the address, which this page cannot know"
                />
              }
            />
          </Item>
          <Item caption="A short break: DNS changed">
            <NetPath
              from="browser"
              port="enp2s0"
              kind="ethernet"
              toPort="pause"
              word="Restarts"
              address="192.0.2.10"
              label="The network restarts; this page carries on"
            />
          </Item>
        </div>
      </PageSection>

      <PageSection id="firewall" heading="The firewall">
        <div className="nl-gallery">
          <Item caption="No rules: all let in">
            <FirewallLanes lanes={lanes("in", "in", "in")} label="All let in" />
          </Item>
          <Item caption="SSH only from the home network">
            <FirewallLanes
              lanes={lanes("in", "some", "in")}
              label="SSH from 192.0.2.0/24 only"
            />
          </Item>
          <Item caption="Block everything else, this page and SSH allowed">
            <FirewallLanes
              lanes={lanes("in", "in", "blocked")}
              label="Other traffic dropped"
            />
          </Item>
          <Item caption="This page only for some computers: may cut">
            <FirewallLanes
              lanes={lanes("some", "some", "blocked")}
              label="This page for 192.0.2.0/24 only"
            />
          </Item>
          <Item caption="This page blocked: refused">
            <FirewallLanes
              lanes={lanes("blocked", "blocked", "blocked")}
              label="This page blocked"
            />
          </Item>
          <Item caption="A rule this page cannot read">
            <FirewallLanes
              lanes={lanes("unsure", "in", "in")}
              label="Cannot tell"
            />
          </Item>
        </div>
      </PageSection>

      <PageSection id="proxy" heading="The proxy">
        <div className="nl-gallery">
          <Item caption="Off: direct">
            <ProxyPath
              proxy={null}
              label="The NAS reaches the internet directly"
            />
          </Item>
          <Item caption="On">
            <ProxyPath
              proxy="proxy.example.org:8080"
              label="The NAS reaches the internet through proxy.example.org"
            />
          </Item>
        </div>
      </PageSection>
    </Page>
  );
}
