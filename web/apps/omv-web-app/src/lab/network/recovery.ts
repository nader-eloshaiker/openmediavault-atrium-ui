// SPDX-License-Identifier: GPL-3.0-or-later
// The recovery steps (network 1.6) as the review lists them, read before anything happens. Plain
// strings: the review sets the commands in code.
export interface RecoveryStep {
  text: string;
  /** A command or an address, set in code after the text. */
  code?: string;
  after?: string;
}

const CONSOLE: RecoveryStep = {
  text: "If nothing else works, connect a screen and keyboard to the NAS, sign in as root, type",
  code: "omv-firstaid",
  after: "and choose Configure network interface.",
};

export const RECOVERY_MOVED: readonly RecoveryStep[] = [
  { text: "Wait two minutes, then try again." },
  {
    text: "Open the NAS at its new address:",
    code: "http://192.0.2.20/ui/",
    after: "This computer must be on the same network as the new address.",
  },
  CONSOLE,
];

export const RECOVERY_UNKNOWN: readonly RecoveryStep[] = [
  { text: "Wait two minutes, then try again." },
  {
    text: "Find the NAS's address in your router's list of connected devices, under the name nas. On most computers you can also try",
    code: "http://nas.local/ui/",
  },
  CONSOLE,
];

export const RECOVERY_FIREWALL: readonly RecoveryStep[] = [
  {
    text: "Use a computer on 192.0.2.0/24, which the rules still let in, and change the rules.",
  },
  {
    text: "If nothing else works, connect a screen and keyboard to the NAS, sign in as root and type",
    code: "/etc/iptables/openmediavault-firewall.sh stop",
    after: "Then open this page and change the rules.",
  },
];
