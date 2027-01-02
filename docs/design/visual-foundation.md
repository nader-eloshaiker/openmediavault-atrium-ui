# Visual foundation

The look of the new interface, re-founded after the owner rejected the first one (journal,
2026-11-23, "The interface's look is re-founded"). It says what the interface should feel like, the
principles every screen follows, and the systems that carry them: colour, type, space, surfaces,
motion, data visualisation, illustration, navigation and page composition. It ends with the three
visual directions that were prototyped in the design lab, and the owner's choice among them.

**The generated look is out** (owner, 2026-11-25): the twenty habits listed in [style guide
section 10](style-guide.md#10-the-generated-look-what-we-never-do) are used nowhere, and that list
overrides this document wherever the two disagree. The passages below that asked for one of them
(the ambient light, the frosted top bar, a card lit in its state, pills, dots, breathing skeletons,
entrance motion on regions) have been rewritten. One entrance came back by the owner's choice on
2026-12-29: a page's blocks entering once when it opens (7.2).

**It is normative.** On 2026-11-24 the owner chose the mix (journal, "The new look: the owner's four
choices"; section 14.4): **Sky is the base, Atlas's map is the diagram language, and Instrument's
values are the compact density.** The values in sections 3 to 7 are the chosen ones, and they live
in [`design/tokens.css`](../../design/tokens.css), the only place a colour, size, duration or easing
is declared. Where this document and the style guide disagree on anything section 0 lists, this
document wins.

**The palette, the type, the icons and the navigation changed on 2026-12-20.** Upstream OMV 8 moved
to Material 3 in OMV's sky blue, blue-metal greys, Inter and Roboto Mono and a folding sidebar, the
look this interface had, so the owner asked for a language of its own: "Graphite, Racing blue and Volt"
([design-language.md](design-language.md)). It wins over this document on those four. The sections
below were updated to agree with it; the passages that record the Sky scheme of 2026-11-24 and the
Cobalt accent of 2026-11-25 are kept as history and say so. "Sky" stays the name of the chosen
layout direction (section 14): its cards, radii, space and headline stand; its colours do not.

- The lab: `web/apps/omv-web-app/src/lab/`, at `/ui/lab` in `pnpm dev` and `pnpm dev:mock` only
  (section 15). It keeps all three directions for reference.
- Token values: [`design/tokens.css`](../../design/tokens.css); the specimen sheet:
  [`design/preview.html`](../../design/preview.html). Every contrast number here is the output of
  `node tools/colour-audit.mjs`, which checks every pair in both themes (section 3.5).

---

## 0. What this replaces and what survives

This document **supersedes** these parts of the [style guide](style-guide.md), and is itself
superseded by the [design language](design-language.md) on the palette, the type, the icons and the
navigation (2026-12-20):

| Style guide                                                                   | Was                                              | Now                                                                                                    |
| ----------------------------------------------------------------------------- | ------------------------------------------------ | ------------------------------------------------------------------------------------------------------ |
| 1 (feel), 1.1 last row (Material dropped for flat)                            | Calm, appliance-like, "no decoration that moves" | Section 1 and 2 here                                                                                   |
| 2.1 (colour budget, about 90% neutral by area)                                | Colour only as signal                            | Section 3: colour also expresses identity and depth, with rules that keep status honest                |
| 2.1 and 3.3, the identity rows (the sky-blue top bar, `identity` and its ink) | Identity is a bar                                | Section 3.2: no bar; the brand is the mark, the trace and the focus ring. 3.3's action decision stands |
| 3.7 neutral ramp values, three text tiers, three grounds                      | Graphite, flat                                   | Section 3.1: the graphite ramp, four grounds and a readable third tier (`tertiary-foreground`)         |
| 3.10 last bullet (no gradients)                                               | No gradients anywhere                            | Section 3.4: one gradient, the area under a live line                                                  |
| 3.10 tints as `x/14` alpha classes                                            | Ad hoc alpha                                     | Section 3.3: the audited wash tokens (`warning-wash` and the others)                                   |
| 3.8 "elevation is a lighter surface plus a hairline"                          | Flat                                             | Section 6                                                                                              |
| 3.11 audit numbers, 4.6 focus-ring numbers                                    | Measured on the old grounds                      | Section 3.5                                                                                            |
| 4.1 scale table                                                               | 12 to 30px, 14px body                            | Section 4                                                                                              |
| 4.2 card padding and gaps                                                     | Fixed                                            | Section 5 (Sky, plus the compact density)                                                              |
| 4.3 radii, "borders before shadows", three elevation levels                   | 6 and 8px, flat                                  | Section 6                                                                                              |
| 4.5 (motion "never entertains", 120/180/260ms, live values without animation) | Minimal                                          | Section 7                                                                                              |
| 5.1 top bar on identity blue; 40-row side navigation                          | One long text list                               | Section 10: the rail + index (design language 6)                                                       |
| Page composition as practised by every slice (stacked prose sections)         | Document-like                                    | Section 11 and 12                                                                                      |

These **survive unchanged** and are normative here too:

- **Status semantics** (style guide 2 jobs 2 and 3, 3.4 to 3.6, 5.5): the fixed words OK, Warning,
  Critical, Unknown, Disabled, Stopped; a word or a distinct shape with every status colour; Unknown
  as a dashed ring; a roll-up shows the worst child; yellow means saved-but-not-applied and nothing
  else; warning is OMV's orange; destructive is a form, not a status; no blue "info" severity.
- **The audited colour values** of status fills, labels and strokes and the pending gold
  (tokens.css), and the fill/label/stroke split (3.5). The ink on light fills and the accent changed
  on 2026-12-20 (design language 3). The identity roles are gone with the identity bar (3.2).
- **Contrast and colour-vision rules** (3.11, 6): WCAG 2.2 AA as the bar, APCA advisory, measured
  on real grounds, CVD-checked.
- **Accessibility** (6), **focus** (4.6), **forms and validation** (5.3), **destructive
  confirmation** (5.4), **tasks and output** (5.7), **the pending loop** (5.8: its behaviour, and
  its band directly under the top bar; section 10), **empty states** (5.9), **toasts** (5.10).
- **Security rules** (7) and every `UI-*` rule in [05-security.md](../05-security.md).
- **Squircle corners** where supported (4.3), now also on Sky's larger radii.
- **Units and numerals** (4.1): binary units, one decimal, a non-breaking space, tabular figures.

---

## 1. The feel

The NAS is a machine that is alive in the next room. Opening the interface should feel like looking
at it through a good window: in one glance you see that it is well, or exactly what is not; the
things that move are the things that are really moving; everything you can touch looks touchable
and tells you what it will do before you touch it. It stays out of the way when nothing is wrong,
is unmistakable when something is, and is pleasant enough that people open it when nothing is wrong.

Not a document, not a control panel from 2010, not a showcase, and not the default look of a
generator (style guide 10). Depth and motion are used the way a well-made physical product uses
them: to show what is in front, what is live and what changed.

## 2. Principles

1. **State in one glance, the problem in five seconds.** Every top-level screen opens with its
   answer: the worst state, in words, at the largest size on the page. Healthy is a short sentence,
   not an absence.
2. **Show, then tell.** Quantities, structure and relationships are drawn (meters, rings, bays,
   maps). Explanations are one click away (section 12), never the first thing on a page.
3. **Affordance is obvious.** Anything pressable looks pressable at rest, not only on hover; every
   action says what it does in a verb with its object, and previews its consequence before it
   happens (section 13).
4. **Depth means hierarchy.** What is raised is a thing the person handles as one unit, or is
   closer to the hand. Regions sit on the page ground under their heading. Nothing is raised, lit
   or boxed for decoration.
5. **Motion explains.** It shows where a thing came from and went, what changed, what is live, what
   is working and that something landed. It answers the person's action or a change of state, never
   a scroll or a region arriving; it never delays a reader, and nothing pulses, breathes or blinks
   (section 7).
6. **Honest liveness.** Only what is sampled moves; a chart says how long it has been sampling
   (OMV keeps no history as numbers, journal A7). "No data yet" is never drawn as calm.
7. **Status colour is a claim.** Status hues mean only the state of a monitored thing, always with
   a word or shape. The brand hue, Racing blue, is for identity and interaction and never for state.
8. **One interface for beginners and experts.** The same screens, layered: plain first view,
   explanations on demand, technical detail one disclosure away, and fast keyboard paths for those
   who want them (section 13).

## 3. Colour, dark first

### 3.1 Grounds with depth

Dark is the first theme. The grounds step up in lightness in the graphite family (design language
3): OKLCH hue about 210 with chroma 0.002 to 0.014 (the audit's `neutrals`: median hue 211, no step
off-hue), leaning toward Racing blue at about a third of the old slate's chroma, so the greys read as
graphite and not as the blue metal of upstream OMV 8. Every ground, line and text tier is one step of
the `--color-graphite-*` ramp. Light is re-derived, not inverted: a graphite page and white cards.

| Lab name | Token            | Job                                              | Dark                     | Light                    |
| -------- | ---------------- | ------------------------------------------------ | ------------------------ | ------------------------ |
| `bg`     | `page`           | The page, flat: no glow, no texture              | `#0c1213` (graphite-950) | `#f0f3f3` (graphite-100) |
| `s1`     | `surface`        | Cards, panels, tables, dialogs, menus            | `#131b1d` (graphite-925) | `#ffffff`                |
| `s2`     | `muted`          | Insets, table heads, neutral hover inside a card | `#1a2223` (graphite-900) | `#f6f8f8` (graphite-50)  |
| `s3`     | `muted-strong`   | Hover on a control, count badges, tracks         | `#202a2c` (graphite-850) | `#eaeeef` (graphite-200) |
| `line`   | `border`         | Dividers (decorative)                            | `#273133` (graphite-800) | `#dee3e4` (graphite-300) |
| `line-2` | `border-control` | Control edges, 3:1 on every ground               | `#828c8d` (graphite-550) | `#70787a` (graphite-600) |

**Text tiers**, measured on all four grounds:

| Lab name | Token                 | Use                                                | Dark             | Light            |
| -------- | --------------------- | -------------------------------------------------- | ---------------- | ---------------- |
| `ink`    | `foreground`          | Body, titles, figures                              | 12.58 to 16.17:1 | 14.95 to 17.47:1 |
| `ink-2`  | `muted-foreground`    | Secondary text                                     | 7.13 to 9.16:1   | 6.37 to 7.44:1   |
| `ink-3`  | `tertiary-foreground` | Captions, metadata                                 | 4.68 to 6.02:1   | 5.22 to 6.09:1   |
|          | `subtle-foreground`   | Placeholder and disabled only (exempt, WCAG 1.4.3) | 3.26 to 4.19:1   | 2.95 to 3.45:1   |

`ink-3` was raised during the lab's review: the first values gave 4.02 to 4.46:1 in five places and
captions are read. Dark `tertiary-foreground` sits at APCA Lc 40 to 43, so it is for 12px-and-up
captions at medium weight and never for running text. Since 2026-11-26 the rest of a meter is its
own graphite step, `usage-empty`, filled with no outline (style guide 5.6). From 2026-11-24 to
2026-12-20 the ramp was Sky's slate, a night sky at hue 246 to 259 and chroma up to 0.037.

### 3.2 How the brand is expressed

The brand is Racing blue, OKLCH hue 230, turning toward true blue in its deep steps (design language
3.3; 2026-12-20). Its 400 step sits at the lightness of OMV's sky blue `#5dacdf`, at a third more
chroma: familiar, and not upstream's.
It does (tokens in brackets):

- **As the mark** (`brand`): the product mark (two drive caddies on a dark graphite tile) and the
  health ring. There is no "live" dot, no light on the drive-bay picture and no glow behind the page
  (style guide 10).
- **As the focus ring** (`focus-ring`): brand-600 in light, brand-300 in dark.
- **As the trace of live data** (`trace`, `trace-area`). Single-series live charts (processor,
  memory, network, temperature) draw in Racing blue: they are "how much", which the old guide already
  gave to the usage ramp.
- **As the path** (`art-path`). On maps, the lineage you are tracing lights in Racing blue.
- **As interaction and selection**: in light, links and Racing blue words are brand-700 (6.16 to 7.20:1 on
  the four grounds) and checked controls brand-600 (4.36 to 5.09:1), with white on the mark (5.09:1);
  in dark, links are brand-300 (8.15 to 10.48:1) and the checked mark is brand-400 with Racing blue's
  near-black on it (7.06:1). The `selected` tint is Racing blue at 9% (light) and 14% (dark). The
  primary action is not Racing blue's: it is the accent, Volt (3.6; design language 3.2).

From 2026-11-24 to 2026-12-20 the brand was OMV's own sky blue `#5dacdf` (the Sky scheme, 3.6).
Upstream OMV 8's Material 3 theme uses the same blue, so it went.

**The identity bar is gone** (owner, 2026-11-24): no surface is painted in the brand hue. The top
bar sits on the page ground and identity comes from the mark and the blue that runs through live
data. The `identity`, `identity-foreground` and `focus-ring-on-identity` roles and the button's
`onIdentity` variant are removed; controls on the bar use the `plain` variant. (The light-theme top
bar's contrast problem in style guide 3.3 disappears with it.) One surface takes the brand since
2026-12-29: the floating rail, in the brand's deep navy (3.4), a frame rather than a bar, with no
words on it.

### 3.3 Status stays honest

Status hues (OK green, Warning orange, Critical red, Unknown grey) and the pending gold are used
only for what they mean (where each sits on the colour wheel, and why, is 3.6), always with a word
or shape: a status label (its icon and its word), a status icon before a title, a node or row with
its icon and word. A state is never a tinted card, a capsule or a coloured left edge (style guide
10). The washes (`ok-wash` 12%, `warning-wash` 14%, `critical-wash` 14%, `unknown-wash` 10%,
`pending-wash` 14%, theme-invariant like the fills) stay as audited tokens for a panel waiting on a
decision (the job runner on the pending wash), not as a status ground. **Status-coloured lines** on
a map lead to a node in that state, and always travel with the node's icon and word. A risk
statement that is not a monitored state (for example "a stripe loses everything") uses a neutral
glyph, never a status hue.

### 3.4 Gradients and light: four kinds

| Kind                        | Where                                                                | Means                    | Rule                                                     |
| --------------------------- | -------------------------------------------------------------------- | ------------------------ | -------------------------------------------------------- |
| Area fill under a live line | Sparklines and live charts, from 0.32 alpha to 0 (`trace-area`)      | The area of the quantity | Series or trace colour only                              |
| The platter's sheen         | The sign-in page's disk and the tracks behind it (`OpenDiskPicture`) | Light on a spinning disk | One hue per lobe, never blended                          |
| The rail's navy             | The floating rail's pill and its notch (`rail-ground`)               | The brand, the frame     | One hue, top to foot; the same in every area             |
| The page's tint             | The top of the content, under the bars (`page-tint`)                 | The brand, the frame     | Racing blue only, the same in every area, fading to none |

The sheen is the owner's (2026-12-20: "some kind of modern gradient render in the background for the
login screen but keep it NAS themed and playful"). It is drawn, not a wash: two lobes of light
opposite each other round the spindle, as light lies on a platter. On the platter one lobe is Racing
blue and the other a narrow Volt highlight; across the page both are Racing blue, fading outwards
under the tracks (a faint lime over a dark ground turns olive). The two hues never blend, because a
blend of blue and lime passes through teal.

**The rail's navy and the page's tint** are the owner's (2026-12-29, slice 33: "The navbar needs
some colour in the background like the gradient depicted in the reel. [...] the app does feel a
little too gray, it needs some subtle colour in it"). They replace the "one gradient" rule for
these two places only:

- **The rail** is the brand's navy in every area: Racing blue's deep end at hue 252 and modest
  chroma (the `navy` primitives), a vertical gradient a little lighter and more chromatic at the top
  and deeper at the foot. Its top is navy-300 `#346797` (OKLCH 0.50 0.095) on either page (owner,
  2026-12-30: the dark rail still read flat, and the light one wanted a lighter top). On a light
  page it falls to brand-950 `#001b39` (0.22); on a dark page, where it must still stand off the
  page, to navy-700 `#122e50`
  (0.30), with a navy-400 hairline edge, the inner top highlight and the long shadow of slice 32.
  The rail's drawings are in the main text ink (`foreground`), not the muted one, so they clear 3:1
  over their plane at the lighter top; that is the widest fall the rail allows (a lighter top
  takes the focus ring under 3:1).
  Every channel falls from top to foot, so the two stops are its lightest and darkest points. Its
  hover is a faint light veil (brand-100 at 12%), so it reads at every height, with a 2px ring of
  the same veil so the hovered disc reads as large as the current one. The current area's disc is
  **shaded, not tinted** (owner, 2026-12-29): a solid near-white (brand-50) with the drawing in
  brand-950, the same circle as the hover veil, audited on both stops of both pages' rails. The
  notch paints the same gradient, placed by where the disc stands (`NavRail`), so no seam shows,
  also while the disc glides. No glow, no glass, no noise.
- **The page's tint**: the page ground takes a faint wash of Racing blue at the top of the content,
  fading to the plain ground over `--page-tint-reach` (22rem): brand-400 (OKLCH 0.715 0.142) at 8%
  in light, so it reads as colour and not as a darker grey; brand-700 (0.45) at 10% in dark, so the
  page stays under a card's ground. **One tint in every area** (owner, 2026-12-29: "the colour
  coded subsystems produce inconsistency"); the per-area tints of slice 33's first pass are gone
  with the per-area hues. The shell paints it on the row of the navigation and the page, so **the
  index shares the wash**: a plain index beside a tinted page would draw an edge between them and
  read as a panel. The top bar and the bands above stay on the solid page ground. It is
  decoration: everything read on the page is audited again on the tint at its top stop, where it is
  strongest (`tintPairs` in the audit). The light idle line moved from graphite-550 to a new
  graphite-575 to keep 3:1 on it.

Apart from these four there is no gradient. The ambient light from above the page, the material light of the
drive-bay chassis and the card lit in its state are gone (owner, 2026-11-25; style guide 10): the
page is flat, the chassis is one flat fill (`art-chassis-top`; `art-chassis-bottom` stays only while
the lab's drawings still use it), and a card's state is the icon before its title.

Not allowed: glows, radial washes, gradient fills on surfaces or buttons (the rail's navy is the one
surface that wears one), multi-hue decorative gradients, gradient text, gradient borders, glow around text, dithering, noise or grain, and any
blur. The sticky top bar is the solid page ground with a hairline under it, not frosted glass. The
stylesheet makes no blur utility and no ambient-light utility.

### 3.5 The audit

Done. Every pair is in `PAIRS` in `tools/colour-audit.mjs`: each text tier, label, stroke and
control edge on each of the four grounds; the selected tint; the status and pending washes over each
ground, with the body and secondary text that sits on them; the trace over its own area fill; the
chassis; the map lines; the bars of a bar chart on a card or an inset (4.90 to 7.02:1); and the
Save button's "Saved" (`ok-foreground` on the OK fill, 12.24:1, edged in `ok-stroke`). The script
now composites translucent tokens over their known ground, as the browser paints them (`on(ground,
layer...)`), and checks a gradient at each of its stops, the worst stop deciding (`gradient(name,
stop...)`). It reads `color-mix(in srgb, X N%, transparent)`, the form every wash is
written in.

**Result (2026-12-29, one palette): 736 required pairs, 0 failures, both themes** (1602 after slice
33's first pass, which audited each area's hue and tint; those pairs went with the hues). The
rail's current disc clears 10.42:1 against a light page's navy and 8.54:1 against a dark page's,
and 7.57 and 6.32:1 against a hovered item's veil beside it; the drawing on it 15.96:1 (14.19:1
over its plane). A drawing over its plane on the navy clears 3.45:1 and 3.05:1, a hovered drawing
4.08 to 4.54:1, the focus ring 5.06 to 6.18:1. On the tint, text clears 4.99:1 and up in light and
5.49:1 and up in dark. 44 text pairs pass 4.5:1 but sit under APCA Lc 60.

**Result (2026-12-20, on the scheme of design language 3): 696 required pairs, 0 failures, both
themes** (164 before the new grounds, 430 before the scheme of 3.6, 624 on 2026-12-07; the count
grows as families and grounds are added). Highlights:

- Status labels on their own wash over any ground: 5.11 to 6.78:1 light, 6.02 to 9.01:1 dark; the
  pending words, Racing blue's near-black in light and gold in dark, 14.60 to 16.08:1 and 8.82 to 9.79:1.
- The trace over the top of its own area fill: 3.06 to 3.22:1 light, 4.23 to 4.55:1 dark.
- Secondary text on any wash over any ground: at least 5.07:1 (dark, on the pending wash over
  `muted-strong`).
- The tightest required pairs: for marks, the light trace over its fill in an inset (3.06:1), the
  warning amount on the rest of a light meter (3.07:1) and the light idle line on the page (3.09:1);
  for text, dark `tertiary-foreground` on `muted-strong` and on a popover (4.68:1) and the light
  storage ink on its wash over the page (4.89:1).
- APCA advisory: 45 text pairs pass 4.5:1 but sit under Lc 60, all labels, captions, secondary text
  or the terminal's timestamps (dark `tertiary-foreground` at Lc 40 to 43 is the lowest); none is
  running text. The accent's words are not among them.
- `distinct` simulates deuteranopia, protanopia and tritanopia (Machado 2009). The chart series are
  weaker than the old set: in light the live trace beside a series falls under 10 in two places
  (lowest: the trace and `series-3`, 4.5 under deuteranopia), and `series-1` and `series-3` fall to
  5.6 under protanopia; in dark `series-2` and `series-4` fall to 5.5 under protanopia, the trace
  beside `series-1` and `series-2` to 7.8 or more, and `series-2` against OK to 4.4 under
  tritanopia. `series-4` sits at the end of the lightness ladder (ink in light, ice in dark) so the
  trace, Racing blue at mid lightness, never meets it. A chart that shows them together labels each line directly
  and gives each its own dash, as style guide 3.9 already asks; colour is never the only link.
- The accent against OK and against pending needs its form (design language 3.2): the fills are
  10.8 and 12.2 apart under normal vision, and 2.7 for the accent and the gold under deuteranopia.

### 3.6 One colour scheme

Every colour takes a place in one scheme, and `design/tokens.css` states it at the top of its
primitives (the owner's rule of 2026-11-24). Since 2026-12-20 the scheme is **Graphite, Racing blue and
Volt** ([design language](design-language.md) 3): familiar to an OMV owner, noticeably apart from
upstream OMV 8, and with no violet anywhere.

**The scheme, by OKLCH hue:**

| Place                 | Hue                | Who sits there                                                                                                                                             |
| --------------------- | ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The base              | 230                | Racing blue: brand, links, selection, checked controls, the focus ring, the live trace, usage and the map path. The graphite neutrals lean toward it (230) |
| The accent            | 124                | Volt `#c3f344`: "do this", the one action expected here, only as a fill with ink on it (design language 3.2)                                               |
| The attention arc     | 27, 62 and 87      | Critical `#d01d21` (about the complement), warning, OMV's orange `#f78f00`, and pending gold `#ffcd47`                                                     |
| Calm, beside the base | 151                | OK `#74e791`                                                                                                                                               |
| Where the reader is   | 230                | Racing blue, the same in every area (owner, 2026-12-29: the per-area hues are retired)                                                                     |
| The gaps between      | 178, 258, 345, 250 | The four chart series: sea, blue, magenta, and ink / ice (250) at the ends of the ladder                                                                   |
| Ink on a light fill   | 252                | Racing blue's near-black, brand-950 `#001b39`                                                                                                              |

- **Attention is opposite the brand.** Racing blue's complement is about 25, so the three colours that
  ask for attention sit on the warm arc across from it, where the eye goes on a graphite screen.
  Their lightness falls with hue (gold 0.87, orange 0.75, red 0.55), which keeps them apart under
  colour-vision deficiency. They did not change on 2026-12-20.
- **Calm is beside it.** OK sits on the cool side between Racing blue and Volt.
- **The accent is louder by lightness and chroma**, the lightest and most saturated colour on a
  healthy screen, and is kept apart from OK and the gold by form, since it sits near both.
- **Series live in the gaps**, never on a signal hue, Racing blue or violet.
- **One ink.** Words on a light fill are Racing blue's near-black: the Volt button (13.17:1), pending
  (11.42:1), "Saved" on the OK fill (11.02:1), the dark destructive button (5.93:1), the dark
  checked mark. White on the dark fills.
- **Labels hold one weight and never go muddy.** In light, the status words clear 5.11 to 5.88:1 at
  their worst; a word in a hue leans toward red as it darkens and toward yellow as it lightens.
  Darkened gold reads olive or brown, so in light the pending words are the ink on the gold wash,
  with a deep gold stroke (`#9e7b0b`) that also edges the top bar's pending count; in dark they are
  a lighter gold (`#f4d660`). A darkened lime reads as OK's green, so in light the accent's words
  are the ink too. Warning's dark label is at its fill's own hue (`#ffa659`), apart from the gold.
- **The terminal is a piece of the dark theme**: its words are the graphite text tiers, not a green
  tint, since green is OK's hue.
- **The icon plane**: `art-plane`, brand-400 at 14% light and 18% dark, is the one inner plane of the
  custom icon set (rethink 5.2), under an outline in `currentColor`.

**For a colour added later**: name its job (style guide 2.1), give it a place in this scheme (the
base, the attention arc, OK beside the base, the areas' arc or a gap), ink it in Racing blue's near-black
if words sit on it, and measure it with the audit before it ships. A colour that has no place in the
scheme does not come in.

#### History: the Sky scheme (owner, 2026-11-24; replaced on 2026-12-20)

Kept as the record. The values and numbers in this part were measured on that scheme; the current
ones are above and in the design language.

The owner turned down OMV's lemon `#f8d400` with its coffee-brown ink `#4d2e25` for the pending band
("lacks taste and doesn't really match") and asked that every colour combination follow colour
theory and harmonise with Sky. Measured in OKLCH, most of the palette already did; what did not was
the pending pair, the ink on the dark destructive button, the chart series' uneven weights and the
terminal's green. The scheme below was then the rule for every colour.

**The Sky scheme, by OKLCH hue:**

| Place                 | Hue                | Who sits there                                                                                                                                              |
| --------------------- | ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The base              | 240                | Sky blue: brand, links, selection, checked controls, the focus ring, the live trace, usage and the map path. The slate neutrals lean toward it (246 to 259) |
| The accent            | 258                | Cobalt `#0065da`: "do this", the one action expected here (owner, 2026-11-25; below)                                                                        |
| The complement        | 62                 | Warning, OMV's orange `#f78f00`                                                                                                                             |
| The split complements | 27 and 87          | Critical `#d01d21`, and pending gold `#ffcd47`                                                                                                              |
| A quarter turn        | 151                | OK `#74e791`                                                                                                                                                |
| The gaps between      | 118, 195, 292, 345 | The four chart series: moss, teal, violet, magenta                                                                                                          |
| Ink on a light fill   | 243                | Sky's navy, brand-950 `#021d30`                                                                                                                             |

- **Attention is opposite the brand.** The three colours that ask for attention sit on the blue's
  complementary arc, so they are what the eye goes to on a blue-grey screen. Their lightness falls
  with hue (gold 0.87, orange 0.75, red 0.55), which is what keeps them apart under colour-vision
  deficiency.
- **Calm is beside it.** OK is a quarter turn round, on the cool side with the brand.
- **Series live in the gaps**, never on a signal hue, at one chroma (0.11 to 0.14) and an even
  lightness ladder (light 0.44, 0.50, 0.56, 0.62; dark 0.62, 0.70, 0.79, 0.88), so they part in
  greyscale too.
- **One ink.** Words on a light fill are Sky's navy: pending, "Saved" on the OK fill, the dark
  destructive button, the dark primary button. White on the dark fills.
- **Labels hold one weight and never go muddy.** In light, the status words clear 5.10 to 5.70:1 at
  their worst; a word in a hue leans toward red as it darkens and toward yellow as it lightens.
  Darkened gold reads olive or brown, so in light the pending words are the navy on the gold wash,
  with a deep gold stroke (`#9e7b0b`) that also edges the top bar's pending count; in dark they are
  a lighter gold (`#f4d660`). Warning's dark label moves to its fill's own hue (`#ffa659`), apart
  from the gold.
- **The terminal is a piece of the night theme**: its words are the slate text tiers, not a green
  tint, since green is OK's hue.

**What changed**, light / dark where they differ:

| Token                                   | Was                                     | Now                                     |
| --------------------------------------- | --------------------------------------- | --------------------------------------- |
| `pending` (fill, both)                  | `#f8d400`                               | `#ffcd47`                               |
| `pending-foreground` (both)             | `#4d2e25`                               | `#021d30` (brand-950)                   |
| `pending-label`                         | `#695205` / `#f3d754`                   | `#021d30` / `#f4d660`                   |
| `pending-stroke` (light)                | `#8d7100`                               | `#9e7b0b`                               |
| `ok-foreground` (both)                  | slate-950                               | brand-950                               |
| `ok-label`, `ok-stroke` (light)         | `#00612c`, `#007938`                    | `#096a33`, `#1d8545`                    |
| `critical-label` (light)                | `#a91518`                               | `#a32321`                               |
| `warning-label` (dark)                  | `#fbb360`                               | `#ffa659`                               |
| `destructive-foreground` (dark)         | `#2a0606`                               | `#021d30` (brand-950)                   |
| `series-1..4` (light)                   | `#6635a3` `#006c6c` `#d4599b` `#62691b` | `#563e98` `#009a9a` `#983c75` `#6f7d1a` |
| `series-1..4` (dark)                    | `#9369d4` `#97e9e8` `#e97ab2` `#b5c06b` | `#a58de6` `#70f1da` `#c06099` `#b3c65f` |
| `terminal-foreground`, `terminal-muted` | `#cde6cf`, `#8c9e8e`                    | slate-200, slate-500                    |

The status fills, OK, warning, critical and unknown, did not change: OMV's orange already sits on
the complement and its red on a split complement.

**Measured** (`node tools/colour-audit.mjs`):

- Navy on the gold: 11.53:1 (coffee on lemon was 8.31). "Saved" on the OK fill 11.12:1; words on
  the dark destructive button 5.98:1.
- The pending count on the top bar clears 3:1 by its edge: the gold alone is 1.34:1 on the light
  page, the stroke 3.55:1.
- Pending against warning (normal / deuteranopia / protanopia / tritanopia): fills 14.5 / 12.1 /
  15.8 / 15.2; words 29.6 or more in light, 11.7 / 7.8 / 11.6 / 12.0 in dark (they were 7.0 / 2.5 /
  1.1 / 7.7 and 9.4 / 6.3 / 9.1 / 8.7). Pending against OK stays a pair that needs its word (7.3
  under protanopia), as before: pending is never a bare mark.
- The weakest chart pair, series against series or the trace, over all four kinds of vision: light
  4.5, dark 5.5 (the Sky set's were 8.2 and 9.3). Every series clears 3:1 on the plot grounds: 3.38
  to 13.65:1 light, 4.85 to 16.34:1 dark.
- The band's buttons keep the one audited pair in every state. Unavailable while applying, they are
  dashed outlines in the ink rather than faded, since navy at partial opacity over the gold is a
  khaki no one measured.

#### History: the Cobalt accent (owner, 2026-11-25; replaced on 2026-12-20)

Kept as the record, measured on the Sky scheme. Volt replaced Cobalt (design language 3.2).

**The accent: Cobalt (owner, 2026-11-25).** With Sky doing brand, action, selection, links and
focus at once, the interface read as monochrome and the primary button was the weakest filled thing
on the page (rethink 1.1). The accent takes one job from Sky: **the action this person is expected
to take here**. Sky keeps "you can interact with this".

- **Its place.** Analogous to the base, 18 degrees round toward the screen's own blue primary, where
  sRGB holds the most chroma a blue can have at these lightnesses: 0.196 at the fill against the
  brand's 0.12. It stands out by chroma, not temperature, because the warm arc is status and
  pending (a warm accent would read as a state) and the gaps hold the chart series. It is the most
  saturated colour on a healthy screen and less loud than Critical's icon and word on an unhealthy
  one. No series moves: Cobalt sits outside the gaps.
- **Its roles** (`--theme-action-*`; shadcn's `primary` maps here, shadcn's `accent` stays neutral):

  | Role                | Light                | Dark                 | Job                                                                   |
  | ------------------- | -------------------- | -------------------- | --------------------------------------------------------------------- |
  | `action`            | cobalt-600 `#0065da` | cobalt-600           | The fill: the primary button, the same button in both themes          |
  | `action-hover`      | cobalt-700 `#004faf` | cobalt-700           | A tonal step, not alpha                                               |
  | `action-foreground` | white                | white                | Words and icons on the fill                                           |
  | `action-label`      | cobalt-700           | cobalt-400 `#65a3ff` | Accent words on a ground: the outlined next step; the first-steps arc |
  | `action-stroke`     | cobalt-600           | cobalt-500 `#2c84ff` | The edge that clears 3:1: the primary's, the outlined next step's     |
  | `action-wash`       | cobalt-600 at 8%     | cobalt-500 at 18%    | The outlined next step's hover ground                                 |

- **What takes it** (rethink 1.2): the primary button of a view, dialog or flow (`Button`, one per
  region); the next step on an item that needs the person (filled on the worst, `primaryOutline` on
  the rest); the current step of a flow; the first-steps progress (`ProgressRing`); an empty
  state's create button; an action icon's mark on the primary button, in its ink. **Never**: a
  status, pending, a destructive confirm, a link, selection, a checked control, the current
  navigation item or tab, the focus ring, a hover, a heading, a chart series, decoration.
- **What Sky keeps**, now on roles of their own where they shared the action roles: `link` (links,
  breadcrumbs, the ghost button), `selected` and `selected-label` (a selected row, the current
  navigation item and tab, the chosen segment), `selected-mark` and `selected-mark-foreground` (a
  checked box, a radio dot, a switch that is on, the current tab's underline, the caret), `focus-ring`,
  and the brand roles (the top bar's mark is `brand`). Their values did not change; the old
  `action` and `action-label` values moved to them.
- **The icon plane**: `art-plane`, brand-400 at 14% light and 18% dark, is the one inner plane of the
  custom icon set (rethink 5.2), under an outline in `currentColor`.

**Measured** (`node tools/colour-audit.mjs`), light / dark:

- White on the fill 5.42:1, hovered 7.67:1, in both themes; an icon's outline over its plane on the
  fill 4.87 / 4.73:1.
- The edge, `action-stroke`, on the four grounds: 4.64 to 5.42:1 / 4.10 to 5.27:1. The fill alone on
  the dark grounds is 2.71 to 3.49:1, which is why the dark button is edged in the 500 step.
- `action-label` on the four grounds: 6.56 to 7.67:1 / 5.77 to 7.42:1. In dark its APCA is Lc 46 to
  52, so accent words are set at medium weight or above (they are button labels).
- On the accent wash: the words 6.15 to 6.83:1 / 5.01 to 5.96:1, the edge 4.83 / 3.85:1. The
  first-steps arc, in `action-label`, on the rest of the ring (`usage-empty`): 4.84 / 3.60:1;
  `action-stroke` there would be 2.56:1 in dark.
- Apart from every state (normal / deuteranopia / protanopia / tritanopia, the weakest of the
  five fills and the pending gold): 23.7 or more in every view, in both themes. Accent words
  against the status words fall to 4.4 (OK) and 6.0 (Unknown) under tritanopia in light; accent
  words are always on a button with its own edge, never a bare word beside a status.
- **Cobalt against Sky**: in dark 21.0 / 20.9 / 21.0 / 15.9 (fills) and 11.1 / 11.8 / 10.8 / 8.4
  (words). In light they share their lightness (0.53), so the fills are 8.6 / 8.3 / 9.0 / 2.3 and
  the words 7.2 / 6.8 / 7.5 / 1.9, under the 10 the rethink asked for. They are told apart by form
  there: the accent is only ever a filled or outlined button with a verb; Sky is an underlined
  link, a small checked mark or a tint. **Open for the owner**: moving the light theme's
  `selected-mark` and `focus-ring` to brand-700 would part them by lightness (12.8 / 12.8 / 9.8
  against the Cobalt fill) and darken every checked control in light. (Closed on 2026-12-20: Volt
  and Racing blue stand apart in every view, design language 3.2.)
- Against the nearest chart series (violet, 292): 14.4 / 11.5 / 13.7 / 14.6 light, 20.9 / 18.9 /
  14.7 / 16.3 dark.

**Chosen over** Iris (ultramarine-violet, 276) and Glacier (electric cyan, 218). Iris was the most
distinct from Sky in light (13.7 under normal vision) but met the violet series in dark (5.3);
Glacier's dark fill sat on the live trace (6.6). The candidates, their story and their audit
section were removed once the owner chose; they are in the history at commit `66ca288`.

## 4. Type

IBM Plex Sans (bundled, its variable build) for everything; IBM Plex Mono (bundled, regular, medium
and semibold) for device names, paths and addresses, and for live readouts in compact density
(design language 4, 2026-12-20). The Latin subset of the variable Plex Sans is 45 KB; each Plex Mono
weight about 15 KB. Why Plex, and why not upstream's pair, is design language 4.

From 2026-11-24 to 2026-12-20 the faces were Inter, in its optical-size build, and Roboto Mono: the
pair upstream OMV 8 uses, so they went.

| Step       | Token          | Size                                                                             | Weight, tracking, leading | Use                                                                                                  |
| ---------- | -------------- | -------------------------------------------------------------------------------- | ------------------------- | ---------------------------------------------------------------------------------------------------- |
| Hero       | `text-hero`    | 32 to 52px, `clamp(2rem, 1.1rem + 2.6vw, 3.25rem)` (the display step in compact) | 650, -0.03em, 1.04        | The dashboard's one headline: the welcome, and the answer on a later visit (`NasAnswer size="hero"`) |
| Display    | `text-display` | 28 to 40px, `clamp(1.75rem, 1.2rem + 1.6vw, 2.5rem)`                             | 650, -0.03em, 1.1         | The one headline answer on a top page                                                                |
| Figure     | `text-figure`  | 30px (26px compact, in mono)                                                     | 600, -0.02em, 1.15        | Live values and capacity figures                                                                     |
| Page title | `text-title`   | 28px                                                                             | 650, -0.02em, 1.2         | One per page                                                                                         |
| Section    | `text-section` | 17px                                                                             | 600, -0.01em, 1.35        | Card and section titles                                                                              |
| Body       | `text-body`    | 15px (13px compact)                                                              | 400 to 550, 1.5           | Everything read                                                                                      |
| Caption    | `text-caption` | 13px (12px compact)                                                              | 500 to 650                | Metadata, units, help lines                                                                          |

Each named step carries its own weight, tracking and leading, so `text-title` is the whole style.
The plain steps (`text-xs` 12, `text-sm` 13, `text-base` 15, `text-lg` 17, `text-xl` 20, `text-2xl`
24, `text-3xl` 30px) stay for page code written before the named ones; `text-base` and `text-sm`
follow the body and caption in compact density. Live readouts use `font-readout`, which is Plex Sans
and becomes Plex Mono in compact density.

Rules kept: tabular numerals (`tabular-nums`) for every number that aligns in a column or updates in
place; units at a smaller size beside the figure; sentence case; nothing under 12px; text survives
200% zoom and a 40% longer translation. Plex is set with its own forms (`--font-features` is
`normal`); Inter's single-storey a (`cv11`) and `font-optical-sizing` went with Inter. Tabular
figures are not global: numbers that align in a column or update in place take `tabular-nums`, and
prose and labels keep Plex's own figures.

## 5. Space, grid and density

- A 4px base. A 12-column page grid with a maximum width of 1440px; cards span 3 to 12 columns at
  1280px and above, 6 or 12 under 1024px, 12 under 640px.
- Gutter 16px at 390px and narrower, up to 40px wide.
- **Density is a setting, not a direction.** Comfortable is Sky's layout; compact is Instrument's
  values, both in the palette of design language 3: its padding and gaps, a 13px body, dense table
  rows and monospaced readouts. The switch is in the top bar and in the command palette. It is a
  stored preference like the theme (UI-13 allows it), applied as `data-density="compact"` on
  `<html>`; comfortable needs no attribute. Any subtree may carry either value (a story shows both
  side by side). Prefer the tokens and utilities below; the `compact:` variant is for what a token
  cannot express.

| Token                           | Utility                     | Comfortable (Sky) | Compact (Instrument) |
| ------------------------------- | --------------------------- | ----------------- | -------------------- |
| `--density-card`                | `p-card`                    | 24px              | 16px                 |
| `--density-grid`                | `gap-grid`                  | 20px              | 12px                 |
| `--density-cell-y`              | `py-cell-y`                 | 14px              | 8px                  |
| `--density-head-y`              | `py-head-y`                 | 10px              | 6px                  |
| `--density-cell-x`              | `px-cell-x`                 | 12px              | 10px                 |
| `--density-row`                 | `py-row`                    | 12px              | 8px                  |
| `--density-control-sm`          | `h-control-sm`              | 28px              | 24px                 |
| `--density-control`             | `h-control`                 | 32px              | 28px                 |
| `--density-control-lg`          | `h-control-lg`              | 40px              | 36px                 |
| `--text-body`, `--text-caption` | `text-body`, `text-caption` | 15px, 13px        | 13px, 12px           |
| `--font-readout`                | `font-readout`              | IBM Plex Sans     | IBM Plex Mono        |

The vertical spacing of pages, sections and tables follows the spacing rule in [style guide
4.7](style-guide.md#47-spacing-shows-the-hierarchy) (owner, 2026-11-28). Radii do not change with
density (section 6). Every control height stays at or above the 24px target minimum (WCAG 2.5.8).

## 6. Surfaces and elevation

Three levels, by meaning:

1. **Ground**: the page, flat (`bg-page`). Regions of a page sit here, under their heading, with no
   card around them (style guide 10).
2. **Surface**: a thing handled as one unit (a dialog's body, a form being filled, an item whose
   whole surface opens it), panels, tables (`surface-raised`, or `bg-surface shadow-raised`). Dark: one
   step lighter than the ground, a 1px inner top highlight (light from above), a faint edge and a
   soft long shadow. Light: white with a layered soft shadow. Inside a surface, insets are `muted`
   and hover on a control, count badges and tracks are `muted-strong`.
3. **Floating**: dialogs, the palette, drawers, menus, popovers and toasts (`surface-floating`, or
   `shadow-floating`). A stronger shadow, over the `scrim` when modal (dark 0.62, light 0.42 alpha).
   What floats with no scrim (a popover, a menu, a select list, the command
   palette, a toast, a chart's tooltip) is a **popover** (`surface-popover`; owner, 2026-12-07: they
   blended into the page in dark): its own ground one clear step above the page (`popover`: white in
   light, graphite-850 in dark, two steps above a card), an edge stronger than a divider
   (`popover-border`: graphite-350 light, graphite-700 dark) and the floating shadow; an arrow takes
   the same ground and edge. Its highlighted item is `popover-hover` (graphite-100 light,
   graphite-800 dark) with the focus ring inside it. Text on it: body 17.47:1 light and 12.58:1
   dark, secondary 7.44 and 7.13:1, captions 6.09 and 4.68:1; on the highlighted item body 15.65 and
   11.42:1, secondary 6.67 and 6.47:1, and a caption there steps up to the secondary ink (the
   tertiary ink is 4.25:1 on it in dark). A dialog and a drawer keep `surface-floating`: the scrim
   sets them apart.

Something pressable has `shadow-control` at rest: an inner top highlight in dark, a 1px soft shadow
in light. The shadow ink in light is graphite (`rgb(16 24 26)`), never black. The tokens `shadow-sm`,
`shadow-md` and `shadow-lg` are gone: `shadow-raised` and `shadow-floating` replace them.

Radius (subtle corners, owner 2026-12-23): controls 8px (`rounded-control`: buttons, inputs, menu
items, insets), cards, dialogs, the save dock, menus, popovers, toasts and tiles 12px
(`rounded-card`), squircles of 11 and 18px where `corner-shape` is supported (the 2026-11-24
proportion, scaled down); checkboxes and inner marks 4px. A corner inside another is the outer
radius less the padding between them, and never larger than the outer one. Switches, meters, rings,
count badges and removable filter tokens stay round; nothing else is a pill, and a status never is.
Interface chrome takes its corner from these utilities only; a fixed radius belongs to a drawn
picture (the NAS, the drives, the ports), which keeps its own proportions.

## 7. Motion

### 7.1 Tokens

| Token (lab name)                 | Utility                           | Value                                      | For                                                          |
| -------------------------------- | --------------------------------- | ------------------------------------------ | ------------------------------------------------------------ |
| `--duration-press` (`--d-1`)     | `duration-press`                  | 90ms                                       | Pressed                                                      |
| `--duration-fast` (`--d-2`)      | `duration-fast`, the default      | 160ms                                      | Hover, focus, small changes of state                         |
| `--duration-base` (`--d-3`)      | `duration-base`                   | 240ms                                      | Toggles, menus, exits                                        |
| `--duration-slow` (`--d-4`)      | `duration-slow`                   | 360ms                                      | Entrances, page change, dialogs, disclosure height           |
| `--duration-glide` (`--d-5`)     | `duration-glide`                  | 640ms                                      | Meters, rings and number glides                              |
| `--duration-enter`               | `duration-enter`                  | 280ms                                      | A page's block entering, once per opening (2026-12-29)       |
| `--duration-spring`              | `duration-spring`                 | 450ms                                      | The rail's disc gliding on the spring (2026-12-29)           |
| `--ease-standard` (`--e-std`)    | `ease-standard`, the default      | `cubic-bezier(0.2, 0, 0, 1)`               | Everything by default                                        |
| `--ease-enter` (`--e-enter`)     | `ease-enter`                      | `cubic-bezier(0.05, 0.7, 0.1, 1)`          | Things arriving: decelerate hard                             |
| `--ease-exit` (`--e-exit`)       | `ease-exit`                       | `cubic-bezier(0.3, 0, 0.8, 0.15)`          | Things leaving: accelerate away                              |
| `--ease-settle` (`--e-settle`)   | `ease-settle`                     | a spring as CSS `linear()`, 8% overshoot   | Things that land: a switch thumb, the pending count, a toast |
| `--ease-soft` (`--e-soft`)       | `ease-soft`                       | a spring as CSS `linear()`, 1.5% overshoot | Height changes: bars, disclosures, sections                  |
| `--ease-spring`                  | `ease-spring`                     | a spring as CSS `linear()`, 7% overshoot   | A thing carried across a distance: the rail's disc           |
| `--motion-stagger` (`--stagger`) | `stagger`, with `--stagger-index` | 45ms per item                              | List entrance, capped at 10 items                            |
| `--motion-rise` (`--rise`)       | (in `animate-rise`)               | 12px                                       | How far an entering card rises; a page's block rises half    |
| `--motion-enter-blur`            | (in `page-enter.css`)             | 4px                                        | How soft a page's block starts; sharp once in place          |

Shared motions ship as utilities with their keyframes: `animate-rise` (fade and rise, on the enter
curve, for a dialog or an item the person just added), `animate-settle-in` (rise a little and land
on the settle spring), `animate-fade-in`, `animate-spin` (the spinner beside words that say work is
running, the one motion that repeats) and `animate-leave` (a list item that leaves fades and gives
up its height on the exit curve, 240ms, so what follows closes up; `LeavingItem` in the component
library). The old `--ease-out` is `--ease-standard`.

The springs are generated from a damped oscillator and written as native `linear()` easing: no
library. Exits are shorter than entrances. Nothing a reader waits for takes longer than 400ms; only
value glides (640ms) and the sample-paced chart scroll are longer, and neither blocks anything.

### 7.2 Catalogue

| Motion                   | What it explains                                                                                                      | How                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Reduced motion                                                                                 |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| **Page change**          | Where you went                                                                                                        | View Transitions API: the shell is named and stays still; the old page fades out in 160ms over the new one, which brings itself in with the page entrance (2026-12-29: the new page's own fade and scale from 0.985 are gone, so two motions never stack). The lab tried a 10px rise (Instrument) and a 32px slide in the direction of travel (Atlas)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | A cut                                                                                          |
| **Page entrance**        | That this page just opened, and in what order to read it                                                              | Owner, 2026-12-29 (after a dashboard template's navigation he wanted to emulate). When a page opens, its blocks (the header, then each section) come in one after another: from transparent, `--motion-enter-blur` soft and half `--motion-rise` lower, to sharp and in place, over `duration-enter` on `ease-enter`, one `--motion-stagger` apart; the eighth block and every one after it come together. Once per opening: `Page` (and `Entrance` for blocks outside a page) wears `data-entering` only for its first second; a refetch, a poll or a re-render never plays it again, and data that arrives later simply shows (css-ui-style `page-enter.css`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | None: the page is there                                                                        |
| **Count-up**             | How big a figure is, once, as the page opens                                                                          | A big figure (`CountUp`) counts from 0 to its value over `duration-glide` on an ease-out, each frame in the caller's format (units, the locale's digits), once on its first show. A later value (a poll) is shown at once, so a live figure never keeps rolling. Assistive technology reads the final value only                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | The value at once                                                                              |
| **Rail disc**            | Where you went, on the rail                                                                                           | The current area's disc and the notch on the pill's edge glide to the area just chosen on `ease-spring` over `duration-spring`, a 7% overshoot that settles; the fill crossfades to the new area's                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Lands at once                                                                                  |
| **Shared element**       | That this is the same thing, bigger                                                                                   | The folder tile is named, so it morphs between views                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | A cut                                                                                          |
| **List entrance**        | That the items just arrived because of the person's action (a search, a filter, an add); never on page load or scroll | Items fade and rise in turn (`--stagger`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Content is simply there                                                                        |
| **Value glide**          | That a number changed, and by how much                                                                                | Tabular figures tween to the new value in 700ms                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | Jump to the value                                                                              |
| **Live line**            | What is live and how fast it is sampled                                                                               | The line moves left by one step over exactly one sampling interval (Web Animations API); no beating head dot. The words under the chart say once how often it updates                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | The line redraws in place                                                                      |
| **Meter and ring fill**  | How full, as an amount                                                                                                | Fills grow from zero on entrance, then glide                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Drawn at value                                                                                 |
| **Switch settle**        | That the choice took                                                                                                  | The thumb travels on the settle spring; pressing stretches it                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Moves without travel                                                                           |
| **Save settle**          | That the save landed                                                                                                  | The button's label slides out, a spinner while saving, then a tick draws and the button turns OK green with "Saved" for 1.5s                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Words change, no movement                                                                      |
| **Pending flight**       | Where your change went                                                                                                | A small pending mark flies on an arc from the Save button to the pending indicator, which pops on the settle spring as the count rises; the bar or dock slides in                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | The indicator and bar appear                                                                   |
| **Apply progress**       | That work is happening                                                                                                | A progress line runs along the pending bar; on success the bar reads "Applied" and collapses after 1.6s                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | A static line and the words                                                                    |
| **Destructive arm**      | That the confirm is now live                                                                                          | Typing the name exactly fills the confirm button with the destructive red from the left                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | The fill appears                                                                               |
| **Dialog and palette**   | What is in front now                                                                                                  | Rise 8px and scale from 0.97 over a fading scrim                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | Fade only                                                                                      |
| **Disclosure**           | That more is there, and its size                                                                                      | The height Base UI measures into `--collapsible-panel-height`, on the soft spring (works where `interpolate-size` does not yet); the chevron turns on the settle spring                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Opens at once                                                                                  |
| **Trace**                | What depends on this                                                                                                  | Pointing at or focusing a map node in the band lights its whole lineage in the area's ink, and nothing else changes: no thing and no row recedes (owner, 2027-01-02: the rows dimmed while a button on them did not, which confused). On the System map's rows the trace takes the form of the row in focus                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | As Row hover                                                                                   |
| **Map draw**             | That lines are connections                                                                                            | Lines draw along their length on entrance                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Drawn                                                                                          |
| **Arrival**              | Where to look after a jump                                                                                            | Following "View disk sdb", a search result or a command palette entry scrolls to the thing and a ring in the focus ring's Racing blue appears round it once (`animate-arrive`), holds still for about a second and fades out. It never flashes or repeats                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | The ring is shown still for a second, then removed without a fade                              |
| **Skeleton**             | That this is loading, with its final shape                                                                            | The real layout with its content hidden, static bars, and the region's "Loading …" in words. No breath, no shimmer                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Same                                                                                           |
| **Disk failing preview** | What a layout survives                                                                                                | One disk greys and is crossed through; lost blocks go dashed red only where data is lost                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Same, no transition                                                                            |
| **Copy direction**       | Which way files go                                                                                                    | A dash travels from source to destination twice on arrival, not in a loop (the job is not running)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Static arrow                                                                                   |
| **Drives at work**       | That a disk is awake and working                                                                                      | In the drawing of the NAS, an awake hard disk's head swings across its platter, stops on a track and seeks the next; an awake SSD's or stick's flash chips brighten one at a time on their own beats, so the order looks random. A change of ink only, no glow. Each drive starts at its own point. Asleep or not read: still                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Still                                                                                          |
| **Row hover**            | That the whole row opens, and that it is this row                                                                     | A lift and an outline, never a shade (owner, 2026-12-24: shading "causes confusion with other items in rows that also have shading on hover"; it replaces the area wash of 2026-12-23). The row stands on the raised shadow (`shadow-raised`) without moving (owner, 2026-12-24: a 2px lift offset the row's words), a 2px outline in its area's ink goes round it at its radius, inside it so the table's edge never clips it, with a small glow of that ink reaching inward from it (`--row-glow`), its title, its icon and the chevron at its end take the area's ink, the icon grows to 1.12 and the chevron moves 4px toward the end: 120ms in on `ease-enter`, 80ms out, starting back the moment the pointer leaves, so a fast pass lights each row briefly and leaves no trail. Only opacity, scale, the shadow and the outline change, so neither the row's words nor its neighbours move. Keyboard focus shows the same ink with no movement. Pressed, the shadow goes and its title takes the deep ink (`area-<name>-title`). Hover fills stay for a row's controls and for selection. Only a row that opens something answers, never one with only buttons in it; the link in it has no hover of its own (`RowLink`, css-ui-style `src/rows.css`). No outer glow, edge or leading bar (style guide 10, item 13), pill or pulse, and the row itself never scales | The outline, glow and ink alone: nothing moves or grows, no shadow                             |
| **Row in focus**         | Which of a row's things a click opens                                                                                 | On the System map (owner, 2026-12-07; 2026-12-19; 2026-12-27; 2027-01-02) a row highlights as every row that opens something does (Row hover): under the pointer it stands on the raised shadow with the 2px outline in the area's ink inside it and the inward glow, no fill, and no other row recedes; the ways in its folders use light their links in the band. Exactly one of its things is the target: the thing under the pointer or focused, else the one the row's own space belongs to (the storage; an unused row's "Add storage"; another row's one link), which a click there presses. The target says so as a row's title does: its name and icon take the area's ink, the icon grows to 1.12, a chevron shows at its end (none on a button) and moves 4px, and the hand shows. What the thing under the pointer connects to takes the area's ink alone. No plate, no fill, no underline. A band item (a service, an interface) under the pointer takes the row's outline, glow and shadow. No line joins a row's disks, storage and folders (owner, 2026-12-27: the connectors between them lacked meaning, and their length only filled the column, so they were removed): the three columns stand apart as a table's do, under their headings. The network band keeps its path                                                                             | As Row hover: in over 120ms, out over 80ms; nothing moves but the chevron and the icon's scale |
| **Working connection**   | That a service is on and its cable carries work now                                                                   | State, so it loops while the service is on. The two ends are joined by a network cable with an RJ45 plug at each end (`FlowPicture`). Packets ride along the cable the way the work goes, easing out of one plug and into the other and fading at the ends, a few at once at uneven times; both ways on two close lanes where the work goes both ways. A packet shows what passes: a document for files (SMB, NFS, rsync), a prompt ">" for commands (SSH), a small square otherwise. The port light under each plug flickers like a router's, the two ends out of step: a change of ink between the area's ink and the faint line, no glow, scale or ring. Off: the cable lies still and faint, the lights dark, no packet, and the word under it says "Off". State not known (rsync): one packet travels once each way as the picture arrives, the lights dark                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | No packets; the lights steady (on while the service is on)                                     |

**State or event (owner, 2026-12-07).** Before choosing a motion, ask what it stands for:

- **A state that holds now** loops for as long as the state holds and stops the moment it ends: a
  service that is on (packets ride its cable), work that is running (the spinner beside its words). The
  motion is the state, so it is steady, linear and calm, never a pulse, a blink or a glow.
- **An event** plays once and comes to rest: something arrived or was rendered, the pointer came
  over a thing, a press, a save, a result, a jump to a place. Hover and press answer each time they
  happen, once. **A hover never sweeps or slides a fill** (owner, 2026-12-23): any movement on hover
  is small (2px, a scale of 1.05), quick (`duration-hover-in` 120ms, `duration-hover-out` 80ms) and
  only by transform and opacity, and it starts back the moment the pointer leaves, so a pointer
  passing over a list leaves no trail of rows still moving.
- A thing whose state is not known, or that is off, does not move.

Nothing pulses, breathes or blinks, and nothing fades or rises in on scroll. Two entrances are
approved: the NAS assembling on the first visit and on "Show me around" (journal, 2026-11-25), and
a page's blocks entering once each time a page opens (owner, 2026-12-29). Both are events and play
once; a data refresh never animates a block or rolls a figure.

### 7.3 Reduced motion

Under `prefers-reduced-motion: reduce` every duration token, the stagger and the rise are 0 (in
`tokens.css`), every animation runs once at once to its end state (css-ui-style's base rule) (so
nothing is left invisible; checked in the lab: no element below full opacity after 400ms on three
screens), view transitions are cut, the pending flight does not run, and JavaScript motion checks
the same query. Meaning never depends on motion: every motion's end state says the same thing in
words.

## 8. Data visualisation

- **Sampled, never invented.** Live charts show only what this page sampled (A7), say so ("Updated
  every 2 s, showing the last 58 s read on this page", the span actually sampled), and start empty.
  No trend, uptime or history the backend does not give. A history kept across pages for the
  session is allowed and says so.
- **Sparkline**: one series, brand trace with its area fill, fixed scale for percentages, a rounded
  "nice" maximum for throughput, a text alternative with now and peak.
- **Capacity meter**: filled, never outlined: the amount in `usage`, the rest in `usage-empty`
  (style guide 5.6). Racing blue until an administrator's threshold; then the warning stroke _with_ a status
  label ("Almost full"). Instrument segments it (24 or 40 cells) so the amount can be counted; numbers
  always beside it. Every other picture of progress or of an amount of a whole is drawn the same way.
  Space used on a file system (`SegmentBar`) is the same plain bar with the warning level as a thin
  tick across it (owner, 2026-12-23): the twenty segments it had told the reader nothing.
- **Ring**: for a few capacities side by side (Sky) and for roll-ups (the health ring: one segment
  per area in its status fill, Unknown dashed). Always with the figure inside and the words beside.
- **Disk**: drawn as its own form on its storage's shared base (section 9). Temperature as a
  number; no light of any kind on the drawing (OMV gives no per-disk activity, and a coloured dot is a "live dot").
- **Map**: disks, file systems, shared folders, ways of sharing and people, by rows, with traced
  lineage.
- At most four categorical series, labelled directly (style guide 3.9 holds).

## 9. Illustration and diagram language

Pictures are used wherever they remove ambiguity: what is in the box, how disks combine, what
depends on what, which way a copy goes, what a delete takes away, what to do next on an empty page.

**Drawing rules**

- A 4px grid; strokes 1.5px (2 to 2.5px for emphasis), round caps and joins, `vector-effect:
non-scaling-stroke` where a drawing scales; corner radius 3 for small parts and 6 for bodies.
- Ink from `currentColor` and fills from the stylesheet's `--art-*` and theme properties, so one
  drawing serves both themes and all three directions. No `<style>` inside an SVG; classes from the
  stylesheet or presentation attributes only.
- Status colour on a drawing follows section 3.3: the shape or word carries the state too (a
  caddy edged in its state with its icon and word under it; a crossed disk; dashed lost blocks). No
  LED dots for a state. The one light drawn is part of a mechanism, as a flash chip is: the port's
  activity light on a page picture's plug, which flickers in the area's ink while the service works
  and is dark otherwise; the word under the cable says the state.
- Motion follows section 7: an event animates once; a state that holds now (a service that is on)
  moves for as long as it holds. Parts enter in order only in the NAS assembling on the first visit
  and on "Show me around".
- **Pictures stand on the page** (owner, 2026-12-07). A picture, a diagram, a map or a chart sits
  straight on the page ground, with no card, border, fill or padding round it, and takes the
  column's width. Its parts carry their own outlines, so it keeps its edges in both themes, and
  space above and below separates it from what is near it. A frame is kept only where it means
  something: a group of controls saved together, a notice that must be seen, a dialog, the save bar,
  terminal output.
- **The thing is the hero.** In a drawing of an object, the object the reader cares about is the
  largest part (the disks in the NAS, not its case); the case is drawn from its edges only.
- **Words are HTML beside the drawing**, so they reflow at 390px, zoom with the page and translate.
  Text inside an SVG is limited to labels on fixed-size drawings (block letters, "Copy job") at 12px
  or more. A drawing is either decorative (`aria-hidden`, with the same facts as text beside it) or
  `role="img"` with a full text alternative.
- **At 390px** grids of parts wrap (drive slots go from six across to four), maps drop their lines
  and each node says in words what it feeds ("Feeds pool").

**Security** (UI-2, UI-7): every drawing is a React component built from data through props.
Nothing parses or injects SVG text; backend strings appear only as React text children; no external
or third-party asset. lucide stays for small interface glyphs only.

**The rail's area drawings** (design language 5) follow their own rules, the style of a silkscreen on
a device panel: a 1.5 stroke with square ends and mitred corners, small radii, and one closed plane
in a Racing blue fill. The drawings above keep round caps and joins.

**The set** (first drawn in `src/lab/art.tsx` and `screens/parts.tsx`, both removed on 2026-11-27;
see section 15):

| Drawing                                                                                | Removes the question                                                |
| -------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| Drives: each disk as its form on its storage's shared base, device and words under it  | "Which disk is which, and which disks belong together?"             |
| Arrangement: blocks on disks for mirror, stripe and parity, with "Show a disk failing" | "What do I lose if a disk dies?", before anyone commits to a layout |
| Map: disks, file systems, folders, sharing and people, by rows, traceable              | "What depends on this?", "Who can reach this folder, and how?"      |
| Copy direction: from one place to the other, with a travelling dash                    | "Which way does this job copy?"                                     |
| Page picture: the things at each end, a network cable, and what passes along it        | "What does this service do, and is it working now?"                 |
| Delete picture: the folder crossed, its links cut, what depends on it named            | "What exactly goes away?"                                           |
| Empty pending: a form and the gold band it waits in                                    | "Where do saved settings wait?"                                     |
| Open disk (sign-in): an opened 3.5" hard disk, after the stock sign-in's photograph    | None; it keeps the stock sign-in's look (owner, 2026-12-19)         |

Not yet drawn, same language, for later domains: network topology (this browser → interface → the
NAS, bonds, VLANs and bridges as layers), service tiles with meaningful glyphs, RAID and ZFS pool
creation previews using the arrangement drawing with the real disks.

## 10. Navigation and shell

- **Grouped as OMV groups it** (System, Network, Storage, Services, Users, Diagnostics) plus the
  dashboard, Account and Add-ons, so existing owners find things. Navigation is never a 40-row
  list. Classic-only pages stay listed, in the secondary ink, with "Classic" and the external mark.
- **A rail and an index** (design language 6, 2026-12-20). The rail is a floating pill (2026-12-29):
  the brand's navy gradient in both themes and every area (slice 33, 3.4), set in from the window's
  edges, each area its drawing alone on a disc, its name in a label beside the pill on hover and focus. Beside it, the
  index lists one area's pages under the area's name, with no folding groups: one press to an area,
  one to a page. The index shows the current page's area; a press on another tile lists that area
  until the reader follows a link. The dashboard has no index and takes the width. Where the reader
  is, the same in every area (owner, 2026-12-29): on the rail a light, shaded disc with a notch on
  the pill's edge, gliding on the spring, the same circle as the hover veil; in the index the
  selection's filled thumb, inset with a gap, that slides when the place changes. The row of the
  index and the page wears the page's tint at its top (3.4).
- **Under 1024px** the same rail and index sit in a drawer, which always shows an index.
- Until 2026-12-20 the navigation was Sky's sidebar, where only the current group was open and the
  others folded. Upstream OMV 8's Material sidebar has the same shape, so it went. (The lab also
  showed Instrument's icon rail and Atlas's top tabs; neither was chosen then.)
- **The top bar** is the solid page ground with a hairline under it, never frosted. It carries the
  product mark and the host name (plain mono text, not a chip), "Go to or do…" (the palette, `/`),
  the density switch, the pending indicator (a count badge that turns gold) and the account.
- **The pending changes** keep their behaviour (style guide 5.8) and OMV's yellow, in a **slim band
  directly under the top bar** (owner, 2026-11-24; Sky's dock at the foot of the window was not
  chosen). On save, a pending mark flies into the top bar's pending count, and the band can shrink
  to that count while the page scrolls.
- The UI-12 notice keeps its place under the top bar in all three (not drawn in the lab).

## 11. Page archetypes

- **Dashboard**: the answer (worst state in words, largest type), then what needs you with a next
  step each, then pending changes, then capacity, disks and live activity, then first steps for a
  new owner, then the rest. Every summary links to its page.
- **List**: a short summary line with counts by state, a drawing where one helps (bay, map), a
  dense table with selection and bulk actions, technical columns behind a switch.
- **Detail**: a summary header (what it is, where it lives, who can use it, its state, and the one
  callout if something is wrong), then sections on the page ground, each under its heading, with an
  "On this page" list. No numbered sections and no card around each section (style guide 10).
  Destructive actions sit in the header as plain buttons, and open a confirmation.
- **Flow or wizard**: for creating things that are hard to undo (a file system, a pool, a copy
  job). Steps with a drawing of the result before the final step; never forced on someone who uses
  the palette to reach a single setting.
- **Settings form**: rows with a title, one line of help and the control on the right; a save bar
  appears only when something changed, previews the consequence, and settles on save.

**Where the prose goes.** The current pages explain in paragraphs. In the new composition: one plain
line of help under each control; "Which should I use?" or "What do these mean?" as a disclosure
under a group of controls; "Technical details" as a disclosure with copyable values; a section lead
of one sentence. Anything longer belongs in the help part of the build, linked.

## 12. Progressive disclosure layers

1. **The answer**: state and next step, at the top, in words.
2. **The controls**, each with one line saying what it does for the user.
3. **Explanations on demand**: disclosures named as questions.
4. **Technical detail**: device names, paths, permissions, serial numbers, raw values, one
   disclosure or one switch away, in mono, each copyable.
5. **The classic interface** for what is not here yet, linked plainly.

## 13. One interface for beginners and experts

There are no separate modes. A beginner and an expert use the same screens; the screens are layered
so each finds their path. Two modes would double every page, split the documentation and leave one
of them stale.

**For a new owner (affordance)**

- **Clickable looks clickable at rest**: filled or outlined buttons, underlined links in Racing blue, cards
  that act have a resting depth and a hover state; the words say where each goes, with no arrow or
  chevron (style guide 10); nothing depends on hover to be found.
- **Every action says what it does**: "Run a quick health check", "Save sharing", "Apply 1 change",
  "Delete Photos and its files"; never "OK".
- **What happens before it happens**: the save bar previews the consequence in words with the real
  address ("Linux computers can mount `nas:/export/Photos`") and says that saving changes nothing
  until Apply; the arrangement drawing shows a disk failing before a layout is chosen; the delete
  dialog draws what goes away.
- **What to do next**: each attention item has one next step; first steps on the dashboard show
  progress (2/4), why each matters, and what the button will open; empty states say what belongs
  there and how it gets there.
- **Sensible defaults and safety**: Discard beside every Save; Undo on the pending bar; typed
  confirmation only where data is lost; focus starts on Cancel.

**For a professional**

- **Command palette** ("Go to or do…", `/` or Ctrl/Cmd+K): every page, classic pages too, and
  actions that open the place where the change is made ("Share Photos with Linux and Unix",
  "Apply 1 pending change"). Arrow keys and Enter; the shortcut beside each item teaches it.
- **Jump keys**: `g` then `o`, `s` or `f` (Overview, Storage, Photos in the lab; per page in the
  build). Ignored while typing.
- **Density**: compact rows from the top bar or the palette.
- **Dense tables** with selection and bulk actions ("2 selected", then "Run a quick health check",
  "Set to Read only" for several people at once) and **technical columns** behind a switch.
- **Technical values** one disclosure away and copyable.
- **No forced wizards**: a wizard is the way to create something new; changing one setting is always
  a direct page or palette action.

**How each direction serves both**: all three share the palette, jump keys, density, bulk actions,
copyable details, previews and first steps. Instrument leans expert (dense from the start,
mono readouts) and relies on first steps and previews to welcome a beginner. Sky leans
beginner (a plain headline, big rings, cards) and relies on the palette, density and technical
columns for the expert. Atlas serves both through the map: a beginner sees how things fit together;
an expert traces dependencies before acting.

## 14. Three directions

All three follow sections 1 to 13. They differ in character. This section is the record of what was
prototyped; several habits described in it (uppercase panel titles, numbered sections, a soft light
from above, a health strip of chips) are now out (style guide 10) and are not to be built.

### 14.1 Instrument

_A well-made piece of test equipment._ Graphite grounds in a tight grid of panels separated by
hairlines; sky blue as the signal light in live traces and segmented meters; mono readouts; 13px
body, uppercase 12px panel titles. The dashboard opens with a health strip (overall state, then
disks, file systems, services, network, pending, each a button), then activity with four live
readouts beside "Needs attention", then storage as segmented meters and the disks as a bay of sleds.
Navigation is an icon rail with labels and the group's pages beside it. Detail pages use tabs.
Signature motions: sample-paced scrolling traces, segmented fills, the pending flight into a compact
top-bar chip. Daily: fast, dense and calm for someone who checks often and knows what they are
looking at; the most "pro", and the one most at risk of reading as a generic monitoring dashboard.

### 14.2 Sky

_Your NAS, in plain sight._ Night-sky slate grounds with a soft light from above, raised cards with
large squircle corners, generous space, 15px body and a big plain-words headline. The dashboard
opens with a hero that answers in a sentence beside a health ring (one segment per area), then the
items that need you as cards with their next step, then storage as rings, live activity as soft
area charts, first steps, and the drive-bay picture. Navigation is one sidebar where only the
current group is open. Detail pages are a summary header and section cards with "On this page".
Pending changes are a dock at the foot of the window. Signature motions: cards settle in on a soft
spring, rings draw, the folder tile morphs from list to page. Daily: welcoming and pleasant; the one
a non-technical owner is most likely to open without being asked; the least dense. (Its colours,
the night-sky slate and the sky blue, and its sidebar were replaced on 2026-12-20: design language 3
and 6.)

### 14.3 Atlas

_The map of your storage._ An even, near-neutral ground; structure from type, rules and lines
rather than boxes; a 36 to 64px headline; big light-weight figures; numbered sections. The dashboard
opens with the headline answer and a band of live figures, then what needs you and what is waiting,
then the map: disks → file systems → shared folders → ways of sharing, which lights a lineage when
you point at or tab to any node. Navigation is the groups as tabs across the top with the group's
pages under them, so pages use the full width. Detail pages are a ledger: sticky numbered section
titles on the left, content on the right, including the share map from the disks to the people.
Signature motions: lines draw, lineage traces, pages slide in the direction of travel. Daily: the
one that best answers "what will break if I touch this?"; the most distinctive; its long typographic
pages risk the "document" criticism if the map is not kept near the top.

### 14.4 The decision

**The owner chose the mix on 2026-11-24** (journal, "The new look: the owner's four choices"), as
recommended: **Sky as the base, with Atlas's map as the diagram language and Instrument's dense
tables and readouts as the compact density.**

- **Sky** gives the plain-words health headline, problem cards with a next step, capacity rings, the
  drive-bay picture, the sidebar with collapsible groups, its grounds, light, raised cards, squircle
  corners and 15px body. Its values are sections 3 to 7 of this document and `design/tokens.css`.
- **Atlas's connection map** is the diagram language everywhere (section 9). Atlas's top tabs are
  not used.
- **Instrument** is the compact density (section 5): its padding, gaps, 13px body, dense table rows
  and monospaced readouts, on Sky's colours.
- **No sky-blue top bar** (section 3.2). **Pending changes** stay in a band under the top bar
  (section 10). **Live samples** are kept for the session, in memory only (section 8, journal).
- **2026-12-20**: the palette, the type, the icons and the navigation of this mix were replaced by
  the design language (Graphite, Racing blue and Volt; IBM Plex; the rail + index). Sky's layout, cards
  and headline, Atlas's map and Instrument's density stand.

Why: the people this is for are home and small-office owners who mostly open it to check that all
is well; Sky answers that in one sentence at the largest size, makes the next step a card with a
verb, and is the one most likely to be opened willingly, which is the owner's complaint about the
first interface. Its weakness, density, is answered by the compact setting and the technical
columns. Atlas's map is the single most useful drawing in the lab (dependencies before a delete, who
can reach a folder) and works inside Sky's cards.

## 15. The lab

**Removed on 2026-11-27.** The three-direction screens this section describes, with
`src/lab/art.tsx`, `charts.tsx`, `chartModel.ts` and `screens/`, were retired once the owner had
approved the later prototypes. `/ui/lab` now opens the NAS map; `?screen=` picks the others (the
forms, tables, motion reel, guidance and charts prototypes, listed in `src/lab/LabRoot.tsx`). The
section is kept as the record of what the directions were.

- **Open it**: `cd web/apps/omv-web-app && pnpm dev:mock --port 5180`, then
  `http://localhost:5180/ui/lab`. The query string selects a view and never acts (UI-4):
  `?dir=instrument|sky|atlas&theme=dark|light&screen=dashboard|storage|folder&state=attention|healthy`,
  plus `density=compact` and `chrome=0` to hide the switcher.
- **The switcher** (bottom centre, not part of any direction): direction, theme, the NAS's state
  ("Needs attention" or "All OK"), and "Show loading" for the skeleton.
- **What works**: the three screens with page transitions; live sampled values; the palette and jump
  keys; density; toggles with the consequence preview, Save settle, pending flight, Apply and Undo;
  access changes in bulk; the disk table's selection, bulk action and technical columns; the
  arrangement's disk-failing preview; map tracing; the typed delete confirmation (it deletes
  nothing); disclosures; the mobile drawer.
- **What is stubbed**: other navigation items and first-step buttons show a toast; the live samples
  are simulated, with 60 seconds prefilled so a fresh tab looks like one open for a minute (the real
  page starts empty); error states and the UI-12 notice are not drawn.
- **Never shipped**: `main.tsx` loads the lab only when `import.meta.env.DEV` is true (or the build
  mode is `lab`) and the path is under `/ui/lab`, so a production build emits none of it; `index.css`
  excludes `src/lab` from Tailwind's sources; `tools/build-check` fails the bundle if `omv-lab` or
  `lx-labbar` appears.
- **Proved under the real headers**: `pnpm test:browser:lab` (in `web/`) builds the lab in the
  test-only `lab` mode into `dist-lab/` and serves it with the snippet's headers, Trusted Types
  enforced; every direction and theme is pointed at, driven by keyboard and left to update live, and
  any CSP or Trusted Types violation fails it.
- **Charts** are drawn with Recharts (`src/lab/charts.tsx`, what they show in `chartModel.ts`):
  the dashboard's last minute, the storage page's space and disk temperatures, and a Performance
  page (Diagnostics) with up to ten minutes of session samples. Every mark is painted by class; text
  takes `currentColor`.
- **CSP**: the lab follows the production rules. Styling is one stylesheet of classes; data-driven
  geometry is set as custom properties through the CSSOM (React's `style` prop, `setProperty`), which
  `style-src 'self'` allows; the pending flight's element is made with `createElement` and moved with
  the Web Animations API. Vite's development server injects stylesheets as style elements, as it
  does for the whole app; the production build links them.

## 16. The owner's answers (2026-11-24)

1. **Direction**: the recommended mix (section 14.4).
2. **The identity bar** goes; the sky blue stays as the brand accent (section 3.2). (Replaced on
   2026-12-20: the brand is Racing blue, design language 3.3.)
3. **Live samples** are kept for the session, in this tab's memory only, at most the last 10
   minutes, cleared by signing out or closing the tab; the reads never keep the session alive
   (journal, "The new look: the owner's four choices").
4. **Pending changes** stay in a slim band under the top bar, not Sky's dock (section 10).
