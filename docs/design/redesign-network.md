# Network: design spec (redesign step 5)

> **Superseded on help (2026-12-24).** Where this spec puts an explanation behind an (i), read a
> note (style guide 5.3, [help-margin.md](help-margin.md)): visible text in the page's help home,
> shown by "Show help". The (i) is retired from the interface.

Status (2026-12-13): **agreed by the owner** (section 12; journal 2026-12-13), built in slices, one
pull request each: Interfaces, an interface's page, Add an interface, General, Firewall, Proxy. The
network pages hold the interface's most destructive changes: a change that cuts this page off from the
NAS, and a firewall rule that locks the administrator out. The prototypes,
in the dev-only lab: `/ui/lab?screen=network-pictures`, `screen=network-interfaces`,
`screen=network-iface`, `screen=network-add`, `screen=network-general`, `screen=network-firewall` and
`screen=network-proxy`.

Scope: `InterfacesPage`, `InterfacePage`, `AddInterfacePage` (the five add routes), `NetworkGeneralPage`,
`FirewallPage`, `ProxyPage`, and what they compose (`InterfaceForm`, `NetworkChangeFlow`, the firewall
dialogs). No contract change and no new backend method.

**What stays.** Every rule of [phase-5-network.md](phase-5-network.md) (cited "network 0.4") stays as
built, with its build changes (network 23): which connection this page uses (0.4), the five classes of
a change (0.5), the refusals (0.8), the change flow, the watch, the recovery card and "Put back how it
was" (1.4 to 1.7), the band's check from the server's state (1.8), the firewall check (11.5), Block
everything else (11.6), the passwords that are typed again (0.6, 12.3), the removal and its Undo (10).
These are the safety logic of the slice, tested on the VM. What changes is the composition: the order
of each page, the pictures, how each page saves, and the words.

Sources: [redesign-rethink.md](redesign-rethink.md) 2.2 ("A network interface": the facts scroll away,
the consequence is a 13px line under Save), 3.11 ("A network interface": Now beside After, choice cards,
the impact at the top), 5.5 ("This browser → enp2s0 → NAS at old address / new address, with the cut
shown"); the service page pattern of [redesign-services.md](redesign-services.md) 2 (header, status,
the picture, one save bar, the (i)); the copy job's page (services 8.5: the save bar's button changes
when a change needs more than a save, and runs it in a panel over the bar); style guide 5.2, 10 and 11.0.

---

## 0. What the person needs from the network pages

| Page       | The question it answers first                                                    |
| ---------- | -------------------------------------------------------------------------------- |
| Interfaces | How is the NAS connected, at which addresses, and which port does this page use? |
| Interface  | What does this interface do now, and how is it set up?                           |
| Add        | What does the new interface get, and what does adding it do to this page?        |
| General    | What is the NAS called on the network?                                           |
| Firewall   | Does the firewall let this page in, and what do the rules let in and out?        |
| Proxy      | Does the NAS go through a proxy to reach the internet?                           |

Today the answers are tables of words and fact lists. The consequence that matters most on the whole
NAS ("will I lose this page?") is one small line under a Save button, the same size when the answer is
"this page keeps working" and when it is "this page stops working at 192.0.2.10" (rethink 2.2). The
firewall shows "The rules let this page in" in body text above an empty list. The proxy is three cards
of empty fields.

The redesign draws the network as the things it is made of, and says a dangerous change in the place
where the person presses the button:

- **The ports picture.** The NAS's network ports as sockets, the hero of the Interfaces page. A cable is
  plugged into each port that has a link. The cable of the port this page uses runs on to this browser,
  and packets travel along it. Bonds and bridges are drawn as a bracket that joins their ports. A VLAN
  is a tag on its parent's cable.
- **The path picture.** This browser, the cable, the port and the NAS at its address. It heads an
  interface's page. Before a change that moves or may cut this page off, it is drawn twice, Now and
  After, and the After cable is cut where the page will lose the NAS.
