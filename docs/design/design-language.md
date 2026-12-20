# Design language: Graphite, Lagoon and Volt

The look and feel of the interface since 2026-12-20: its palette, its type, its icons and its
navigation, and the cues it never uses. The tokens and the code cite it as "design language N",
where N is a section of this document.

- Token values: [`design/tokens.css`](../../design/tokens.css), the only place a colour, size,
  duration or easing is declared. This document gives the roles and the reasons; it quotes a value
  only to explain a decision.
- Every contrast and distance number here is the output of `node tools/colour-audit.mjs`, run on
  the tokens of 2026-12-20. When a token changes, rerun it and update the numbers in the same change.
- The specimen sheet: [`design/preview.html`](../../design/preview.html).

---

## 0. What this is and what it overrides

Upstream openmediavault 8 moved its stock web interface to Angular Material 3 ("Upgrade Angular and
migrate to Material 3 (#2359)", then "Make the dark theme neutral palettes bluer"). Its new theme
used the same things this interface was built on: OMV's sky blue, blue-metal greys, a cobalt, Inter
and Roboto Mono, and a sidebar with groups that fold. The two interfaces looked alike. The owner
(2026-12-20): "I don't want one to resemble the other." This document is the answer.

- **It wins over the [visual foundation](visual-foundation.md) and the [style guide](style-guide.md)**
  where they disagree about the palette, the type, the icons and the navigation. Both documents were
  updated to agree with it; where an older passage still says Sky, Cobalt, slate, navy, Inter, Roboto
  Mono or a folding sidebar, this document is right and the passage is history.
- **What it does not change**: status semantics, the pending loop, the fill / label / stroke split,
  the contrast bar, space and density, radii, elevation, motion tokens, page composition, copy rules
  and every rule of style guide 10. Those stay in the foundation and the style guide.
- **The `UI-*` rules in [05-security.md](../05-security.md) win over all three.** Nothing here
  loosens the Content Security Policy: the fonts are bundled, the drawings are React components, and
  no style is injected.
- "Sky" is still the name of the layout direction the owner chose on 2026-11-24 (foundation 14):
  its cards, radii, space and plain-words headline stay. Its colours do not.

## 1. Identity

**Graphite, Lagoon and Volt: an engineered instrument, the front panel of a NAS.** Graphite grounds
with light from above, near-neutral and only just cool. One blue-green interaction hue, Lagoon, for
the brand, links, selection and live data. One lime accent, Volt, that says "do this" and nothing
else, the brightest thing on a healthy screen. Type with the character of an engineered tool, IBM
Plex. A dark navigation rail that looks like a device's panel, with drawings of the things each area
looks after. To an OMV owner it is familiar: cool and technical, one interaction hue on the blue
side, OMV's own status colours and the pending gold banner. It is noticeably its own: no sky blue,
no blue-metal grey, no grey buttons, no Material icons, no folding sidebar.

## 2. Not upstream, not generated

### 2.1 Not upstream

Upstream values are from the OMV 8 Material 3 theme; the hue and lightness are OKLCH, measured with
`node tools/colour-audit.mjs measure`.

| Part       | Upstream OMV 8                                                                  | Here                                                                                                                     |
| ---------- | ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Brand      | Sky blue `#5dacdf` (0.715, hue 239)                                             | Lagoon, `brand-400` `#0ab8c7` (0.715, hue 205): the same lightness, 34 degrees round toward green                        |
| Neutrals   | Blue-metal greys, `#e8edf0` light (hue 234), `#212b37` dark (chroma 0.026, 253) | Graphite, hue 210 at chroma 0.002 to 0.014: grey, not blue metal                                                         |
| Buttons    | Primary iron grey RAL 7011 `#555d61`, white words                               | The primary is the Volt fill with Lagoon's near-black ink; other buttons are neutral outlines or plain                   |
| Selection  | Secondary steel blue `#5a6c78`                                                  | A Lagoon tint behind the selected row; a filled Lagoon segment; in the navigation, a filled thumb in the area's fill (6) |
| Accent     | Tertiary yellow `#f8d400`; a cobalt `#0054aa`                                   | Volt, a lime at hue 124. Yellow is not an accent here: the gold `#ffcd47` means pending configuration and nothing else   |
| Error      | `#ff3b30`                                                                       | Critical `#d01d21`, a status with its word; destructive is a form (style guide 3.6)                                      |
| Type       | Inter and Roboto Mono                                                           | IBM Plex Sans and IBM Plex Mono (4)                                                                                      |
| Icons      | Material icons                                                                  | The rail's own drawings with square ends (5); the custom object icons; lucide only for small interface glyphs            |
| Navigation | A Material sidebar with expandable groups                                       | A dark rail of areas beside an index of one area's pages, with no folding (6)                                            |

The test for any change: **would it pass for the stock OMV 8 interface?** If yes, it is a defect.

### 2.2 Not generated

The owner's twenty habits of generated design (style guide 10, 2026-11-25) are banned everywhere:

1. arrows or chevrons on every button and text link;
2. little dots or other separators between words;
3. overused eyebrows (small uppercase, letter-spaced labels);
4. cream, beige or paper grounds;
5. one italic word in the headline;
6. sparkle, wand or "AI" icons;
7. everything in a card;
8. the word "quiet";
9. numbered sections in the interface;
10. pulsing green dots, anything that pulses, breathes or blinks;
11. blurry glows behind the hero;
12. Instrument Serif or another fashionable display face;
13. coloured left borders;
14. three icon cards in a row;
15. pills above the headline;
16. the word "real";
17. made-up stats;
18. two-word sentences;
19. sections fading in on scroll;
20. dithering, noise and grain.

This language adds (2026-12-20; the owner named violet, the rest follows from the same request):

- **violet, indigo or purple anywhere**: not as the accent, a gradient, an area or chart emphasis.
  It is the signature of generated design. No chart series sits between blue 258 and magenta 345;
- a blue-to-purple gradient, or any gradient of more than one hue;
- glass, frosted blur and glow halos (one owner-approved exception, 2026-12-20: a control that is
  on is lit a little past its edge, tight and in Lagoon: the chosen item of a group selector,
  `shadow-selected`; a switch, ticked box or chosen radio, `shadow-selected-mark`);
- gradient text;
- mesh or blob backgrounds;
- the default kit look: Inter, lucide everywhere, slate-500 text and rounded-xl cards with ring
  offsets;
- emoji in headings;
- bento grids for their own sake;
- hype copy: "unlock", "supercharge", "seamless", "effortless".

Numbered sections are fine in a design document like this one; the ban is about the interface.

The second test: **would it pass for a generated page?** If yes, it is a defect too.

## 3. Colour

### 3.1 The roles

Every colour has one place in the scheme and one job. The scheme is stated at the top of the
primitives in `tokens.css`; OKLCH hue in brackets.

| Role                    | Hue                                    | Its one job                                                                                                                                                               | Never                                                            |
| ----------------------- | -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| **Graphite**            | 210, chroma 0.002 to 0.014             | Every ground, line and word that is not a signal, in both themes; the navigation rail                                                                                     | A second neutral temperature; a blue grey with chroma of its own |
| **Lagoon** (`brand-*`)  | 205                                    | "You can interact with this", and identity: links, selection, checked controls, the focus ring, the mark, the health ring, the live trace, usage and the map path         | The primary action; a surface or a bar; a status; a glow         |
| **Volt** (`volt-*`)     | 124                                    | "Do this": the primary button of a region, the next step on an item that needs the person, the current step, the first-steps progress, an empty state's create            | See 3.2                                                          |
| **Status**              | OK 151, warning 62, critical 27        | The state of a monitored thing, always with its word or icon                                                                                                              | Emphasis, decoration, a button                                   |
| **Pending**             | 87, gold, inked in Lagoon's near-black | Configuration saved but not applied                                                                                                                                       | Warning; an accent; a highlight                                  |
| **Areas**               | 170 to 258                             | Where the reader is: storage jade 170, services sea 188, the brand's Lagoon 205 (dashboard, diagnostics), network azure 232, users and account denim 258, system graphite | A state; a control; the only sign of anything; violet or indigo  |
| **Series**              | 258, 178, 345, 250                     | Telling chart series apart: blue, sea, magenta, and ink (light) / ice (dark) at the ends of the ladder                                                                    | A state, Lagoon, Volt or the gold                                |
| **Ink on a light fill** | 205                                    | Lagoon's near-black, `brand-950`: on Volt, on the gold, on the OK fill, on the dark checked mark                                                                          | A new hue as ink                                                 |

- **Attention sits on the warm side, opposite Lagoon.** Lagoon's complement is about 25: critical
  (27) sits on it, warning (62) and pending (87) beside it. Their lightness falls with hue, gold
  lightest and red darkest, which keeps them apart under colour-vision deficiency.
- **The status hues and the gold did not change.** Warning is still OMV's own orange `#f78f00`. That
  is the familiar part: an OMV owner reads the states and the pending band as before.
- **Graphite reads as grey.** The audit's `neutrals` section: median hue 211, no step off-hue. Upstream
  dark neutral `#212b37` has chroma 0.026 at hue 253; graphite at the same depth is 0.014.

### 3.2 Volt, the accent

Volt is a lime at hue 124, fill `volt-300` (OKLCH 0.90 0.20): the lightest, most saturated colour on
a healthy screen, and the only lime. It is chosen because no NAS console and no generated kit uses
it, because it reads at once as "go" without being a state, and because it is not violet.

- **Only a fill.** Volt is a button with a verb, a filled step, a filled arc. Words and icons on it
  are ink, `brand-950`: 13.17:1 on the fill, 11.60:1 on the hover step in light.
- **In light, no lime words.** A lime word on white is unreadable, and a darkened lime goes olive
  and reads as OK's green. So in light accent words are ink on the Volt wash (14.23 to 15.22:1), and
  the edge of the fill is its own shadow, `volt-800` (`action-stroke`, 5.41 to 6.32:1 on the four
  grounds). The fill alone is only 1.11 to 1.29:1 on a light ground; the edge carries it.
- **In dark, the fill is its own edge**, 11.35 to 14.60:1 on the four grounds, and accent words take
  the fill colour (`action-label`, the same range). They are not APCA advisory.
- **One filled per region, at most three accent elements in a viewport**, about 2% of it by area.
- **Never** a status, pending, selection, a link, the focus ring, a hover, a heading, a chart series
  or decoration. **It never pulses.**
- **Told apart by form, not hue.** Volt sits near OK and near the gold. `distinct` flags both pairs
  "relies on word/icon", in both themes:

  | Pair (fills)     | Normal | Deuteranopia | Protanopia | Tritanopia | Grey dL |
  | ---------------- | ------ | ------------ | ---------- | ---------- | ------- |
  | action / ok      | 10.8   | 11.0         | 9.5        | 11.0       | 6.1     |
  | action / pending | 12.2   | 2.7          | 7.6        | 11.9       | 3.0     |

  In light, accent words and pending words are the same ink (0.0 apart). That is the honest
  reading, and the form rule is the answer: Volt is only a button with a verb, a filled step or the
  first-steps arc; OK is an icon with its word; pending is the gold band or a labelled chip with the
  pending icon. None of them is ever a bare dot or a bare line beside another.

- **Against Lagoon, Volt stands apart** in every view: the fills are 42.4 apart under normal vision
  in light and 28.6 in dark, never under 36.8 / 19.8 in a simulated view. The old Cobalt and sky blue
  shared their lightness in light and were 8.6 apart; that open question (foundation 3.6) is closed.

### 3.3 Lagoon

Lagoon is the base: one hue in eleven lightness steps. It is a state of a control, never a call to
act.

- **Light**: links and Lagoon words take a deep step (6.16 to 7.20:1 on the four grounds); checked
  marks and the focus ring a middle step (4.36 to 5.09:1), with white on the mark (5.09:1).
- **Dark**: links take a light step (8.15 to 10.48:1); the checked mark is the 400 step with the
  near-black on it (7.06:1).
- **The selected tint** is Lagoon at 9% (light) and 14% (dark); its words clear 6.37 and 7.69:1 on
  a card.
- **No large Lagoon fill.** Nothing is painted Lagoon as a surface; there is no Lagoon bar, glow or
  "live" dot.

### 3.4 Dark is derived, not inverted

Every semantic role has its own dark value. Grounds are deep graphite, stepping up in lightness;
words and marks go lighter and less saturated; Volt keeps one fill and one button in both themes.
The navigation rail is a piece of the dark theme in both themes (6). The text tiers on the four
grounds: body 14.95 to 17.47:1 light and 12.58 to 16.17:1 dark; secondary 6.37 to 7.44 and 7.13 to
9.16:1; captions 5.22 to 6.09 and 4.68 to 6.02:1.

### 3.5 What the audit says

`node tools/colour-audit.mjs` on 2026-12-20: **732 required pairs, 0 failed**, both themes. 45 text
pairs pass 4.5:1 but sit under APCA Lc 60; all are captions, secondary text, labels or the
terminal's timestamps (style guide 3.8 and 3.11). Under simulated
colour-vision deficiency the weakest chart pair is the trace against `series-3`, 4.5 under
deuteranopia in light; in dark it is `series-2` against `series-4`, 5.5 under protanopia. The old
set's weakest was 8.2. Charts label lines directly and give each its own dash (style guide 3.9);
that rule carries them, and a chart never relies on series colour alone.

## 4. Type

**IBM Plex Sans** (the variable build) for everything; **IBM Plex Mono** (400, 500, 600) for device
names, paths, addresses, identifiers and compact readouts. Both are bundled from Fontsource; no font
is fetched from a host (UI-7).

Why Plex:

- **It is not upstream's pair.** OMV 8 uses Inter and Roboto Mono, the pair this interface had.
  Type is a large part of how an interface looks like itself.
- **Characters that never blur.** Plex Sans draws a capital I with slabs, a lowercase l with a tail
  and a 1 with a flag, so `sda1`, `sdl` and `Il1` stay apart; Plex Mono marks its zero. A NAS
  interface is full of such names.
- **An engineered character.** Plex is a grotesque with the plain, exact forms of an instrument's
  panel, which is the identity (1). It is not a fashionable display face (2.2).
- **Coverage**, for the translations: Plex Sans has Latin, Cyrillic, Greek and Vietnamese;
  Plex Mono has Latin, Cyrillic and Vietnamese (identifiers are Latin).

The scale does not change: the seven named steps and the plain steps are in `tokens.css` and
foundation 4. Inter's `cv11` and `font-optical-sizing` are gone; `--font-features` is `normal`.

- **Tabular figures where numbers align or update** (`tabular-nums`): sizes, counts, percentages,
  temperatures, times, live readouts. Not global, so prose and labels keep Plex's own figures.
- Sentence case, no uppercase labels, no letter-spacing, no italics for emphasis (2.2).

## 5. Icons

Three kinds, each for its own job:

1. **The rail's area drawings** (`NavIcon`, in `react-ui-components`, `nav-rail/nav-icons.tsx`):
   new and drawn for this interface.
2. **The custom object icons** (`Icon`, `IconPlate`, `IconBadge`; style guide 4.4) for domain objects
   and the actions on them: disks, file systems, shares, people, each service.
3. **lucide** for small interface glyphs only: a disclosure's chevron, copy, close, the external
   mark. Never for an area, a domain object or decoration.

**The drawing rules of the rail set** (the style of a silkscreen on a device panel):

- A 24 grid, a 1.5 stroke, **square ends and mitred corners**, small radii. In the rail they are
  28px (24px in the compact density).
- One closed plane (`data-part="plane"`); the outline in `currentColor`. Where the reader is not, the
  plane is a Lagoon tint (`nav-plane`), the palette's splash; on the current area it takes the
  area's fill.
- **One LED** (`data-part="led"`): one small part of each drawing (the gauge's pivot, a bay's
  light, a socket's link light, a lit fader knob). It is drawn as an outline and lights in Volt only
  where the reader is: the current rail item and the index's masthead (owner, 2026-12-20). This is
  the one place the accent enters a drawing; it says "you are here" once in the rail and once over
  the list.
- Each draws the thing the area looks after, as it looks on a NAS:

  | Area        | Drawing                     |
  | ----------- | --------------------------- |
  | Dashboard   | A gauge on a panel          |
  | System      | Faders                      |
  | Network     | An RJ45 socket              |
  | Storage     | Drive bays                  |
  | Services    | A folder that serves        |
  | Users       | Two people                  |
  | Diagnostics | A scope screen with a trace |
  | Account     | An ID badge                 |
  | Add-ons     | A cartridge                 |

- **Never the stock pictograms**: a grid of four squares, a puzzle piece, a sparkle, a CPU chip, a
  gear for "settings". If a generated kit would pick it, draw the object instead.

**The product mark** is two drive caddies in Lagoon on a dark graphite tile, with square ends. It is
not the openmediavault logo (style guide, introduction).

## 6. Navigation

### 6.1 Rail and index

The navigation is a **rail** of the areas beside an **index** of one area's pages, both in one
`nav` (`RailNav`, `NavRail`, `NavRailItem`, `NavIndex`, `NavIndexItem` in
`react-ui-components/src/components/nav-rail/`; the app composes them in `MainNav`). It replaces the
folding sidebar.

- **The rail is the NAS's front panel**: a rounded panel in dark graphite in both themes. It carries
  the `dark` class, so its tokens take their dark values; on the light page it is a dark panel, and
  in the dark theme it stands one step off the page as a raised panel.
- **Each area is a tile**: its drawing over its name (12px label). The order: Dashboard, System,
  Network, Storage, Services, Users, Diagnostics, Account, and Add-ons at the foot, below a gap. An
  area with one page is a link.
- **The index** lists one area's pages under its **masthead**: the area's drawing at 56px (a 0.85
  line, near the rail's weight) over the area's name in the area's title ink. No folding
  groups: one press to an area, one press to a page. A page that exists only in the classic
  interface stays listed, in the secondary ink, with "Classic" and the external mark (on the current row, the row's ink).
- **Which area the index shows**: the area of the current page. A press on another area's tile lists
  that area's pages instead, until the reader follows a link.
- **The dashboard has no index**, so its page takes the width.

### 6.2 Where the reader is

- **A filled thumb, inset with a gap**, in the area's fill, sits under the current tile in the rail
  and under the current page in the index (owner, 2026-12-19: selection is filled, inset and moves).
- **It slides** to its new place when the place changes, on `duration-base` and `ease-standard`.
  It is the same mechanism as the segmented choice (`useSegmentThumb`).
- The current tile's drawing takes the area's ink; its words take the body ink at semibold. The current page's words in the index take the area's title ink at semibold, which clears 4.5:1 on the thumb (the plain area ink does not in light).
- Colour appears only where the reader is. Every other tile and page is neutral; hover is the
  neutral `muted-strong` step.

### 6.3 Accessibility

- **One `nav` landmark, named "Main navigation".** The rail and the index are inside it.
- **A tile that shows pages is a disclosure button**: `aria-expanded`, and `aria-controls` naming the
  index while it lists that area. The index is a `group` labelled by its heading.
- **`aria-current="page"`** on the current page's link (and on a one-page area's tile);
  `aria-current="true"` on the current area's button. The current place has a non-colour cue too:
  the thumb and a heavier weight.
- A classic-only page says so to assistive technology in its name.
- Targets are at least 24 by 24 in both densities (WCAG 2.5.8).

### 6.4 Phone and motion

- **Under 1024px** the same rail and index sit in the drawer. The drawer always shows an index, also
  on the dashboard (the first area's), so the panel is never bare. Following a link closes it.
- **The index's arrival plays inside its own column** (owner, 2026-12-20: a slide from the rail's
  side ended before the eye reached it). The masthead's lines draw, its plane fills, its LED lights
  on the settle curve; the name and then each page drop 4px into place, about 30ms apart. About half
  a second, once per area switch, nothing loops (`css-ui-style/src/nav.css`).
- **Reduced motion**: the thumb lands at once and the arrival is not played.

## 7. Practices taken from well-made products

Each practice names the products it is learnt from and the rule it becomes here. These are
observations of those products' design, not claims about them.

| Practice                                               | Learnt from                                      | The rule here                                                                                  |
| ------------------------------------------------------ | ------------------------------------------------ | ---------------------------------------------------------------------------------------------- |
| One signal colour on a monochrome stage                | Teenage Engineering, Nothing; Linear's restraint | Volt (3.2): one lime fill per region on graphite, never a decoration                           |
| Drawn objects, not stock pictograms                    | Apple's product pages, Stripe                    | The NAS drawings (foundation 9) and the rail set (5)                                           |
| Motion that shows where something went, once per cause | Apple, Linear                                    | The sliding thumbs (6.2); state loops, an event plays once (foundation 7.2)                    |
| Keyboard first, density by choice                      | Linear, Raycast, Superhuman                      | The command palette, the jump keys and the compact density (foundation 13 and 5)               |
| Chrome that frames, content that speaks                | Vercel, Things                                   | The dark rail; colour only where the reader is (6.2)                                           |
| Type with character and a strict scale                 | IBM Carbon, Vercel Geist                         | IBM Plex on the seven named steps (4)                                                          |
| Plain, specific words                                  | GOV.UK, Mailchimp's voice and tone guide         | Interface copy in Simplified Technical English (style guide 11)                                |
| Accessibility as a design quality                      | GOV.UK                                           | WCAG 2.2 AA in the audit, colour-vision checks, reduced motion (style guide 6; foundation 7.3) |

## 8. Checklist for any change

- [ ] It would not pass for the stock OMV 8 interface (2.1), and it would not pass for a generated
      page (2.2).
- [ ] No violet, indigo or purple; no multi-hue gradient, glass, glow, gradient text, mesh or grain.
- [ ] Volt only as a fill with ink on it; in light no lime words; one filled per region, at most
      three accent elements in the viewport; next to OK or pending, told apart by form.
- [ ] Lagoon only for interaction and identity; hover neutral; no Lagoon surface.
- [ ] Neutrals are graphite tokens; no new grey, no blue-metal grey.
- [ ] IBM Plex Sans and Plex Mono only; mono for identifiers; tabular figures where numbers align.
- [ ] Area icons follow 5 (square ends, mitred, one plane in the area's fill); lucide only for
      interface glyphs; no stock pictogram.
- [ ] Navigation: one `nav` named "Main navigation", disclosure buttons with `aria-expanded`,
      `aria-current` on the current place, the thumb slides, the drawer under 1024px.
- [ ] `node tools/colour-audit.mjs contrast` exits 0, and any new pair is in `PAIRS`.
- [ ] Checked in both themes, both densities, at 390px and at desktop width.
