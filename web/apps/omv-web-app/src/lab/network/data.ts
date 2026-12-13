// SPDX-License-Identifier: GPL-3.0-or-later
// The network prototypes' fixtures. Every value stands for a field of a contract read
// (docs/design/redesign-network.md; network 3.1, 4.1, 11.1, 12.1): `Network.enumerateDevicesList`
// (name, type, link, speed, address, address6, ether, mtu), `Network.getInterfaceList` (method,
// method6, the stored values), `Iptables.getRules`, `Network.getProxy` and `Network.getGeneralSettings`.
// Documentation addresses only. Development only (UI-11).

export const HOST = "nas";
export const DOMAIN = "example.org";

export type Method4 = "DHCP" | "Static" | "Off";
export type Method6 = "Auto" | "DHCPv6" | "Static" | "Off";

export interface Iface {
  name: string;
  kind: "ethernet" | "wifi" | "bond" | "bridge" | "vlan";
  /** `link` and `speed` of enumerateDevicesList: null when there is no link. */
  link: string | null;
  /** Has settings here (a row of getInterfaceList). */
  setUp: boolean;
  method4?: Method4;
  /** The IPv4 address in use, with its prefix. */
  address4?: string;
  gateway4?: string;
  method6?: Method6;
  address6?: string;
  /** Only a link-local IPv6 address. */
  linkLocal6?: boolean;
  mac: string;
  mtu: number;
  /** A bond's or bridge's ports. */
  ports?: readonly string[];
  /** A bond's mode in its standard term. */
  mode?: string;
  /** The bond or bridge this port belongs to. */
  partOf?: string;
  /** A VLAN's parent and ID. */
  parent?: string;
  vlanId?: number;
  /** Stored settings that differ from what it uses now. */
  pending?: boolean;
  dns?: string;
}

export const ONE_PORT: readonly Iface[] = [
  {
    name: "enp2s0",
    kind: "ethernet",
    link: "1 Gbit/s",
    setUp: true,
    method4: "Static",
    address4: "192.0.2.10/24",
    gateway4: "192.0.2.1",
    method6: "Off",
    address6: "fe80::200:5eff:fe00:5301/64",
    linkLocal6: true,
    mac: "00:00:5e:00:53:01",
    mtu: 1500,
    dns: "192.0.2.1",
  },
];

export const MANY_PORTS: readonly Iface[] = [
  ONE_PORT[0] as Iface,
  {
    name: "bond0",
    kind: "bond",
    link: "2 Gbit/s",
    setUp: true,
    mode: "802.3ad",
    ports: ["enp3s0", "enp4s0"],
    method4: "DHCP",
    address4: "192.0.2.20/24",
    gateway4: "192.0.2.1",
    method6: "DHCPv6",
    address6: "2001:db8::20/64",
    mac: "00:00:5e:00:53:02",
    mtu: 1500,
  },
  {
    name: "enp3s0",
    kind: "ethernet",
    link: "1 Gbit/s",
    setUp: true,
    partOf: "bond0",
    mac: "00:00:5e:00:53:02",
    mtu: 1500,
  },
  {
    name: "enp4s0",
    kind: "ethernet",
    link: "1 Gbit/s",
    setUp: true,
    partOf: "bond0",
    mac: "00:00:5e:00:53:02",
    mtu: 1500,
  },
  {
    name: "bond0.20",
    kind: "vlan",
    link: "2 Gbit/s",
    setUp: true,
    parent: "bond0",
    vlanId: 20,
    method4: "Static",
    address4: "198.51.100.10/24",
    method6: "Off",
    mac: "00:00:5e:00:53:02",
    mtu: 1500,
  },
  {
    name: "enp5s0",
    kind: "ethernet",
    link: null,
    setUp: true,
    method4: "Static",
    method6: "Off",
    mac: "00:00:5e:00:53:05",
    mtu: 1500,
    pending: true,
  },
  {
    name: "enp6s0",
    kind: "ethernet",
    link: null,
    setUp: false,
    mac: "00:00:5e:00:53:06",
    mtu: 1500,
  },
  {
    name: "wlan0",
    kind: "wifi",
    link: null,
    setUp: false,
    mac: "00:00:5e:00:53:07",
    mtu: 1500,
  },
];

/** Virtual interfaces (containers, VPNs): counted, not drawn (network 3.2). */
export const VIRTUAL_COUNT = 4;

/** The ports with no settings that a new port or bond can use (Network.getEthernetCandidates). */
export const FREE_PORTS = [
  { name: "enp6s0", mac: "00:00:5e:00:53:06", link: "Link at 1 Gbit/s" },
  { name: "enp7s0", mac: "00:00:5e:00:53:08", link: "Link at 1 Gbit/s" },
  { name: "enp8s0", mac: "00:00:5e:00:53:09", link: "No link" },
] as const;

// ---- The firewall (Iptables.getRules; the check of network 11.5) -----------------------------------

export type RuleAction = "Accept" | "Reject" | "Drop" | "Log";

export interface Rule {
  id: string;
  action: RuleAction;
  direction: "Incoming" | "Outgoing";
  protocol: "TCP" | "UDP" | "ICMP" | "All";
  port?: string;
  /** The port's name after the number (network 11.3). */
  portName?: string;
  /** The other computer: empty is any. */
  who?: string;
  comment?: string;
}

export const RULES: readonly Rule[] = [
  {
    id: "r1",
    action: "Accept",
    direction: "Incoming",
    protocol: "TCP",
    port: "22",
    portName: "SSH",
    who: "192.0.2.0/24",
    comment: "Admin laptops",
  },
  {
    id: "r2",
    action: "Accept",
    direction: "Incoming",
    protocol: "TCP",
    port: "80",
    portName: "this page",
  },
  {
    id: "r3",
    action: "Accept",
    direction: "Incoming",
    protocol: "TCP",
    port: "445",
    portName: "SMB",
    who: "192.0.2.0/24",
  },
  {
    id: "r4",
    action: "Drop",
    direction: "Incoming",
    protocol: "UDP",
    port: "137-138",
    portName: "NetBIOS",
    comment: "Old Windows names",
  },
  {
    id: "r5",
    action: "Log",
    direction: "Incoming",
    protocol: "TCP",
    port: "873",
    portName: "rsync server",
  },
  {
    id: "r6",
    action: "Accept",
    direction: "Outgoing",
    protocol: "UDP",
    port: "53",
    portName: "DNS",
  },
];

// ---- The proxy (Network.getProxy, the passwords as whether they are set) ---------------------------

export interface Proxy {
  kind: "HTTP" | "HTTPS" | "FTP";
  on: boolean;
  host: string;
  port: string;
  user: string;
  passwordSet: boolean;
}

export const PROXY_OFF: readonly Proxy[] = [
  {
    kind: "HTTP",
    on: false,
    host: "",
    port: "8080",
    user: "",
    passwordSet: false,
  },
  {
    kind: "HTTPS",
    on: false,
    host: "",
    port: "4443",
    user: "",
    passwordSet: false,
  },
  {
    kind: "FTP",
    on: false,
    host: "",
    port: "2121",
    user: "",
    passwordSet: false,
  },
];

export const PROXY_ON: readonly Proxy[] = [
  {
    kind: "HTTP",
    on: true,
    host: "proxy.example.org",
    port: "8080",
    user: "nas",
    passwordSet: true,
  },
  {
    kind: "HTTPS",
    on: true,
    host: "proxy.example.org",
    port: "8080",
    user: "",
    passwordSet: false,
  },
  {
    kind: "FTP",
    on: false,
    host: "",
    port: "2121",
    user: "",
    passwordSet: false,
  },
];