- **The firewall lanes.** Three lanes of traffic that cross the firewall to the NAS: this page, SSH and
  all other traffic. Each lane goes through, stops at the firewall, or goes through for some computers
  only. It draws the result of the firewall check (network 11.5), so it changes as rules are added,
  moved and deleted, before anything is saved.
- **One save bar per page** counts every change. Its button says what the save will do. For a change
  that moves or may cut this page off, the button is "Review the change…" and opens the change flow over
  the bar. For firewall rules that would block this page for every computer, Save is unavailable with
  the reason.

A pro gets the same pages denser: every address, MAC address and port number shows at once with its
copy button, and the classic options are one link away.

---

## 1. The pictures

Pictures stand on the page with no plate or card round them, and follow the motion rule: a state loops
while it holds, an event plays once (visual foundation 7.2 and 9). Each is JSX from props (UI-2), with
no `<style>` inside and no external asset (UI-7), `role="img"` with a label that says what it shows. The
words on the page say everything the picture shows.

### 1.1 `PortsPicture`: how the NAS is connected

```
                bond0  192.0.2.20/24               br0
          ┌───────────────────────┐         ┌──────────┐
   ┌───┐  ┌───┐  ┌───┐  ┌───┐  ┌───┐  ┌~~~┐
   │ ▀ │  │ ▀ │  │ ▀ │  │ ▀ │  │   │  │ ⌔ │
   └─┬─┘  └─┬─┘  └─┬─┘  └─┬─┘  └───┘  └───┘
     │      │      │      │
   enp2s0  enp3s0 enp4s0 enp5s0 enp6s0  wlan0
   1 Gbit/s ...                 No link  Not set up
   192.0.2.10/24
     │ ▸ ▸ ▸
   [laptop] This browser
```

- **The ports** in a row, each an RJ45 socket drawn from its edges, in the order of their names; Wi-Fi
  as an antenna. Under each: its name in mono, its speed or "No link", and the address it has now
  (IPv4, with the IPv6 address in a second line when it has a global one).
- **A link** is a plug in the socket with a short cable down from it, and the socket's light on. **No
  link** is an empty socket with its light off. **Not set up here** (a port with no settings) is the
  socket drawn in a dashed line, with "Not set up" under it.
