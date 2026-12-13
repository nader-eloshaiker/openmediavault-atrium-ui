// SPDX-License-Identifier: GPL-3.0-or-later
// The network prototypes' screens and the states the lab's switcher can show
// (docs/design/redesign-network.md 10). Development only (UI-11). `?state=` only seeds what is shown
// (UI-4).

export const NETWORK_SCREENS = [
  "network-pictures",
  "network-interfaces",
  "network-iface",
  "network-add",
  "network-general",
  "network-firewall",
  "network-proxy",
] as const;
export type NetworkScreen = (typeof NETWORK_SCREENS)[number];

export const NETWORK_SCREEN_WORD: Record<NetworkScreen, string> = {
  "network-pictures": "Pictures",
  "network-interfaces": "Interfaces",
  "network-iface": "Interface",
  "network-add": "Add",
  "network-general": "General",
  "network-firewall": "Firewall",
  "network-proxy": "Proxy",
};

export const NETWORK_STATES: Record<
  NetworkScreen,
  readonly { id: string; name: string }[]
> = {
  "network-pictures": [{ id: "all", name: "Every state of each picture" }],
  "network-interfaces": [
    { id: "many", name: "Ports, a bond, a VLAN and Wi-Fi" },
    { id: "one", name: "One port" },
    { id: "unknown", name: "This page's port not known" },
    { id: "loading", name: "Loading" },
  ],
  "network-iface": [
    { id: "this", name: "This page's port" },
    { id: "moves", name: "A new static address: the save bar" },
    { id: "review", name: "Review the change" },
    { id: "may-cut", name: "DHCP chosen: may cut" },
    { id: "refused", name: "What this page refuses" },
    { id: "other", name: "Another port: a short break" },
    { id: "bond", name: "A bond" },
    { id: "not-set-up", name: "Not set up here" },
    { id: "remove", name: "Remove the settings dialog" },
  ],
  "network-add": [
    { id: "port", name: "An Ethernet port" },
    { id: "bond", name: "A bond of two ports" },
  ],
  "network-general": [
    { id: "name", name: "The name" },
    { id: "changed", name: "A new hostname: the save bar" },
    { id: "review", name: "Review the change" },
  ],
  "network-firewall": [
    { id: "rules", name: "Rules that let this page in" },
    { id: "draft", name: "A rule added: may cut" },
    { id: "refused", name: "A rule that blocks this page" },
    { id: "deleted", name: "A rule deleted" },
    { id: "review", name: "Review the change" },
    { id: "empty", name: "No rules" },
    { id: "ipv6", name: "IPv6" },
  ],
  "network-proxy": [
    { id: "off", name: "Off" },
    { id: "on", name: "On, with a stored password" },
    { id: "changed", name: "Changed: the password in the save bar" },
  ],
};