- **This page's port** (network 0.4, Known or Probably known): its cable runs on to a laptop, "This
  browser", and packets travel along it while the page is open. That is the one loop in the picture: the
  page is using that cable now. When this page's port is not known (Name only, Not known), the laptop
  stands apart with no cable and the words "Not known which port this page uses" with the (i) that says
  why (network 0.4's sentence).
- **A bond** is a bracket under its ports with the bond's name, its mode in its standard term
  ("802.3ad") and its address on the bracket; its ports show "Port of bond0" in place of an address.
  **A bridge** is the same bracket, with its name and "Bridge". **A VLAN** is a small tag hanging on its
  parent's cable: "VLAN 20" and its address.
- **Not applied yet**: a port whose stored settings differ from what it uses now has the pending stroke
  on its socket and "Not applied yet" under it.
- **Virtual interfaces** (containers, VPNs) are not drawn; the table's footer counts them.
- At 390px the row wraps into two rows of sockets; the laptop stays under this page's port.
- Reduced motion: no packets; the cable to the laptop is drawn still.

### 1.2 `PathPicture`: one interface, and a change to it

```
   [laptop] ▫━━━━━ ▸ ▸ ━━━━━▫ [port] ━━━━━━━━ [nas]
   This browser                enp2s0           nas
                                                192.0.2.10
```

- `FlowPicture`'s cable and plugs (the services pictures), with three things: this browser, the port
  (the interface's kind: a socket, an antenna, a bond's two sockets bracketed, a VLAN's tag) and the
  NAS with its address under its name.
- **This page uses it**: packets travel from the browser to the NAS while the page is open.
- **Another interface**: the browser is replaced by "Other computers" (a screen), still, because the page
  cannot see that interface's traffic.
- **No link**: the cable to the port is drawn loose and still, "No link".
- **A change, Now and After** (the save bar's review and the change flow): two rows. Now: as above.
  After, by the class of the change (network 0.5):
  - **Moves**: the NAS carries its new address in the accent. The cable from the browser stops short of
    the port with a gap and a cross, and the old address is struck through: "This page stops working at
    192.0.2.10."
  - **May cut**: the cable is drawn in the warning stroke, dashed, with a "?" at the port: "If this
    setting is wrong, this page loses the NAS."
  - **Brief interruption**: the cable is whole; a small pause mark on it.
  - **Refused** is never drawn as an After: the change cannot be saved (2.5).

### 1.3 `FirewallLanes`: what the rules let in

```
                          ┃
   This page   :80   ━━━━━╋━━━━━ ▸ ▸ ━━━━━▶ [nas]    Let in
   SSH         :22   ━━━━━┫                          Blocked
   Other traffic     ┄┄┄┄┄╋┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄▶         Only 192.0.2.0/24
                          ┃
                       firewall
```

- Three lanes from the left to the NAS through a wall in the middle: **this page** (its web port, from
  network 0.4), **SSH** (its port, only while SSH is on), **other traffic** (what no rule names: the
  end of the list, which lets through, or Block everything else).
- **Let in for every computer**: the lane goes through and packets travel to the NAS. **Blocked for
  every computer**: the lane ends at the wall with a bar, still. **Some computers**: the lane goes
  through dashed, with who in words beside it ("Only 192.0.2.0/24", "Not 192.0.2.50"). **Cannot tell**
  (a rule with classic options decides): the lane goes through dashed with a "?".
- The lanes are the result of network 11.5's walk on the list the page shows: the stored list, or the
  draft with its changes. A change that blocks this page turns its lane as the person makes it.
- The IPv6 tab draws the same lanes for the IPv6 list.

### 1.4 The proxy cable

`FlowPicture` with three things: the NAS, the proxy (its host and port in mono) and the internet (a
globe). On: the cable runs through the proxy, and packets travel while the setting is on, as a
service's cable does. Off for all three: the NAS joins the internet straight, "Direct".

---

## 2. The pattern every network page follows

### 2.1 The header

As the service page (services 2.1): the area's icon on its plate, the title in its standard term
("Interfaces", "enp2s0", "General", "Firewall", "Proxy"), the (i) beside it with what is specific to
openmediavault; under it the status in a word or two and the one count or fact that matters; the
picture beside it at 1024px and wider, under it below that. No sentence repeats what the picture shows.

### 2.2 Words

- Standard terms (style guide 11.0): DHCP, Static, Gateway, DNS servers, Search domains, MTU,
  Wake-on-LAN, MAC address, Bond, VLAN, Bridge, 802.3ad, active-backup, balance-alb, Accept, Reject,
  Drop, Log, TCP, UDP, ICMP, Incoming, Outgoing. No gloss on them. A gloss only where the term does not
  say what a choice does: "Static (an address you choose)" is not needed; "balance-alb (spreads traffic,
  no switch support needed)" is.
- **What a change does to this page** is the one thing explained in full, at the moment it applies: in
  the save bar and the change flow, never as a line that is always in view. The words are network 0.5's
  and 1.9's, as built.
- The connection line (network 0.4) is no longer a sentence at the top of every page. The pictures draw
  it (1.1, 1.2), and its words stay for assistive technology and behind the (i) when it is not known.
- No "Read at" line, no jump links, no Refresh button in view (the pages refresh on focus, as built).

### 2.3 Settings in place

Settings are edited where they are shown (rethink 3.11): there is no "Change settings" button that opens
a form under the facts. Each setting is a settings row (foundation 11): the label and its (i) on the
left, the control sized to its content on the right. When a value differs from the one in use, the row
shows **Now** with the value in use under the control ("Now: 192.0.2.10/24"), so old and new are side by
side.

### 2.4 One save bar for the page

Every change on a network page is counted by one save bar, sticky at the foot while anything is
changed, as on a folder's, a person's and a service's page. It says the count and what changed, then
**what the change does to this page**, in the class's family (network 0.5):

| Class              | The bar says                                                                                                    | Its button                                |
| ------------------ | --------------------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| Not affected       | Nothing more                                                                                                    | "Save the change" / "Save 3 changes"      |
| Brief interruption | "This page may stop for a few seconds when the network restarts."                                               | "Save the change"                         |
| Moves              | Warning shape: "This page stops working at 192.0.2.10. The NAS will be at 192.0.2.20."                          | "Review the change…" (destructive accent) |
| May cut            | Warning shape: "If this setting is wrong, this page loses the NAS. You then need another way in to correct it." | "Review the change…" (destructive accent) |
| Refused            | Critical shape: the reason (network 0.8), and the fix when there is one                                         | "Save" unavailable                        |

- The bar also lists what the change does to other computers (network 2.3, 5.6, 11.5), at most three
  lines, then "and 2 more" that opens the rest.
- **"Review the change…"** opens the change flow (network 1.4) in a dialog. Unlike a copy job's trial
  (services 8.5), it is too long to sit over the bar: on a laptop screen the bar would cover the page. The
  dialog holds, in this order: the path picture Now and After
  (1.2); "What changes" as Now and After columns, only the rows that change; the pre-flight when other
  changes are pending (network 1.4 step 1); "Before you apply": "Copy the current settings" and the
  recovery steps behind a disclosure; the typed confirmation ("Type the new address to confirm it:
  192.0.2.20"); and "Cancel" and **"Save and apply"** in the destructive form. The run, the watch, the
  recovery card and Keep or Put back follow in the same dialog (network 1.4 step 3 to 1.7), unchanged.
- Saved without the flow: one toast, the band, the pending mark beside each changed section's heading,
  and the pending stroke in the picture. Refresh and leaving with changes ask first, as built.
- Secrets (network 0.6): a save that needs a stored password again shows its field in the bar, before
  the button, never pre-filled and cleared after the request (as a copy job's page, services 8.5).

---

## 3. Interfaces (`/network/interfaces`)

```
 [ports] Interfaces (i)
 ✓ Connected   3 ports with a link, 1 bond, 1 VLAN
 ⚠ enp5s0 has a static address but no address now.

 ┌ the ports picture (1.1), the whole column's width ───────────────────────┐

 [Add an interface ▾]
 Interface            Connection            IPv4                    IPv6
 enp2s0  This page    ✓ 1 Gbit/s            Static 192.0.2.10/24    —
 bond0   Bond 802.3ad ✓ 2 Gbit/s            DHCP 192.0.2.20/24      DHCPv6 2001:db8::20/64
   enp3s0  Port of bond0  ✓ 1 Gbit/s
   enp4s0  Port of bond0  ✓ 1 Gbit/s
 bond0.20 VLAN 20 on bond0 ✓                Static 198.51.100.10/24   Off
 wlan0   Wi-Fi        Not set up
 Also 4 virtual interfaces, used by containers or VPNs, are not shown.
 Interfaces in the classic interface
```

- **The status**: "Connected" when this page's port has a link (or, not known, when any set-up port
  has one), with the count: "3 ports with a link, 1 bond, 1 VLAN". Then network 3.2's attention lines,
  each one line in its family, worst first, with the interface's name as the link: a static address
  with no address now, set up and no link, not applied yet, this page's port not set up here (network
  P17, with "Set it up as it is now…").
- **The picture**: the ports picture (1.1) at the column's width, under the header: on this page it is
  the answer, so it is large.
- **"Add an interface"** (accent) first in the toolbar, a menu: Ethernet port, Wi-Fi, Bond, VLAN,
  Bridge. An item with nothing to choose from is unavailable with network 3.2's reason.
- **The table** (the table pattern): one row per interface, problems first, then by name; a bond's or
  bridge's ports indented under it; the whole row opens the interface's page, with the chevron at its
  end (rows and hover rules). Columns:

| Column     | Shows                                                                                                                                                               |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Interface  | The name in mono and its kind ("Ethernet", "Bond 802.3ad", "VLAN 20 on bond0", "Wi-Fi"); "This page" with the monitor icon when it is this page's; the pending mark |
| Connection | `StatusLabel`: "1 Gbit/s" (OK), "No link" (warning when set up, neutral when not), "Not set up" (neutral)                                                           |
| IPv4       | The method in its term (DHCP, Static, Off) and the address in use with its prefix, with its copy button                                                             |
| IPv6       | As IPv4 (Auto, DHCPv6, Static, Off); a link-local address is shown with "(link-local)" only when it has no other                                                    |
| MAC        | The MAC address in mono                                                                                                                                             |

- Under 40rem the table stacks (style guide 5.2), the name and connection on the first line.
- The footer counts virtual interfaces and holds the classic link. "Traffic charts are in the classic
  interface." goes: the dashboard's live network chart is the traffic view.

---

## 4. An interface's page (`/network/interfaces/$iface`)

```
 Interfaces
 [port] enp2s0  Ethernet (i)                        [laptop]▫━━ ▸ ━━▫[port]━━[nas]
 ✓ Connected at 1 Gbit/s   This page uses it                         192.0.2.10
 IPv4 192.0.2.10/24 ⧉   Gateway 192.0.2.1 ⧉   IPv6 fe80::…/64 ⧉   MAC 00:00:5e:00:53:01 ⧉   MTU 1500

 IPv4      [ DHCP ] [● Static ] [ Off ]
           Address [192.0.2.10   ] / [24]   Gateway [192.0.2.1    ]
 IPv6      Off.                                                         Change
 DNS       192.0.2.1                                                     Change
 ▸ More options  MTU, Wake-on-LAN, MAC address, route metric, comment

 [led] Blink its LED to find the port.                                  Blink its LED…
 ──────────────────────────────────────────────────────────────────────────────
 [trash] Remove the settings of enp2s0
         This page uses enp2s0. Removing its settings would cut this page off.
```

- **The header**: the kind's icon, the name in mono and the kind; the (i) with network 4.2's sentence for
  this page's interface. The status: "Connected at 1 Gbit/s" (OK), "No link" or "Not set up"; "This page
  uses it" with the monitor icon when so. The picture (1.2) beside it.
- **Now**: one line of labelled values under the status, each with its copy button: IPv4 with prefix,
  Gateway, IPv6 with prefix, MAC address, MTU; for a bond, its ports as links with their link; for a
  VLAN, its parent and ID. This is the fact list of today, made one line, so it stays in view while the
  settings change under it.
- **Settings** (2.3), in the order a person changes them:
  - **IPv4**: three choice cards, DHCP, Static, Off, each with its icon (a router, a pin, a stroke).
    Static opens Address, Prefix (`24`, `/24` or `255.255.255.0`) and Gateway in one row, sized to an
    address; changing from DHCP to Static fills them with the address, prefix and gateway in use
    (rethink 3.11). The network it makes is shown under the row ("192.0.2.0/24, 254 addresses"). Off on
    this page's family is refused in place, under the cards (network 5.5).
  - **IPv6**: a statement row ("Off.", "Auto.", "DHCPv6.", "Static 2001:db8::10/64.") with "Change", which
    opens the same choice cards with four choices.
  - **DNS**: a statement row with the servers ("From DHCP." when empty with an automatic method), and
    the search domains; "Change" opens the two fields.
  - **More options** (a disclosure, its label naming what it holds and how many are set): MTU (Standard,
    9000, or another size), Wake-on-LAN (a switch), MAC address (to use a different one), Route metric
    (only with a static address and a gateway), Comment.
  - **Wi-Fi** adds SSID, Security, Band and Hidden network before IPv4; **a bond** its ports, mode and
    primary port; **a VLAN** its parent and ID; **a bridge** its ports (network 6 to 9).
- **One save bar** (2.4). Every refusal and check of network 5.3 to 5.6 stays, under its field.
- **Blink its LED** (network ports only): a row with the LED glyph and "Blink its LED…", which opens
  network 4.4's dialog unchanged.
- **Remove its settings**: the row form after the divider, as a copy job's Delete (services 8.7): the
  trash icon, "Remove the settings of enp2s0", network 10.2's first sentence, and "Remove settings…"; or
  network 10.1's refusal in its place, with no button. The dialog is network 10.2's, with the path
  picture in it: the port's cable unplugged, its address struck through.
- **Not set up here** (network 4.2, 5): in place of the settings, "enp6s0 has no settings, so it gets no
  address." and **"Set up this port"** (accent), which opens the settings in place with DHCP chosen.
  This page's port not set up here: network P17's sentence and "Set it up as it is now", which fills
  Static with the address in use.
- **Part of a bond or bridge**: "enp3s0 is a port of bond0. Its settings are the bond's." with the link;
  no settings.

---

## 5. Add an interface (`/network/interfaces/add/{port,wifi,bond,vlan,bridge}`)

The form pattern as Add storage and Add a shared folder built it: the questions on the left, the rail on
the right with the picture (live) and the summary, the action bar last.

| Kind     | Questions, in order                                                                                                                                                                                                                                                                                                       |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Ethernet | **Port**: the free ports as choice rows, each with its MAC address and link ("Link at 1 Gbit/s", "No link"); then **IPv4**, **IPv6**, **DNS** as on an interface's page                                                                                                                                                   |
| Wi-Fi    | **Device**; **Network**: SSID, Security, Password, Band, Hidden network; then the address questions                                                                                                                                                                                                                       |
| Bond     | **Ports**: the free ports as check rows; **Mode**: three choice cards, active-backup (one port at a time, no switch support needed), 802.3ad (needs a switch that supports LACP), balance-alb (spreads traffic, no switch support needed); **Primary port** for active-backup and balance-alb; then the address questions |
| VLAN     | **Parent**: interfaces with settings as choice rows; **VLAN ID** (1 to 4094); then the address questions                                                                                                                                                                                                                  |
| Bridge   | **Ports**: interfaces with no settings as check rows; then the address questions                                                                                                                                                                                                                                          |

- Defaults as built: DHCP for IPv4, Off for IPv6, Standard MTU. More options as on an interface's page.
- **The rail**: the ports picture (1.1) of the NAS with the new interface drawn as it will be (the chosen
  ports bracketed for a bond, the tag for a VLAN), in the pending stroke; under it the summary: the
  interface's name ("bond1", the next free name), what it gets ("DHCP for IPv4, IPv6 off"), what it does
  to this page in its class's words (almost always "This page may stop for a few seconds when the
  network restarts."), and what it takes from other interfaces ("enp3s0 and enp4s0 become ports of
  bond1 and lose their own settings.").
- **The action bar**: "Add bond1" (accent) and "Cancel". A new interface on this page's port is refused
  (network 0.5), so the flow is never needed here; when the page's interface is not known, it is May cut
  and "Add bond1" becomes "Review the change…" with the flow in the rail.

---

## 6. General (`/network/general`)

```
 [globe] General (i)
 nas.example.org
 Found as  nas ⧉   nas.local ⧉   \\nas ⧉   smb://nas ⧉

 Hostname  [nas            ] (i)
 Domain    [example.org    ] (i)
```

- **The answer** is the name itself, at the answer size in mono: the hostname and, with a domain, its
  domain after it in the secondary ink. Under it, **Found as**: each name other computers use, with its
  copy button (network 2.2's "Other computers find this NAS as …" made values).
- **Settings**: Hostname and Domain as settings rows, each 24 characters wide, with network 2.2's hints
  and 2.6's errors behind the (i) and under the field.
- **The save bar** (2.4) lists network 2.3's effects of a new name: SMB and NFS clients, bookmarks, the
  certificate, the router, the 15-character name; at most three, then "and 2 more". When the page was
  opened by the old name the change **Moves** this page, and the button is "Review the change…" with
  the typed new name.

---

## 7. Firewall (`/network/firewall`)

```
 [shield] Firewall (i)                                          This page :80 ━━╋━━ ▸ ━▶ [nas]
 ✓ This page is let in.   6 rules for IPv4, none for IPv6.      SSH       :22 ━━┫
 Traffic that no rule matches is accepted.                      Other traffic ━━╋━━━━━━▶

 [ IPv4 | IPv6 ]
 [Add a rule]  Block everything else…
  #  Action   Direction  Protocol  Port          Source / destination      Comment
  1  Accept   Incoming   TCP       22 (SSH)      192.0.2.0/24             Admin laptops    ⋯
  2  Accept   Incoming   TCP       80 (this page) Any                                   ⋯
  3  Drop     Incoming   UDP       137-138        Any                      Old NetBIOS      ⋯
```

- **The status**: network 11.5's result for this page, as a status: "This page is let in." (OK), "This
  page is let in for some computers only." (warning, with who), "Rule 4 has options this page cannot
  read." (warning). Then the count for both lists and what happens to traffic no rule matches ("is
  accepted", or "is dropped" when the list ends with Block everything else).
- **The picture**: the firewall lanes (1.3), beside the status.
- **IPv4 and IPv6** as a segmented control above the toolbar; the page state, as built.
- **The rules** in their order. The number is the position, the one place a number is the content. The
  action is its standard term with a neutral icon of its own shape (Accept, Reject, Drop, Log); a rule
  is a setting, so it is never green or red (network 11.3). Ports are named after the number ("22
  (SSH)", "80 (this page)"). The row's menu: Edit…, Move up, Move down, Delete. Under 40rem it stacks.
- **Every change goes into one draft**, counted by the save bar (2.4), in place of today's dialogs that
  write at once:
  - **Add a rule** (accent) and **Edit…** open network 11.4's dialog. Its button is "Add to the list" or
    "Change the rule": the rule goes into the draft as a new or changed row, with the changed mark.
  - **Move up**, **Move down**: the row moves in the draft, with the changed mark.
  - **Delete**: the row stays in place, struck through, with "Undo" in its row, until it is saved.
  - **Block everything else…**: network 11.6's dialog adds its three rules to the draft.
- **The check runs on the draft** as it changes: the lanes and the status show what the draft would do.
  The save bar takes the class: Not affected ("Save 2 changes"); May cut ("These rules let only
  192.0.2.0/24 open this page. This page cannot tell whether this browser is one of them." and "Review
  the change…", with "Type firewall to confirm"); Refused ("These rules would block this page for every
  computer, this one too." and Save unavailable), with **"Allow this page first"** when the connection
  is Known (network 11.6's fix: it adds the Accept rule for this page's port and network at the top of
  the draft). SSH blocked for every computer is a line in the bar, never a refusal.
- **Saving** writes the whole list once (`setRules`, as a change already does), after network 11.7's
  re-read. Toast, band and pending mark as 2.4.
- Empty: the lanes drawn all let in, "No rules. Every computer that can reach the NAS can use all its
  services." and "Add a rule" (accent).

---

## 8. Proxy (`/network/proxy`)

```
 [proxy] Proxy (i)                                [nas] ━━ ▸ ━━ [proxy] ━━ ▸ ━━ [globe]
 ✓ On for HTTP and HTTPS                                       proxy.example.org:8080
 The NAS reaches the internet through proxy.example.org.

 HTTP    [●━] On    Host [proxy.example.org  ]  Port [8080 ]  User [backup   ]  Password: set
 HTTPS   [●━] On    Host [proxy.example.org  ]  Port [8080 ]  User [         ]
 FTP     [━○] Off
```

- **The status**: "On for HTTP and HTTPS" or "Off. The NAS reaches the internet directly." The (i) holds
  network 12.2's sentence (updates and command-line programs use it; this page does not go through it).
- **The picture**: the proxy cable (1.4).
- **Three rows**, HTTP, HTTPS and FTP, each one settings row: the switch, then its Host, Port and User
  fields in one line, sized to their content, shown only while it is on. "Password: set" or nothing.
- **The save bar** (2.4): Not affected. Because OMV needs the stored passwords on every save (network
  0.6, 12.3), the bar shows a password field for each proxy with a stored password, "Type the HTTP
  proxy password again", with "Remove it" beside it, and Save is unavailable until each is typed or
  removed.

---

## 9. Navigation

The Network group's items keep their names and routes, ordered by how often a home NAS needs each:
**Interfaces**, General, Firewall, Proxy. The command palette finds each by its name and by "hostname",
"IP address", "DNS", "iptables".

---

## 10. States the prototypes show

- **Pictures**: the ports picture with one port; with a bond, a VLAN, a port with no link, Wi-Fi not set
  up; this page's port not known; a port not applied yet; at 390px. The path picture: this page, another
  interface, no link, Now and After for Moves, May cut and Brief interruption. The firewall lanes: all
  let in, SSH blocked, this page for some computers, this page blocked, block everything else.
- **Interfaces**: one port; several ports with a bond and a VLAN; attention lines; this page's port not
  known; loading.
- **An interface's page**: this page's port; a static address changed (Moves) in the save bar; the review
  panel; DHCP to Static prefilled; IPv4 Off refused; another port with a brief interruption; a bond; not
  set up here; the remove dialog.
- **Add an interface**: an Ethernet port; a bond with two ports.
- **General**: the name; the name changed, its effects in the bar, Moves and the review panel.
- **Firewall**: rules that let this page in; a rule added in the draft (May cut); a rule that blocks this
  page (Refused, with "Allow this page first"); a rule deleted in the draft; no rules; IPv6.
- **Proxy**: off; on with a stored password; changed, with the password field in the bar.

All at 1280 and 390, dark and light.

---

## 11. What the build changes besides the composition

- `PortsPicture`, `PathPicture` and `FirewallLanes` move into the library with stories and the axe check.
  `FlowPicture` gains a cut join (1.2) and a still, dashed join (1.2, 1.3).
- The network pages use the service pages' save bar (`ServiceSaveBar`), which gains the class line, the
  "Review the change…" button and the panel that hosts `NetworkChangeFlow`.
- The firewall page's dialogs stop writing: they change the draft. `firewallEdits` already builds whole
  lists for `setRules`; the draft is that list held in the page.
- `InterfaceForm` becomes the settings in place; its checks, the class while typing and the refusals
  (network 5.3 to 5.5) are kept as they are.
- The network browser tests (`e2e/network.spec.ts`, the keyboard journeys) and `e2e/vm/` follow the new
  pages. The change flow's tests stay as they are: its steps do not change.

---

## 12. For the owner to agree

1. **One save bar per network page**, as on the folder, person and service pages (2.4). It replaces the
   General and Proxy forms' Save, the interface form's Save and Cancel, and the firewall dialogs that
   write at once.
2. **A change that can cut this page off says so in the save bar, and its button is "Review the
   change…"** (2.4). That opens the change flow in a dialog: the path picture Now and After with the cut
   drawn, the values Now and After, Copy the current settings, the recovery steps, the typed
   confirmation and "Save and apply". The flow's steps, the watch and the recovery card do not change.
3. **Firewall rules are changed in a draft and saved together** (7). The check runs on the draft as it
   changes, so the lanes and the save bar show at once when a rule would lock this page out. A list that
   blocks this page for every computer cannot be saved; one that may block it goes through the flow with
   "Type firewall to confirm".
4. **Interface settings are edited in place**, with the value in use as "Now" beside each changed value
   (2.3, 4). DHCP to Static fills in the address in use.
5. **The pictures** (1): the ports as sockets with their cables, this page's cable running to this
   browser; one interface as the path from this browser to the NAS, cut where a change will lose it; the
   firewall as three lanes; the proxy as a cable through it.
6. **Interfaces moves to the top of the Network menu** (9). Names and routes do not change.
7. **The proxy passwords are typed again in the save bar** (8), because OMV needs them on every save.
