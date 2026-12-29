# Style guide

The visual language of the new openmediavault web UI: what it should feel like, what colour is
allowed to say, and the rules a component must follow. It is written for whoever implements the UI
(a person or an agent) and for whoever reviews it.

- Token values: [`design/tokens.css`](../../design/tokens.css) (the only place a colour, size or
  duration is declared).
- Specimen sheet: [`design/preview.html`](../../design/preview.html) (open it in a browser; no
  build, no network).
- Foundations pages: the component library's Storybook, under "Foundations" (Colour, Type, Spacing,
  Radius, Elevation, Motion, Utilities, Class sets), shows every token, utility, variant and class
  set the stylesheet configures, with its class, its variable and the value resolved in each theme
  and density. The pages read their entries from `css-ui-style`'s generated
  `generated/foundations.json` (`pnpm --filter @atrium-ui/css-ui-style foundations`); a test in
  `react-ui-components` (`src/foundations/foundations.test.ts`) fails when one has no place on a page.
- Colour audit: [`tools/colour-audit.mjs`](../../tools/colour-audit.mjs). Every contrast and
  distance number in this document is that script's output. When a token changes, rerun it and
  update the numbers quoted here in the same change.

**The generated look is out.** Section 10 lists twenty habits of generated design and what replaces
each (owner, 2026-11-25). It overrides every other section of this guide, the visual foundation and
any spec that asks for one of them. Check every design against it.

**Re-founded.** The owner chose the new look on 2026-11-24 (Sky as the base, Atlas's map as the
diagram language, Instrument as the compact density). [visual-foundation.md](visual-foundation.md)
is normative for everything its section 0 lists, and where the two disagree on those, the foundation
wins. Each superseded section below says so in its first line and points to the foundation; what it
still says is kept only where the foundation does not replace it. What survives unchanged is listed
there too: status semantics, contrast and colour-vision rules, accessibility, focus behaviour,
forms, destructive confirmation, tasks, the pending loop, empty states, toasts and security.

**The design language (2026-12-20).** [design-language.md](design-language.md), "Graphite, Racing blue and
Volt", wins over this guide and the foundation on the palette, the type, the icons and the
navigation: upstream OMV 8 had moved to the look this interface had (OMV's sky blue, blue-metal
greys, Inter and Roboto Mono, a folding sidebar). The sections below were updated to agree with it;
where a passage records the older choices, it says so.

**This is an unofficial community plugin.** It must not present itself as the official
openmediavault interface. It does not use the openmediavault logo artwork (upstream's trademark);
the product name appears as plain text, and the About screen says the UI is a community plugin and
links to upstream.

**Stack assumption:** React, Tailwind CSS v4, shadcn-style components (Base UI primitives), lucide
for small interface glyphs and drawn icons of the interface's own (design language 5), organised the
way the reference application is: a token stylesheet package, a component package, and the app.
Tailwind reads the `@theme` block for utilities; the semantic `--theme-*` roles are exposed to it
with `@theme inline` in the `css-ui-style` package, which is built from `design/tokens.css`.

---

## 1. What this product should feel like

**Superseded** by [visual foundation](visual-foundation.md), sections 1 and 2.

A NAS console is opened to check that things are fine, to change one setting, or because something
broke. The first two should be quick and unobtrusive. The third must be unmistakable.

1. **Calm.** Almost everything on screen is neutral. Colour appears where the reader can act or
   where the system has something to report, and nowhere else.
2. **Dense but legible.** Disks, shares, users and services are tabular data. The default text is
   14px with compact rows; density comes from tight spacing on a regular scale, never from small or
   low-contrast text.
3. **Appliance-like.** It behaves like the front panel of a piece of equipment: stable layout,
   predictable controls, plain words, no marketing surfaces, no decoration that moves.
4. **Honest about state.** Every status is a word plus a mark. "Unknown" is its own state and is
   never drawn as "fine". A change that has been saved but not applied is always visible.
5. **Careful with destruction.** Wiping a disk and deleting a share look and behave differently
   from saving a form, and colour is never the only difference.

### 1.1 The essence of OMV: what is kept and what changes

| OMV trait                                                       | Decision                                                                                                                                                                                                                    | Why                                                                                                                                                                    |
| --------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Sky "corporate" blue `#5dacdf`                                  | **Replaced on 2026-12-20** by Racing blue, hue 230, at the same lightness and a third more chroma (design language 3.3). From 2026-11-24 it was kept exactly as the brand; it was never the primary action, which is Volt's | Upstream OMV 8's Material 3 theme took the same blue, so the two looked alike. It cannot carry white words: see 3.3                                                    |
| White text on the blue bar                                      | **Gone with the bar** (foundation 3.2)                                                                                                                                                                                      | White on `#5dacdf` is 2.49:1                                                                                                                                           |
| Slate-gray neutrals                                             | **Replaced on 2026-12-20** by graphite: one ramp at one hue, at about a third of the old chroma (design language 3)                                                                                                         | Upstream OMV 8's neutrals are blue-metal greys; graphite reads as grey, not blue metal                                                                                 |
| Yellow `#f8d400` with coffee ink `#4d2e25`                      | **Kept as the idea, warmed to gold `#ffcd47`** (foundation 3.6, owner, 2026-11-24), inked in Racing blue's near-black since 2026-12-20, with exactly one job: pending configuration changes                                 | It is OMV's signature banner. In stock OMV the same yellow is also "accent" and "warning": one hue, three jobs. The coffee ink sat on neither side of the colour wheel |
| Dark orange `#f78f00`                                           | **Kept, exactly**, as the warning fill                                                                                                                                                                                      | It frees the pending gold from the warning job, and it sits on the warm arc opposite Racing blue                                                                       |
| Green / red status                                              | **Kept as hues**, retuned, and split into fill, stroke and label                                                                                                                                                            | The stock fills are used as words and fail (3.6)                                                                                                                       |
| Inter and Roboto Mono                                           | **Replaced on 2026-12-20** by IBM Plex Sans and IBM Plex Mono (design language 4)                                                                                                                                           | Upstream OMV 8 uses the same pair. Plex keeps I, l and 1 apart and has tabular numerals                                                                                |
| Green-on-black terminal                                         | **Kept as an idea**: a dark output ground in both themes, now with the graphite text tiers (foundation 3.6)                                                                                                                 | Neon `#33ff33` glares, and green, even as a tint, is OK's hue                                                                                                          |
| Material look (ripples, floating buttons, elevation everywhere) | **Dropped** (the flat replacement is itself superseded: foundation 6 and 7)                                                                                                                                                 | Depth and motion now mean hierarchy and change, never decoration                                                                                                       |

---

## 2. Colour is a signal channel

Colour in this console may say five things, and only five:

1. **Where you can act**: the one action expected here (the accent, Volt), and where you can
   interact (Racing blue): the focused control, the selected item, a link.
2. **The state of a thing the system monitors**: a disk, a file system, a service, a task. OK,
   Warning, Critical, or Unknown/Disabled.
3. **That configuration is pending**: changes are saved but not yet applied.
4. **Which series is which** in a chart.
5. **Identity**: this is the openmediavault console.

Everything else is neutral: structure, text, borders, surfaces. The test for any colour is to
remove it and ask whether information was lost. If not, it was decoration, and decoration may not
borrow a hue that one of the five jobs owns.

**A status colour is a claim.** A red mark says "act now" whatever the words beside it say. Red is
reserved for a monitored thing in a failed or failing state (a degraded array, a failed SMART
test, a service that should be running and is not). A destructive button is red by form, not by
status (3.6). A validation error is not a system status: see 5.3.

### 2.1 The colour budget

**Superseded in part** by [visual foundation](visual-foundation.md), section 3: colour also
expresses identity and depth (the live trace, raised surfaces), and since 2026-12-29 the frame
(owner, slice 33: "the app does feel a little too gray"): the rail in the brand's navy and a faint
tint of the current area's hue at the top of the content (foundation 3.4). Each hue's one job,
below, still holds: the navy is the brand's, the tint is the area's "where the reader is".

Dense product interfaces run at roughly 90% neutral by area, because a signal only reads when
nothing around it is shouting. Each hue has one job.

| Hue                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | Its one job                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Never                                                                                                                                                                                      |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Graphite neutrals**                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Every surface, border, divider and word that is not a signal; the navigation rail                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | A second neutral temperature; a warm grey; a blue-metal grey; an off-hue step                                                                                                              |
| **The accent, Volt** (`action`, `action-label`, `action-stroke`, `action-wash`; design language 3.2)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | "Do this": the primary button of a view, the next step on an item that needs the person, the current step of a flow, the first-steps progress, an empty state's create button. Only a fill, with ink on it                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | A status; pending; a link; selection; a checked control; the focus ring; a hover; a destructive confirm; a chart series; decoration; a lime word in light; more than one filled per region |
| **Interaction Racing blue** (`link`, `selected`, `selected-label`, `selected-mark`, `focus-ring`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | "You can interact with this": links, the ghost button, selection, the current tab, checked controls, the focus ring (the current navigation place takes its area's hue)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | The primary action; a status; a chart series; an "info" severity; decoration                                                                                                               |
| **Brand Racing blue** (`brand`, `trace`, `art-path`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | The mark, the health ring, the live trace, the traced path on a map (foundation 3.2)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | A surface fill or bar; a glow; a "live" dot; a button or anything that looks pressable in light theme; a status                                                                            |
| **Pending gold** (`pending`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Configuration saved but not applied: the banner, and a mark on the item that is pending                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Warning; "accent"; highlight; a hover; a badge count; anything decorative                                                                                                                  |
| **OK green**                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | A monitored thing is healthy                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | "Success" confetti; a positive button; decoration; a chart series                                                                                                                          |
| **Warning orange**                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | A monitored thing needs attention soon (a threshold crossed, a degraded-but-working state)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Emphasis; a hover; a "new" badge; pending changes                                                                                                                                          |
| **Critical red**                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | A monitored thing has failed or is failing                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Emphasis; decoration; a gradient; a chart series                                                                                                                                           |
| **Destructive red** (`destructive`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | The confirm button of an irreversible action                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | A status mark; a cancel button; a link                                                                                                                                                     |
| **Unknown grey** (`unknown`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | No reading, not monitored, disabled, stopped on purpose                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | "Fine"; plain secondary text                                                                                                                                                               |
| **Chart categorical** (`series-1..4`: blue, sea, magenta, ink/ice, in the gaps of the scheme, design language 3.1)                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Telling series apart                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Racing blue, Volt, gold, green, orange, red, violet; a fifth generated hue                                                                                                                 |
| **Area hues** (`area-<name>` the ink, `area-<name>-fill` the icon's inside and the navigation's thumb, `area-<name>-wash` the side navigation's current page: storage jade, services sea, network azure, users and account denim, system graphite; the dashboard and diagnostics take the brand; one family on the cool arc either side of Racing blue (170 to 258), at one lightness and nearly one chroma, clear of every status hue and of the accent, never violet; `area-<name>-title` the page title's deep ink; `area-<name>-tint` the faint wash at the top of the content, 2026-12-29) | Where the reader is, and only there (owner, 2026-12-07; reworked 2026-12-17, "an after thought that was bolted onto the UI"; the navigation of 2026-12-20, design language 6): the current tile in the rail (its drawing in the ink, the thumb in the fill), the current page in the index (the thumb and its words), the index's heading, the page's icon and title (the title in the area's deep ink), its sections' icons and its picture. The rail's other tiles are neutral, so one hue runs from the navigation into the page and a page shows no other area's hue except where a section is about that area (the dashboard). The icon stands on the page with no tile: its outline in the ink, its closed shapes filled with the fill tint | A status; a word that carries a state; a control or a call to act; the only sign of anything; an area the reader is not in                                                                 |
| **Usage ramp** (Racing blue by lightness)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | How full something is, on a meter or a sequential chart                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | A status; thresholds are the status hues with words (5.6)                                                                                                                                  |
| **Terminal pair**                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Task and log output                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Any other surface                                                                                                                                                                          |

Checks that follow from the table:

- **One interaction hue, one accent.** Racing blue means "you can interact with this"; Volt means "this
  is the one to press". A control that acts in place hovers with a neutral step (`muted` inside a
  card, `muted-strong` on a control); selected is the `selected` tint; focus is the Racing blue ring.
- **One filled accent per region, at most three accent elements in a viewport.** If two things are
  filled Volt, one of them is not primary.
- **Count the hues on a screen.** Graphite, Racing blue, the Volt fill, the page's own area hue, the
  status hues actually present, and chart series. Any other hue must name its job from the table.
- **There is no "info" colour.** Informational messages are neutral with an icon. Racing blue is taken,
  and the blues belong to the areas.

---

## 3. The colour system

### 3.1 Three tiers

1. **Primitives**: the static scales in `@theme` (`--color-brand-*` (Racing blue), `--color-volt-*`,
   `--color-graphite-*`, `--color-status-*`, `--color-pending-fill`, `--color-pending-ink`).
2. **Semantic roles**: `--theme-*`, declared on `:root` and redefined under `.dark`.
3. **Component vocabulary**: the shadcn names, mapped onto the semantic tier in `css-ui-style`.
   Every semantic role is also a utility by its own name (`bg-page`, `text-warning-label`).

Components read tier 2 or 3. A component never uses a primitive, a raw Tailwind palette class
(`bg-blue-500`), or a literal colour.

### 3.2 Mapping the shadcn vocabulary

| shadcn name                              | Maps to                                  | Note                                                                                                                                                                                             |
| ---------------------------------------- | ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `background` / `foreground`              | `page` / `foreground`                    |                                                                                                                                                                                                  |
| `card` (+ `-foreground`)                 | `surface` / `foreground`                 |
| `popover` (+ `-foreground`)              | `popover` / `foreground`                 | Its own ground, a step above the page (foundation 6, owner 2026-12-07); `surface-popover` adds its edge and shadow                                                                               |     |
| `primary` / `primary-foreground`         | `action` / `action-foreground`           | The accent, Volt (design language 3.2)                                                                                                                                                           |
| `secondary` / `secondary-foreground`     | `muted` / `foreground`                   | A neutral button. There is no chromatic secondary                                                                                                                                                |
| `muted` / `muted-foreground`             | `muted` / `muted-foreground`             |                                                                                                                                                                                                  |
| `accent` / `accent-foreground`           | `popover-hover` / `foreground`           | In shadcn, `accent` is the _hover ground_ of a menu item, not a hue. It is neutral here, and the product's accent is `primary`. Mapping a hue here would paint every menu hover as a call to act |
| `destructive` / `destructive-foreground` | `destructive` / `destructive-foreground` |                                                                                                                                                                                                  |
| `border`                                 | `border`                                 | Dividers                                                                                                                                                                                         |
| `input`                                  | `border-control`                         | The edge of a control must clear 3:1                                                                                                                                                             |
| `ring`                                   | `focus-ring`                             |                                                                                                                                                                                                  |

### 3.3 Decision: the brand hue is identity; a deeper step of the same hue acts

**Superseded in part**: the identity bar is gone ([visual foundation](visual-foundation.md), section
3.2), so the `identity` bullets below are history; the primary action moved to the accent (Cobalt
on 2026-11-25, Volt since 2026-12-20); and since 2026-12-20 the hue is Racing blue, not the sky blue
([design language](design-language.md) 3.3). The split by job stands: the values below are
Racing blue's interaction roles, `selected-mark` and `link` and `selected-label`, measured on the
graphite grounds. The stock measurements still explain why the split exists.

Measured on the stock palette (`node tools/colour-audit.mjs legacy`):

| Stock pair                                                       | Ratio  | Bar   | Result                                   |
| ---------------------------------------------------------------- | ------ | ----- | ---------------------------------------- |
| White text on corporate blue `#5dacdf` (top bar, primary button) | 2.49:1 | 4.5:1 | Fails; also fails the 3:1 large-text bar |
| Corporate blue as a link or word on white                        | 2.49:1 | 4.5:1 | Fails                                    |
| Corporate blue as a word on the app background `#eef0f2`         | 2.18:1 | 4.5:1 | Fails                                    |
| "Corporate darker" `#1b7bba` as a word on white                  | 4.58:1 | 4.5:1 | Passes on pure white only                |
| "Corporate darker" as a word on the app background               | 4.01:1 | 4.5:1 | Fails                                    |

A blue this light cannot carry white text or be read as text on a light ground; no adjustment of
the surrounding greys fixes that. So the hue is split by job, staying at one OKLCH hue (240 until
2026-12-20, Racing blue's 230 since, its deep steps turning toward 252):

- (History) `identity` was `#5dacdf` with deep-navy ink on the light top bar, and the container
  blue `#074469` in dark. Both went with the bar.
- **`selected-mark` and `selected-edge` = `#0674a6`** (brand-600) for checked controls, the focus
  ring and a chosen item's edge: white on it is 5.18:1, and it clears 3:1 as an edge on every ground
  (4.45 to 5.18:1).
- **`link`, `selected-label` and `selected-fill-foreground` = `#035a8a`** (brand-700) for links
  and Racing blue words: 6.37 to 7.41:1 on the four grounds, 6.55:1 on the selected-row tint over a
  card, 5.97:1 on a chosen item's muted fill.
- **In dark, `#08b2ea` (brand-400) is the checked mark itself**, with Racing blue's near-black on
  it (7.05:1), and `#5bccfe` (brand-300) is the link colour and a chosen item's words and edge
  (6.53 to 9.62:1).
- **A chosen item is one design in both themes**: a muted Racing blue fill (14% light, 24% dark), its
  words and its 1px edge in the blue at strength. Volt is the only full-strength fill on a page.
- **The primary button is Volt** in both themes, the near-black on `#c3f344` (13.17:1), edged in
  light by `action-stroke`, since the fill alone is under 3:1 on a light ground; its rules are
  design language 3.2.

### 3.4 Decision: gold means "pending", and only that

**Values superseded** by [visual foundation](visual-foundation.md), section 3.6 (owner, 2026-11-24):
the pending colour is gold `#ffcd47`, inked since 2026-12-20 in Racing blue's near-black `#001b39`
(11.42:1; design language 3), on the warm arc opposite Racing blue. The decision below, one hue with one
job, stands; the table is the measured result for the gold.

In stock OMV, `$omv-color-accent`, `$omv-color-warning` and the pending-changes banner are all
`#f8d400`: OKLab distance 0.0 between "accent" and "warning". A yellow chip could mean "selected",
"careful" or "not applied yet".

- **Gold keeps one job: configuration that is saved but not applied.** This is OMV's most
  distinctive piece of interface and the reason to keep the hue at all. `pending` was OMV's
  `#f8d400` with the coffee ink `#4d2e25` (8.31:1); it is now the warmer gold `#ffcd47`, as light as
  the lemon, with the near-black ink (11.42:1).
- **Warning moves to OMV's own dark orange `#f78f00`.**
- **Gold is not the accent.** The accent is Volt, with one job of its own, "do this" (design
  language 3.2; Cobalt from 2026-11-25 to 2026-12-20); shadcn's `accent` stays neutral (3.2). Volt
  and the gold are both light and warm-sided, so they never share a form: pending is the band or a
  labelled chip, the accent a button with a verb.

Is orange far enough from the gold, and from red? From `node tools/colour-audit.mjs distinct` (OKLab
distance x100; about 2 is one just-noticeable difference, and under 10 a pair needs its word or
icon):

| Pair               | Normal | Deuteranopia | Protanopia | Tritanopia | Greyscale lightness gap |
| ------------------ | ------ | ------------ | ---------- | ---------- | ----------------------- |
| pending / warning  | 14.5   | 12.1         | 15.8       | 15.2       | 12.5                    |
| pending / critical | 37.2   | 31.7         | 41.5       | 31.3       | 32.0                    |
| pending / ok       | 16.6   | **9.4**      | **7.3**    | 19.7       | 3.1                     |
| pending / unknown  | 18.3   | 18.9         | 17.7       | 11.0       | 7.0                     |
| warning / critical | 23.0   | 19.7         | 25.8       | 16.5       | 19.6                    |
| ok / warning       | 24.9   | 11.9         | 19.7       | 30.4       | 9.4                     |
| ok / critical      | 43.6   | 27.7         | 44.1       | 43.4       | 29.0                    |
| ok / unknown       | 16.7   | **9.5**      | 13.1       | 11.2       | 3.9                     |
| warning / unknown  | 19.4   | 17.6         | 19.6       | 19.6       | 5.5                     |
| critical / unknown | 33.5   | 26.3         | 37.8       | 33.3       | 25.1                    |

The suggestion holds: the gold and the orange stay apart under all three simulated deficiencies,
mostly on lightness (the gold is the lightest chromatic colour in the system, and the attention
colours step down in lightness from gold to orange to red). Two pairs fall under 10 and are carried
by form instead: **pending / ok** under deuteranopia and protanopia (pending is the band or a
status label with its own clock icon, never a bare dot), and **ok / unknown** under deuteranopia
(the reason the Unknown icon is a dashed ring and OK's a check: 5.5).

The status fills were chosen for this table, not for looks. With the stock green `#4cd964` and red
`#ff3b30` the green / red distance under deuteranopia is 11.7; a mid-lightness green tested during
tuning took it as low as 5.6. Keeping OK light and Critical dark (OKLCH lightness 0.84 against
0.55) is what gives 27.7, so the two states that matter most differ in lightness as well as hue.

### 3.5 Fill, foreground, label, stroke

Every chromatic family has members with different jobs, and each job has its own contrast bar.

| Member         | Job                                                                                                               | Bar                                                                                         | Example                  |
| -------------- | ----------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- | ------------------------ |
| fill (`x`)     | Solid buttons, the health ring's segments                                                                         | 3:1 only if it carries meaning alone; status fills never do (they are ringed by the stroke) | `bg-ok`, `bg-action`     |
| `x-foreground` | Words on the solid fill                                                                                           | 4.5:1 against the fill                                                                      | `text-action-foreground` |
| `x-label`      | Words in that hue on a ground or on the family's tint                                                             | 4.5:1 on every ground it lands on                                                           | `text-warning-label`     |
| `x-stroke`     | Outlines, rings and small icons; the amount of a meter past a threshold (5.6)                                     | 3:1 on every ground, and on `usage-empty`                                                   | `text-critical-stroke`   |
| `x-wash`       | A panel waiting on a decision (the job runner on `pending-wash`), never a tinted card, row or status capsule (10) | The label must clear 4.5:1 on the wash                                                      | `bg-pending-wash`        |

**Fills draw; labels are read.** The stock UI's commonest colour defect is a fill used as a word:

| Stock usage                                         | Ratio  |
| --------------------------------------------------- | ------ |
| Status green `#4cd964` as a word on white           | 1.84:1 |
| Warning yellow `#f8d400` as a word on white (stock) | 1.46:1 |
| Dark orange `#f78f00` as a word on white            | 2.36:1 |
| Status red `#ff3b30` as a word on white             | 3.55:1 |
| White text on the red fill                          | 3.55:1 |
| White text on the orange fill                       | 2.36:1 |

The new fills are no better as words (OK green on white is 1.55:1), and are not meant to be. A word
takes the `-label` member:

| Label                          | Light: page / surface / muted / muted-strong | Light: on its wash over surface | Dark: page / surface / muted / muted-strong | Dark: on its wash over surface |
| ------------------------------ | -------------------------------------------- | ------------------------------- | ------------------------------------------- | ------------------------------ |
| `ok-label`                     | 6.03 / 6.73 / 6.31 / 5.76                    | 6.37                            | 11.49 / 10.62 / 9.85 / 8.94                 | 8.12                           |
| `warning-label`                | 6.34 / 7.08 / 6.64 / 6.06                    | 6.28                            | 9.76 / 9.03 / 8.37 / 7.59                   | 7.22                           |
| `critical-label`               | 6.67 / 7.45 / 6.99 / 6.37                    | 5.91                            | 8.99 / 8.31 / 7.71 / 7.00                   | 7.74                           |
| `unknown-label`                | 6.43 / 7.17 / 6.73 / 6.14                    | 6.78                            | 9.80 / 9.07 / 8.40 / 7.63                   | 7.45                           |
| `pending-label` (ink in light) | 15.27 / 17.04 / 15.99 / 14.59                | 16.08                           | 13.17 / 12.17 / 11.28 / 10.24               | 8.82                           |

The washes are 14% (warning, critical, pending), 12% (ok) and 10% (unknown) of the fill. On every
ground, each status label clears 5.11:1 light and 6.02:1 dark on its own wash (foundation 3.5). The
light labels sit at one weight, 5.11 to 5.88:1 at their worst (foundation 3.6).

Status **fills are identical in both themes** so a state reads as the same state everywhere; the
labels and strokes flip.

### 3.6 Status and destructive actions

- **Never colour alone** (WCAG 1.4.1). Every status colour travels with its word, or with an icon
  whose shape differs per status. See 5.5 for the anatomy.
- **Same meaning, same treatment.** One status label (its icon and its word) per status, on every
  surface; where the word does not fit, the same icon with the word in its name (5.5).
- **Destructive is a form, not a status.** `destructive` (`#b7191c` with white, 6.63:1; in dark
  `#f66d67` with Racing blue's near-black ink, 5.93:1) is used only on the confirm button of an irreversible
  action, with a verb ("Wipe disk"). Critical is a status label or a ring with its word. The two
  never share a shape.
- **Blue is not a severity.** There is no blue "info" tier between OK and Warning.

### 3.7 Neutrals

**Superseded** for the ramp's values, the grounds and the tiers by [visual
foundation](visual-foundation.md), section 3.1. The rules below stand, with the new numbers.

- **One hue, low chroma.** The graphite ramp (design language 3, 2026-12-20; Sky's slate before)
  sits at OKLCH hue about 210 (median 211, no step more than 14 degrees off, and those only at the
  lightest steps, where chroma is 0.003 or less) with chroma 0.002 to 0.014. It leans toward Racing blue
  so the greys belong with the base, at a chroma low enough that they read as grey, not as blue
  metal.
- **Four grounds** (`page`, `surface`, `muted`, `muted-strong`) and **three reading tiers** plus one
  for placeholders: `foreground` (14.95 to 17.47:1 light, 12.58 to 16.17:1 dark), `muted-foreground`
  (6.37 to 7.44:1, 7.13 to 9.16:1), `tertiary-foreground` for captions and metadata (5.22 to
  6.09:1, 4.68 to 6.02:1), and `subtle-foreground` for placeholders and disabled text only (2.95 to
  4.19:1; exempt from 1.4.3 and never used for anything a reader needs).
- **Two borders.** `border` is a decorative divider (1.10 to 1.42:1, intentionally faint).
  `border-control` marks something you can operate and clears 3:1 on every ground (3.86 to 4.51:1
  light, 4.26 to 5.47:1 dark).
- **No pure black and no pure white for text.** White is the light card surface only.

### 3.8 Dark theme: re-derived, not inverted

- Every semantic token has its own dark value; nothing is produced by inverting or by a Material
  dark-palette function.
- Chromatic words and marks go **lighter and less saturated**; the grounds are deep graphite, the
  same family as light. Volt keeps one fill in both themes (design language 3.2).
- **Elevation**: superseded by [visual foundation](visual-foundation.md), section 6 (a lighter
  surface, an inner top highlight and a soft long shadow).
- WCAG 2 flatters dark pairs, so read the APCA column too. The dark pairs the audit lists as
  advisory are all labels, captions or button text, not body copy: `tertiary-foreground` (Lc 40 to
  43), `muted-foreground` on the darker grounds and washes (Lc 52 to 60), `critical-label` (Lc 57
  to 59), `warning-label` and `unknown-label` on their washes (Lc 58) and `destructive-foreground`
  (Lc 47). The accent's words are not among them since 2026-12-20. Set them at
  medium weight (500) or above; do not use them for running text.
- The same status must look like the same status in both themes.

### 3.9 Charts

- **Categorical: at most four series** (`series-1..4`). A fifth folds into "Other" or the chart
  becomes small multiples. **The hues and values are [visual foundation](visual-foundation.md),
  section 3.6, and design language 3.1**: blue, sea, magenta, and ink (light) or ice (dark) at the
  ends of the lightness ladder sit in the gaps between the scheme's hues, never on Racing blue, the Volt accent, the pending gold, the
  three status hues or violet, so a line can never be mistaken for an alarm.
- Each series clears 3:1 against the plot ground (page, surface or an inset): 3.38 to 13.65:1 light,
  4.85 to 16.34:1 dark. A single-series live chart draws in `trace` with its `trace-area` fill
  instead (foundation 3.2 and 8).
- **Series share one chroma and an even lightness ladder** so they survive colour-vision deficiency,
  but not every pair is safe on colour alone: in light, `series-1` / `series-3` falls to 5.6 under
  protanopia, and the trace beside `series-3` to 4.5 under deuteranopia (in dark `series-2` /
  `series-4` to 5.5 under protanopia). So **label
  lines directly** and give each series its own dash pattern or marker shape. The legend is never
  the only link.
- **Sequential (how full, how much): one hue by lightness**, Racing blue's usage step. Darker is more in
  light; lighter is more in dark.
- **Progress and amounts of a whole are filled, never outlined** (owner, 2026-11-26): the amount in
  `usage`, the rest in `usage-empty`, and no stroke round the track or the cells. This holds for
  every chart that shows how much of something is done or used; the anatomy and the numbers are
  in 5.6. Line charts are not amounts and keep their own rules.
- **Grey for context, colour for the series being discussed.**
- **Thresholds are status, with words.** A capacity meter is Racing blue; when it crosses a threshold the
  admin configured, the _label_ gains a Warning or Critical status label. The bar may take the
  status fill only together with that word.
- Chart text uses the text tokens, never a series colour.

### 3.10 Tints, alpha and gradients

- Alpha is safe on one known ground and unpredictable over variable ones. The audited washes are
  tokens, not `x/NN` classes: `ok-wash`, `warning-wash`, `critical-wash`, `unknown-wash` and
  `pending-wash` over each of the four grounds, `action-wash` (the accent at 40% light, 16% dark,
  behind accent words), `selected` (Racing blue at 9% light, 14% dark) for a selected row on `surface`
  and the map's plate on `page`, and the area fills and washes (the navigation's thumb is the area
  fill, design language 6.2). Any other combination must be added to the audit before it ships.
- **State layers** (hover, pressed) use the neutral steps (`muted`, `muted-strong`). Pick tonal step
  or overlay per component and do not mix them. A row that opens something takes no state layer:
  it highlights by form, a lift and an outline in its area's ink (5.2; owner, 2026-12-24), so its
  hover is never confused with the fill of a control in it.
- **Gradients**: superseded by [visual foundation](visual-foundation.md), section 3.4: four kinds
  are left, each audited at its stops: the area under a live line, the sign-in platter's sheen
  (owner, 2026-12-20), and since 2026-12-29 (owner, slice 33: "the app does feel a little too
  gray") the rail's navy gradient (`rail-ground`, the same in every area) and the area's tint at
  the top of the content (`area-tint`, the current area's hue at 8% light and 10% dark, fading to
  the plain page over 22rem). Everything read on the page clears its bar on the tint's top stop. No
  glow, no lit card, no gradient on a
  surface or a button (10). One glow is allowed (owner, 2026-12-20): a control that is on is lit.
  The chosen item of a group selector glows just past the track's edge (`shadow-selected`); a
  switch that is on, a ticked box and a chosen radio carry a smaller light (`shadow-selected-mark`).
  In dark the light is a brighter Racing blue than the fill. The light moves with the control: it slides
  with a selector's fill and fades in and out as a control turns on and off. A control that cannot
  be used has no light.

### 3.11 Contrast and colour-vision deficiency

- **WCAG 2.2 AA is the bar**: 4.5:1 for text; 3:1 for large text (24px, or 18.66px bold), for
  icons and marks needed to understand content, for the edge of a control (1.4.11), and for the
  focus indicator (2.4.11).
- **APCA is advisory**: body text wants Lc 75, secondary text Lc 60, large or bold text Lc 45.
- **Measure on real grounds**: `page`, `surface`, `muted`, `muted-strong`, the wash a label sits on,
  and the light it sits in. A value tuned on white fails on the page.
- About 8% of men have a red-green deficiency. The design does not depend on telling green from
  red by hue: lightness separates them, and words and shapes carry every status.

Current audit result (2026-12-29): **752 required pairs, 0 failures**, both themes (foundation
3.5). Thirty-seven text pairs pass 4.5:1 but sit under Lc 60 (the terminal timestamps at Lc 42 and 43,
and the dark pairs listed in 3.8, among them secondary text on the washes); all are labels,
captions, secondary text or deliberately subdued metadata.

---

## 4. Type, space and form

### 4.1 Typography

**Superseded** for the scale by [visual foundation](visual-foundation.md), section 4 (Sky's 15px
body, the seven named steps, compact density). The faces, numerals, units and zoom rules below stand.

- **IBM Plex Sans** for the interface, **IBM Plex Mono** for anything a user might copy or compare
  character by character (design language 4; Inter and Roboto Mono until 2026-12-20): device paths
  (`/dev/sda1`), UUIDs, mount points, IP addresses, SSH keys, log and task output. Fonts are bundled
  with the app; no font is fetched from a third party.
- **Tabular numerals** (`font-variant-numeric: tabular-nums`) for sizes, counts, percentages,
  temperatures and timestamps, so columns align and live values do not jitter.
- Scale before the re-founding (history; the plain steps keep their names, with `base` now 15px and
  `lg` 17px):

| Token       | Size | Use                                    |
| ----------- | ---- | -------------------------------------- |
| `text-xs`   | 12px | Captions, table metadata, count badges |
| `text-sm`   | 13px | Dense table cells, form hints          |
| `text-base` | 14px | Body, form labels, buttons             |
| `text-lg`   | 16px | Section and card titles (semibold)     |
| `text-xl`   | 20px | Page title (semibold)                  |
| `text-2xl`  | 24px | Dashboard figures                      |
| `text-3xl`  | 30px | The one headline figure on a tile      |

- Weights: 400 body, 500 labels and buttons, 600 titles. No lighter weights, no italics for
  emphasis, no all-caps and no letter-spaced labels anywhere: table headers, group labels and
  value labels are in sentence case (10).
- Line height 1.5 for prose and 1.25 for titles and figures. Prose lines stay under about 75
  characters.
- Sizes are in `rem`; the layout must survive 200% zoom and a user font-size change.
- **Units are stated and consistent**: binary sizes (GiB, TiB) with the unit always shown, one
  decimal place, a non-breaking space before the unit.

### 4.2 Space and density

**Superseded** for card padding, gaps, control and row heights by [visual
foundation](visual-foundation.md), section 5 (Sky, and Instrument's values as the compact density),
and for the vertical spacing of pages, sections and tables by 4.7. The base and the form rhythm
stand.

A 4px base (`--spacing`). Use the steps 4, 8, 12, 16, 24, 32, 48; nothing off the scale.

| Context                        | Value                                                                            |
| ------------------------------ | -------------------------------------------------------------------------------- |
| Control height                 | 32px default, 28px in table toolbars, 40px on the sign-in form                   |
| Table row height               | 36px default; 44px when the row is the main touch target on a narrow screen      |
| Card padding                   | 16px                                                                             |
| Gap between cards and sections | 16px within a group, 24px between groups                                         |
| Form field vertical rhythm     | 16px between fields, 4px between label and control, 4px between control and hint |
| Page gutter                    | 24px (16px under 640px wide)                                                     |

### 4.3 Radius, borders and elevation

**Superseded** for the radii and for elevation by [visual foundation](visual-foundation.md), section
6: controls 8px (11px squircle) and cards 12px (18px squircle) since the subtler corners of
2026-12-23, and raised and floating surfaces with soft shadows. The squircle rules (native CSS only, meters and count badges stay round, nothing
depends on the difference) stand.

- Radius: 6px for controls, 8px for cards and dialogs, full for meters, rings, count badges and
  removable filter tokens. One radius per kind of thing.
- **Squircle corners where the browser supports them.** Controls, cards, dialogs, menus and toasts
  take `corner-shape: squircle` inside `@supports (corner-shape: squircle)`. In 2026 only Chromium
  browsers support it; everywhere else the same elements keep ordinary rounded corners, and nothing
  may depend on the difference. A squircle corner of the same radius looks tighter than a round
  one, so the squircle radii are their own tokens, tuned by eye in `design/preview.html`. Components
  write `rounded-control` and `rounded-card`, which carry both radii; the squircle radii
  (10px and 14px) were approved by the owner on 2026-11-20.
- **Meters, rings and count badges stay round** (`corner-shape: round`). A status is not a pill
  (5.5, 10).
- **Native CSS only.** No squircle made with an SVG mask, `clip-path` or a background image: those
  cut off borders, shadows and the focus ring (4.6). Before shipping, check in a Chromium browser
  that the focus outline follows the squircle and still clears 3:1.
- **Pictures have no frame** (owner, 2026-12-07; [visual foundation](visual-foundation.md) 9). A
  picture, diagram, map or chart stands on the page ground with no card round it and takes the
  column's width. A card is for a group of controls saved together or a notice that must be seen.
- **Borders before shadows.** A card is a `surface` with a 1px `border`. Shadows are for things
  that float above the page (menus, popovers, dialogs, toasts) and nothing else.
- Three elevation levels only: flat, raised (menus and popovers, `shadow-md`), and modal
  (`shadow-lg` over the `scrim` token, which nothing is ever read on).

### 4.4 Icons

- **lucide** for small interface glyphs only (a disclosure's chevron, copy, close, eye, the external
  mark), 16px beside text and 20px standalone, stroke width 2, `currentColor`. Never for an area, a
  domain object or decoration. No arrow or chevron on a button or a text link (10).
- **The rail's area drawings** (`NavIcon`, design language 5): drawn for this interface, one per
  area, each the thing the area looks after as it looks on a NAS. A 24 grid, a 1.5 stroke with square
  ends and mitred corners, small radii, one closed plane in the area's fill. Never a stock pictogram
  (a grid of four squares, a puzzle piece, a sparkle, a CPU chip).
- **The custom set** (`Icon`, rethink 5.2) for domain objects and actions on them: disks by kind,
  file systems, RAID, ZFS, shared folders, people, groups, each service, each network interface
  kind, copy jobs, add-ons, the NAS; and create, share, mount, unmount, mirror, wipe, apply, undo,
  check health, sleep, wake, restart. A 24 grid, a 1.75px stroke at every size (16, 20, 24, and the
  32px `IconPlate`), outline in `currentColor` and one plane in `art-plane`; status and pending as
  a badge cut out at the bottom right (`badge`), an object's create mark the same way (`mark`).
  Decorative beside a word, named with `label` when alone. Action icons act out their action on the
  hover of the button they sit in and on success (rethink 7.7), never in lists or navigation.
- An icon-only button has an accessible name and a tooltip.
- Status icons differ by **shape**, not only colour: check-in-circle (OK), triangle with
  exclamation mark (Warning), octagon with cross (Critical), dashed or hollow circle (Unknown),
  clock-with-arrow or similar (Pending).
- No emoji as icons, no multicolour icons, no sparkle, wand, star or "AI" glyph, no icon used as
  decoration beside a title. A status icon before a title is not decoration: it carries the state.

### 4.5 Motion

**Superseded** by [visual foundation](visual-foundation.md), section 7 (the motion tokens, named
easings and the catalogue). The reduced-motion rule stands and is stricter there.

- Motion explains a change of state; it never entertains. Durations are 120ms (hover, focus),
  180ms (menus, toasts) and 260ms (dialogs), with one ease-out curve.
- **A state loops; an event plays once** (owner, 2026-12-07; [visual foundation](visual-foundation.md)
  7.2). A motion that shows something going on now runs for as long as it holds: a service that is
  on flows along its line, a spinner turns beside words that say work is running. A motion that
  answers an event (a page or a picture arriving, hover, press, a save, a result) runs once and
  rests. Nothing pulses, breathes or blinks, skeletons included (10).
- Live values (temperatures, throughput) update in place without animation.
- Under `prefers-reduced-motion: reduce` every duration is zero (the tokens do this) and
  indeterminate progress is shown as a static label ("Working...") with a non-moving indicator.

### 4.6 Focus

- Every interactive element shows a **2px `focus-ring` outline with a 2px offset** on
  `:focus-visible`. It clears 3:1 against all four grounds (4.36 to 5.09:1 light, 8.15 to 10.48:1
  dark). The top bar has no ring of its own any more: it sits on the page ground.
- The ring is never removed, never replaced by a colour change alone, and never clipped by an
  `overflow: hidden` parent.
- Focus order follows reading order. Opening a dialog moves focus into it; closing returns focus to
  the control that opened it.

### 4.7 Spacing shows the hierarchy

The owner, 2026-11-28: the pages read crammed, the Disks table worst, because everything on them sat
at one rhythm. Space is how a page says what belongs together. Four steps, one per level of the
hierarchy; each is a token (`--space-*`) and a spacing utility (`gap-line`, `mt-pair`, ...), and each
follows the density:

| Step      | Separates                                                                                                                                                  | Comfortable | Compact |
| --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- | ------- |
| `line`    | The lines of one thing: a disk's model and its serial, a cell's second line                                                                                | 4px         | 2px     |
| `pair`    | A thing and what belongs to it alone: a title and its subtitle, a section heading and its lead, a table and its toolbar or note, a status and its sentence | 8px         | 6px     |
| `group`   | The things inside one section: paragraphs, an alert, fields, a heading block and its content                                                               | 16px        | 12px    |
| `section` | The sections of a page, and the page's header to its first section                                                                                         | 56px        | 36px    |

- **Each step at least doubles the one under it,** so a reader sees the levels without counting
  pixels. Nothing between two things on a page uses a gap off this scale.
- **The page is built from the layout pieces** in `react-ui-components`, so every page takes the
  rule from one place:
  - `Page`: the page's header, then its sections, a section step apart. A section with no heading
    straight under the header (a list page's table) sits two group steps under it instead, since it
    has no heading to open it.
  - `PageHeader`: the parent page's link, the title (`text-title`, 28px) and its subtitle a pair
    step apart; then the intro, the status line and the page's own actions a group step apart.
  - `PageSection`: its heading (`text-section`) and lead a pair step apart, then its content a group
    step under them. It is a `section` named by its heading. A heading is never followed by a
    section step, and never preceded by less than one.
  - A part of a section (`PageSection headingLevel={3}`, or a bare `h3` among a section's
    children) has its heading at the body size, semibold, and sits two group steps under what comes
    before it, so it reads as a part of its section and not as one more paragraph.
  - `PairStack`: a table with its toolbar and note, or anything else that belongs to one thing.
- **Tables** take their row height from the density alone: cells `py-cell-y` (14px, compact 8px),
  the header `py-head-y` (10px, compact 6px). A cell's padding is never overridden. A block under the
  first line in a cell sits a line step under it (`TableCell` does this), so a row reads as one disk
  and the next row as the next.
- **Inside a panel or a card** the same steps apply at their own scale: the panel's padding stands
  in for the section step around it.
- The dashboard keeps its own composition (2026-11-28, the owner: "The Dashboard is fine"). Its
  pictures and readings ("Right now", the NAS map, the temperatures) stand on the page ground with
  no frame (owner, 2026-12-07), a section step apart; what needs the person, the first steps, the
  Shortcuts and This NAS keep their panel, and the panel's padding stands in for the section step.

---

## 5. Components

Principles, not specifications. A component that needs something this section does not cover gets
the rule written here first.

### 5.1 App shell and navigation

**Superseded** for the top bar's ground by [visual foundation](visual-foundation.md), section 10,
and for the navigation by [design language](design-language.md) 6 (2026-12-20). The stacking order
and the skip link stand.

- **Top bar** on the solid page ground with a hairline under it (no identity bar, no frosted blur):
  the product mark and name, the host name as plain text, the pending-changes indicator,
  notifications, "Classic", and the user menu. Nothing on the bar looks like a filled button; its
  controls are the `plain` variant.
- **One place for the classic interface** (owner, 2026-12-23: the repeated "… in the classic
  interface" links had become white noise). "Classic" in the top bar, always right before the
  account menu, opens the page the reader is on in the stock interface, in a new tab
  (`TopBarClassicLink`; the targets are in `navigation/classicPage.ts`); a page with no stock page
  opens the stock start page. It is a `plain` control of the bar's height: the word and the
  external mark from 1024px, the mark alone from 640px. Under 640px the account menu has the same
  item instead. Its name says where it goes: "Classic interface: open this page (opens in a new
  tab)".
- **No page links to its own stock page.** A page keeps an inline link to the classic interface
  only for a task this interface cannot do yet, and then the link names the task ("Schedule
  scrubs", "Set file permissions"), never "… in the classic interface", with the external mark. A
  footer line that names what is missing ("Import, quotas and SSH keys are in the classic
  interface.") stays as plain text, with no link. A menu or index entry that opens in the stock
  interface keeps its "Classic" tag and the external mark.
- **A rail and an index** (design language 6), in one `nav` named "Main navigation", grouped as OMV groups
  it (System, Network, Storage, Services, Users, Diagnostics) so existing users find things, with
  the dashboard first and Account and Add-ons after. The **rail** is a floating pill (owner,
  2026-12-29), dark graphite in both themes (it carries the `dark` class), lifted off a dark page
  by a lighter graphite, a hairline edge and the floating shadow, set in 0.75rem from the top bar,
  the window's foot and its leading edge (the shell keeps it inside the window whatever bands show
  above it), with fully round ends: one disc per area with its
  drawing alone. The area's name is the control's accessible name and shows in a small dark label
  beside the pill on hover and keyboard focus (never on a touch screen; hidden from assistive
  technology). A tile that shows pages is a disclosure button (`aria-expanded`, `aria-controls`); a
  one-page area is a link.
  The **index** beside it lists one area's pages under the area's name, with no folding groups. It
  shows the current page's area until the reader presses another tile; the dashboard has none.
- **Where the reader is**: on the rail, a disc in the area's fill under the current drawing, with a
  small notch in the rail's ground on the pill's edge pointing at the index; the two glide to a new
  area on the spring. In the index, a filled thumb in the area's fill, inset with a gap, under the
  current page, that slides when the place changes; the current page's words in the area's ink at a
  heavier weight, and `aria-current`. No bar on a leading edge (10), and no other marker. A page that exists only in the classic interface says so with a short word and the
  external-link mark.
- **A plugin's own pages** (owner, 2026-12-25). While the reader is anywhere in a plugin whose
  home has pages under it, the index nests those pages under the plugin's entry: indented on a thin
  guide line in the neutral rule, a step smaller, the page shown on the thumb; the plugin's entry
  stays a link to its home and reads as the place that holds the page (body ink, semibold, no
  thumb). Every page of such a plugin, its home included, also carries the bar of its pages under
  the title (`SectionNav`): the home first with the plugin's icon and a rule after it, the page shown
  on the area's filled thumb. It wraps onto more rows at every width, so no page is hidden past the
  edge (owner, 2026-12-29: the row that scrolled sideways on a phone hid half the pages); under
  40rem of page width its items are a step tighter, so six fit in two rows on a 390px phone. It is
  navigation (`aria-current`), never tabs. The breadcrumb stays as a second way back. The ZFS
  plugin's pages hang under the ZFS page, which starts their bar.
- **Two groups under one entry** (owner, 2026-12-29). An entry's nested list may hold its objects
  first (the pools under "ZFS", the arrays under "RAID") and then its job pages, the second group
  after a short hairline in the neutral rule with room above it (`NavIndexItem separatorBefore`).
  Any entry may nest, a built-in page as well as a plugin. An object's name is the user's own
  ("tank", "md0"): it is text, and it breaks anywhere rather than widen the column.
- Under 1024px wide the same pill and index sit in a drawer, which always shows an index.
- Until 2026-12-20 this was a side navigation on `page` whose groups folded, with the current item
  in the `selected` tint. Upstream OMV 8's Material sidebar has the same shape, so it went.
- **What stacks under the top bar**, in this order and never side by side: the top bar; the
  unencrypted-connection notice (UI-12), which stays for the whole visit; the pending-changes band
  (5.8), which comes and goes. Both bands are full width and in the page flow, not fixed, so they
  never cover a focused control (6); only the top bar may be sticky, and it carries the pending
  indicator, so nothing is lost when the bands scroll away. A skip link to the main content is the
  first focusable element on every page.
- **The unencrypted-connection notice reads as a notice, not as the frame** (owner, 2026-11-28: it
  was "easy to see as background noise"). `NoticeBanner tone="warning"`: the raised ground between
  two rules in `warning-stroke`, the lock icon in `warning-stroke`, the first sentence ("This
  connection is not encrypted.") semibold in `warning-label`, the rest in the body ink, and the HTTPS
  link. No wash and no orange fill: a wash is never a status ground (3.10), and a filled band would
  outshout what needs the person on the dashboard. The pending band keeps its gold.
- One page title per page, in the content area. Breadcrumbs only below the second level.
- **Breadcrumbs show the whole trail** (owner, 2026-12-29: "the breadcrumb experience is barely
  usable"; this replaces the parent-only rule of 2026-11-25). Every page above this one, from the
  top, above the page title: "ZFS" › "tank" over "tank/media". A small chevron in the tertiary ink
  stands between two pages, hidden from assistive technology and turned round right to left. Each
  page is a link in the link colour at medium weight, underlined on hover and focus; its target is
  24px tall, about 36px on a touch screen, without growing the header. There is no crumb for the
  current page, which the title already names, and an item marked `current` renders nothing. On a
  narrow screen the trail wraps onto more lines and never truncates a name. It is a `nav` named
  "Breadcrumb" holding an ordered list.
- The address bar always reflects where you are, but a URL only ever _selects a view_. See 7.

### 5.2 Data tables

- The default presentation for disks, file systems, shares, users and jobs.
- Header on `muted`, in sentence case, regular weight, in the secondary ink; sortable columns marked
  with an arrow that shows the sort direction and states it to assistive technology (`aria-sort`).
- Rows on `surface`, separated by `border`. No zebra striping (it fights the selected and hovered
  states).
- **A row that opens something is one target** (owner, 2026-12-07): its name is a `RowLink`, a
  real link stretched over the row, so pointing anywhere on the row lights it and pressing it opens
  the page. The name reads as the row's title (body ink, medium weight, no underline) and shows no
  hover of its own; a chevron at the row's end says it opens. Hovered, the row **highlights by form,
  never by a shade** (owner, 2026-12-24: shading "causes confusion with other items in rows that
  also have shading on hover"): it stands on the raised shadow without moving (owner, 2026-12-24:
  a 2px lift offset the row's words), a 2px outline in its area's ink goes round it at its radius
  (inside it, so the table's edge never clips it) with a small glow of that ink reaching inward
  from it, its title, icon and chevron take the area's ink, the icon grows to 1.12 and the chevron
  moves 4px: 120ms in, 80ms out, by opacity, scale, shadow and outline only, so neither its words
  nor its neighbours move and a fast pass leaves no trail. Pressed, the shadow goes and its title
  takes the deep ink
  (`area-<name>-title`; foundation 7.2, "Row hover"). Under reduced motion it is the outline, the
  glow and the ink alone. Hover fills stay for the controls in a row and for selection. No bar or edge on the
  leading side (10, item 13). A row that opens nothing has no hover, even with buttons in it, so a hover
  never promises a click. Keyboard focus shows the
  same colour with no movement, and the focus ring goes round the
  row, inside it. Any other control in the row (`RowControl`) stays pressable. **A row that opens
  nothing has no hover at all.** **Selected** is the `selected` tint plus a checked checkbox. A row
  is never selected by colour alone.
- **One row, one destination** (owner, 2026-12-23: "the row is linked to a page except for the 4th
  column"). A row that opens a page holds no other link and no link-styled text. The names in it (a
  pool, a file system, an array, a disk, a folder, a user, a group) are plain text, in the mono or
  name face where they have one, never the link colour or an underline. The cross-links are on the
  page the row opens: a disk's "Used for" names its pool, array or file system as text in the Disks
  list, and links each on the disk's page. The row's actions stay, as buttons: neutral buttons, a
  "…" menu, and an action that goes to a page drawn as a small neutral button ("Add a file system").
  A list's "Show 4 more" (`CellList`) is a disclosure in the secondary ink with a chevron, not a
  link. A row that opens nothing may keep links in running text. The app's tests fail on a second
  link or link-styled text in a row that opens a page (`src/test/rowLinkGuard.ts`, after every test).
- A row's icon stands on the row with no tile (`RowIcon`), as an area's icon does: the outline in the
  row's ink, the closed shapes in the area's fill.
- Numbers right-aligned with tabular numerals; identifiers in mono; status as its icon and word in
  its own column. A row's state is never a coloured edge.
- Actions that apply to a selection live in a toolbar above the table and are disabled, with a
  reason in the tooltip, when they do not apply. Destructive actions sit apart from the rest.
- Loading shows skeleton rows of the right height. Empty shows an empty state (5.9). An error shows
  the error in place with a retry control. A stale table never looks current: show when it was last
  refreshed if it is not live.
- **A narrow table stacks** (owner, 2026-11-28: columns squeezed to a word's width help no one).
  Under 40rem of its own width (a phone, or a narrow column on a wide screen) the header goes and
  each row becomes a block; a sortable table keeps its sort buttons as one row above the blocks. The
  row's name is its title, at the top. A short status sits beside it, never a sentence. Every other
  column is a line under them that says the column's word, then its value, and a line with no value
  is left out. Every table gives each cell its place (`TableCell` `narrow`, `label`), says each fact
  once, and never builds a phone layout of its own. Cell minimum widths apply only when the table
  does not stack (`unstacked:`).
- **A table that does not fit stacks too, and never cuts a column off** (owner, 2026-12-23: real
  data showed tables cut off at the card's edge). The table measures itself and takes the first
  layout that fits: the columns with each row's actions as buttons on one line; the columns with
  the actions in one "…" menu per row (`RowActions`, the same words); the stacked blocks, whose
  lines flow into columns in a frame 40rem or wider. Size each column from its content: a minimum
  width for a column of sentences, one line (`nowrap`) for a device, a size or a state, at most two
  lines for a model name. A list in a cell shows two lines and "Show N more" (`CellList`).
- **A row draws what it says** (owner, 2026-12-24: the Disks table was "boring to look at"). A row
  leads with its thing's icon (`RowIcon`); the Disks list adds the disk's kind under its device as
  a word (Hard disk, SSD, NVMe SSD, eMMC or SD card), each use that is a thing as a chip with its icon (a pool, an
  array, a file system, the system), as text in a hairline frame and never pressable, a moon beside
  a disk that is spun down, and a hot temperature in the warning or critical ink with its icon and
  the word ("46 °C, hot"), never colour alone. A temperature that is fine stays in the secondary
  ink. A kind that is not known yet shows the plain disk and no word.

### 5.3 Forms and validation

- Label above the control, always visible. A placeholder is an example, never the label.
- **Help is visible text with one home** (owner, 2026-12-23: "too many (i)"; it replaces "Explanations
  wait behind an (i)", 2026-12-07). Sort every explanation into four kinds. A **rule** (what the
  control accepts: a format, a range, a separator, what an empty field means) stays under the
  control, always in view, at most one sentence (`FieldRule`, `FieldHint kind="rule"`, a field's
  `hintKind="rule"`). A **must-see** item (a warning, a consequence at the moment it applies, a
  status, a count, a value that changes as the reader types) stays where it applies (`FieldHint
kind="must-see"`, `hintKind="must-see"`, `PageSection leadVisible`, a row's `warning`, a line
  beside the button it is about). A **note** (what a setting does, why the reader would change it,
  what is specific to openmediavault or internal to Linux) goes to its help home (`FieldHint`, a
  settings row's `about`, `PageSection lead`, `FormSection note`, `PageHeader about`, `FormHeader
about`, `HelpNote`). Text that repeats its label, or explains a standard NAS term, is cut. Ask of
  every note: "Can the reader enter a wrong value without this?" If yes, it is a rule.
- **The help home.** Where the page has room beside its content (a settings page, `Page
help="auto"`, whose region is 900px or wider), the notes stand in the help margin, in page order,
  and the setting in focus or under the resting pointer marks its note; hover only marks, it never
  shows or hides words. Where there is no room (a phone, a narrow window, 200% zoom, a list or object
  page, a create form, a dialog), each note stands under its owner, shown while the reader presses
  **Show help** in the page's or the dialog's header. The choice is kept in the browser as a
  preference (UI-13); it starts pressed in a create form and in a dialog that adds something. A page
  with no notes has no margin and no button. A note is one or two plain sentences and never starts
  with its label's words; it holds no link (a link the reader needs is a link on the page). More
  than about 12 notes on a page is a label problem: fix the labels first. Each control's
  `aria-describedby` reads its rule, note and error. No (i), (?) or help bubble is used anywhere:
  the lint refuses `Explain`, `ExplainText`, `HelpPopover` and `GlossaryTerm`. See
  [help-margin.md](help-margin.md).
- **Draw it where a picture says it.** A page's purpose is a picture beside its title (who
  connects, what passes, the NAS: `FlowPicture`); a page and its main sections carry their area's
  icon (`AreaTile`), which stands on the page with no tile behind it: the outline in the area's
  ink, its closed shapes filled with the area's fill tint (an open line, such as a tick or a
  person's shoulders, stays a line). The sentence the picture replaces is cut, or becomes the page's
  note.
- **Validation errors** use the `critical-label` text colour and the `critical-stroke` edge, with
  an icon and a message below the field that says how to fix it, linked with `aria-describedby`. A
  red border alone is not an error message. Validate on blur and on submit, not on every keystroke.
- Required fields are marked in words ("Required") or with an asterisk that is explained once.
- **Saving a form does not apply it.** After a save, the pending banner appears (5.8). The save
  button says "Save", not "Apply".
- **Secrets** (passwords, keys, tokens, shared secrets) are masked, have a deliberate reveal
  control, are never pre-filled with the stored value, and are never echoed back in a toast, a URL
  or a confirmation dialog. An existing secret is shown as "Set" with a "Change" control.
- Disabled controls say why, in a visible line beside them (a must-see item). Prefer hiding what
  can never apply on this NAS and disabling what could.
- **A switch only switches** (owner, 2026-12-24: "toggles ... overloaded in function (one expands,
  the other turns off/on)"). A switch or a tick changes one setting. It never opens, shows or hides
  anything: settings that depend on it stay in view, directly under it, and are disabled while it is
  off (`SettingDependents`), with one short line under the switch that says why ("Turn on Share over
  SMB to change these.", `SettingReason`), never one line per row. They keep their values, and they
  read as unavailable (owner, 2026-12-24): words in the disabled ink, a switch that is on shows a
  neutral track with no Racing blue, fields and selects flat on the muted ground, and a chosen radio
  or segment keeps a neutral mark or fill, never the selection wash. Show more
  and advanced are disclosures with a chevron (`Disclosure`, `MoreOptions`), never a switch. A whole
  protocol's options that mean nothing while it is off are still shown, disabled and compact; a
  question that only an entry asks (NFS's "Which computers?") stands in view, inert, until the
  switch is on. A consequence of the switch (its warning, what saving will do) may still come and
  go under it; a row never does.
- **One right edge.** Every switch and every small control at the end of a row stands in one
  control column at the group's inline end (`SettingGroup`, `SettingRow`), whether the row is a
  parent or a dependent. A dependent shows its dependence by its place under the parent and an inset
  of its label only; no vertical rule beside the group and no indent that moves the control. A
  two-column settings form (`ServiceSettingRow`) keeps its controls on its one column edge the same
  way. Sections of one page that hold switches use one measure, so their switches line up as well.
- **One divider.** The rules between rows are drawn by the group, never by a row or a wrapper, so
  every rule of a group starts and ends at the same x. Anything else in the group (a fact, a button
  that needs the row's width) is a `SettingRow` without a control and stands between the same
  rules.
- **A schedule repeats, so it has no calendar.** A day is chosen with `DayChoice`, a grid of buttons
  seven to a row: the weekdays in one row (short words, each named in full), the days of a month
  laid out like a month's page with no month named. Under 17rem it is five to a row. The chosen day
  is filled edge to edge and the fill slides, as on a segmented choice; unavailable, the fill stays,
  neutral and unlit. How often and
  the time stay lists. A time takes only the precision the setting is stored with: whole hours for
  disk self-tests.
- **Group selectors have no gap** (owner, 2026-12-20): the segmented choice, the day choice, the
  values choice, page tabs and quick filters. The chosen item's fill meets the bounding border on
  every side, has no corners of its own, and the track clips it, so at the ends it follows the
  border's rounded corners. The edge is drawn under the fill and the fill covers it, so the chosen
  item is one solid shape with no grey line over it. In dark the fill is Racing blue 550 with white
  words, deep enough that it is not the brightest thing on the page. The focus ring is drawn as on a
  button, 2px outside the item, so the track does not clip; an item at a corner of the track takes
  that corner's rounding, so its hover fill follows the border too. The track keeps its height.

### 5.4 Destructive-action confirmation

For anything that destroys data or cuts access: wiping a disk, deleting a file system, a share, a
user or a certificate in use, resetting configuration.

- A modal dialog that **names the exact object** ("Wipe disk `/dev/sdb`, WDC WD40EFRX, 3.6 TiB")
  and states the consequence in one plain sentence, including what depends on it ("2 shared folders
  use this file system").
- **Type-to-confirm** for the irreversible ones: the user types the object's name. The confirm
  button stays disabled until it matches.
- The confirm button is `destructive`, carries a verb and the object ("Wipe disk"), and is never
  the default focus; focus starts on Cancel. Enter does not confirm.
- Colour is never the only signal: the dialog has a warning-shape icon, a title that states the
  action, and the typed confirmation.
- No "don't ask again" on a destructive confirmation.

### 5.5 Status labels and health indicators

One anatomy per status, used everywhere:

- **Status label** (`StatusLabel`): the status icon and the status word, both in `-label`, 14px
  medium. No capsule, no wash, no edge: a pill is kept for a removable filter token or a count
  badge (10).
- **Icon alone** (`StatusDot`, where the word does not fit, such as a compact tile): the same icon,
  with the word next to it or in an accessible name plus tooltip. There is no coloured disc. **Unknown
  is a dashed ring**, because OK and Unknown are close under deuteranopia (3.4).
- **A healthy thing shows no mark beyond its word**, and often not even that: status marks appear
  where they say something.
- The words are fixed: **OK, Warning, Critical, Unknown**, plus **Disabled** and **Stopped**, which
  use the Unknown treatment with their own word. Do not invent synonyms per page.
- A roll-up shows the worst state of its children and says how many ("1 of 4 disks: Critical").
- Unknown is never rendered as OK, and "no data yet" is never green.

### 5.6 Capacity meters and everything that shows progress

**Filled, never outlined** (owner, 2026-11-26). Anything that shows progress or an amount of a
whole is drawn in two fills and nothing else:

- **The amount is `usage`**, Racing blue.
- **The rest is `usage-empty`**, a graphite: `#c7cfd0` light (OKLCH 0.849 0.009 206), `#404a4c` dark
  (0.401 0.013 211).
- **No stroke** round the track, the ring or the cells. The amount is read against the rest, so that
  pair carries the value (WCAG 1.4.11): 3.21:1 light, 3.78:1 dark.
- The rest only has to show on its ground, not to pass a bar: page 1.42 and card 1.58 in light, page
  2.07 and card 1.91 in dark.

It covers capacity meters, segment bars, progress bars, task and job progress, the first-steps
progress, a password-strength line, and a level drawn against a fixed range, such as a temperature
gauge. A level with no whole (a temperature column on a chart) is a filled bar with no track.

- **Always paired with numbers**: "3.1 TiB of 3.6 TiB (86%)", tabular.
- The bar is Racing blue. Crossing an admin-configured threshold adds a Warning or Critical status label
  beside the figure; only then may the amount take the status colour, and never without its word.
  It takes the status **stroke**, not the fill, because it must clear 3:1 on the rest:
  `warning-stroke` 3.07:1 light, 3.86:1 dark; `critical-stroke` 3.70:1 light, 3.17:1 dark. The fills
  do not (the warning fill is 1.49:1 on the rest in light, the critical fill 1.69:1 in dark).
- **The first-steps progress** keeps the accent (rethink A4), at its `action-label` step: 10.77:1
  light (the ink), 7.05:1 dark (the Volt fill) on the rest.
- **No reading** is not empty: a dashed outline in `unknown-stroke` with the Unknown icon, never an
  empty track. **Loading** is the still `muted-strong` skeleton step. The Unknown grey fill is close
  to the rest (5.0 apart), so it never stands for one.
- In compact density the capacity meter is counted out in cells: used cells in the amount's colour,
  empty cells in `usage-empty`, with gaps between them and no edge.
- **Space used is one plain meter** (owner, 2026-12-23: "I'm sure these segments are supposed to
  mean something, but I have no context"). `SegmentBar` draws what the capacity meter draws: one
  rounded track, one fill in the usage blue, and the administrator's warning level as a thin tick
  in the body ink across the track, reaching past it so it reads on its ground (in dark the body ink
  is 2.11:1 on the fill, so the reach carries it). Each size keeps one fixed width, so a list's
  values and ticks line up. A value above 0 always shows at least 4px of fill. The warning level is
  written above the tick in a row and on a page, is the tick's tooltip in a cell, and is in the
  meter's words everywhere. The twenty segments of 5% (journal 2026-11-27) are gone.
- It is exposed as a `meter` (or `progressbar`) with `aria-valuenow`, `aria-valuemin`,
  `aria-valuemax` and a text alternative.

### 5.7 Long-running tasks and log output

- A task (installing updates, building an array, a file-system check) has a title, a state (Waiting,
  Running, Succeeded, Failed, Cancelled) as a status label, a progress bar where progress is known,
  elapsed time, and a cancel control where cancelling is safe. Waiting is a step in a list that has
  not started yet because an earlier step is still running ([UX audit](ux-audit.md), R5). It uses
  the Unknown treatment with its own word, as Disabled and Stopped do (5.5); it is never pending
  gold.
- **Output is shown on the terminal pair** in both themes: `terminal` ground, `terminal-foreground`
  text (15.62:1 light theme, 16.56:1 dark), `terminal-muted` for timestamps (5.81 and 6.16:1), IBM
  Plex Mono 13px. The text takes the graphite text tiers, with no green tint, since green is OK's
  hue (foundation 3.6); nothing in the output is coloured as a status. In dark, where the ground is
  nearly the page's, the frame has a 1px `terminal-edge` (graphite-750, 2.07:1 on the page,
  decorative); in light the dark block needs none. Blank lines before the first words are not drawn.
- **Output is text.** It is rendered as text nodes, never as HTML. ANSI colour codes are stripped
  or mapped to a fixed, audited set; they are never passed through.
- The view follows the tail while the user is at the bottom and stops following when they scroll
  up. There is a copy control and a download control.
- A task survives navigation: leaving the page does not cancel it, and a running task is reachable
  from the top bar.
- When a task ends, the result is announced through a polite live region and stays on screen until
  dismissed.
- **A text page that reads as a report** (a plugin's statistics, such as the ZFS plugin's ARC
  Stats: headed sections of aligned labels and figures) is drawn as one: sections under their
  headings, figures aligned and right-aligned, a percentage with a small meter in the usage blue.
  "Show as text" shows the text as it came; Copy always copies the text. Text that does not read
  as a report stays in the code-type block (slice 16).
- **Command output as a report** (slice 17). The same reading applies wherever a page shows a
  command's finished output: the S.M.A.R.T. full report, RAID details (mdadm), a ZFS pool (zpool
  status) and file system (zfs list and zfs get), file system details (dumpe2fs), the diagnostic
  report, a certificate's OpenSSL text, and the SMB, SSH and NFS status. A column table (a header
  of names over aligned rows) is a real table with its header row, figures right-aligned in tabular
  figures and a tree's names indented by depth; cells keep to one line and a table wider than its
  place scrolls sideways in its own frame, never the page, also on a phone. A key printed under a
  table (smartctl's flags) stays under it as printed. A state word (ONLINE, DEGRADED, PASSED,
  active sync) is a status label, word and icon. `zfs get` rows are properties with where each value
  comes from as a note. Chapters (smartctl's `=== START OF ... ===`) hold the sections opened inside
  them as parts. Lines that read as neither labels nor a table (block groups, the diagnostic
  report's raw parts) stay as their lines in a code-type block. A long flat list of values reads
  down two lists side by side on a wide page. Text is cleaned as the terminal block cleans it
  (escape sequences and bidirectional overrides go). The toolbar is "Show as text", Copy and, where
  the page offers it, Save; "Show as text" holds for that kind of output for the visit. Live
  streams (a task's output, a running job, a wipe, a log) stay in the terminal block, since their
  lines arrive one by one.
- **The loading screen** is the sign-in stage with the form replaced by the steps (Checking your
  session, Reading the system, Opening the dashboard). Each step ticks only from a real reply. The
  card's light loops while loading and the disk's head moves one track per step; the screen fades
  once into the page; under reduced motion only the ticks change. After sign-in the form changes
  into the steps in place, so nothing on the stage moves (slice 16).

### 5.8 The pending-changes banner

OMV's signature, and the only place the pending gold appears at size. Its colours are
[visual foundation](visual-foundation.md), section 3.6: gold `#ffcd47`, inked in Racing blue's near-black
(navy until 2026-12-20).

- A full-width band on `pending` with `pending-foreground` text, directly under the top bar, shown
  whenever there are saved-but-unapplied changes. It is not dismissible while changes are pending.
- It says what is pending in words ("3 pending changes: SMB, SSH, Network"), with **Apply** and
  **Undo** controls that carry the count ("Apply 3 changes", "Undo 3 changes"). "Undo" is the one
  verb for discarding pending changes everywhere, the job runner included; the backend method is
  still `Config.revertChangesBg`. Buttons on the band are outlined in the ink; the gold is the
  ground, not the button. Apply is the inverse pair (gold words on the ink, 11.42:1).
- Undo asks first: a plain confirmation that names what is lost ("The saved changes to SMB, SSH
  and Network are discarded"), focus on Cancel, no typing, since nothing on disk is lost.
- Apply opens a confirmation that lists the affected services and warns when applying may cut the
  current connection (network and web-server changes).
- The item that is pending carries a small pending mark (the pending icon with `pending-stroke`,
  3.27 to 3.97:1 light) and, as text, `pending-label`.
- The top bar's pending count (a count badge, the one pill on the bar) is the gold edged in
  `pending-stroke`, so it clears 3:1 on the light page where the gold alone does not (1.34:1).
- While changes are being applied the band shows progress, both controls are unavailable, and a
  "Show progress" control opens the apply task's output. Unavailable, the controls are dashed
  outlines in the ink, never faded: the ink at partial opacity over the gold is an unaudited
  khaki.
- If applying fails, the band says so and its first offer is "Try applying again" (UX audit R7);
  Undo stays available.
- The same indicator sits in the top bar, so the state is visible when the band is scrolled away.

### 5.9 Empty states

- One sentence saying what belongs here and one primary action to create it. An icon is optional
  and neutral.
- An empty table caused by a filter says so and offers to clear the filter.
- "No disks found" and "could not read disks" are different states and look different.
- A plugin's list page that is empty says so from its own title ("No snapshot jobs yet.") and,
  when the plugin offers Create, "Add the first snapshot job to see it here." with Create; with no
  Create, "The ZFS plugin has nothing to list here." (slice 16).

### 5.10 Toasts

- For confirmation of something the user just did ("Shared folder saved") and for background
  results. Never for an error the user must act on (that goes in place, or in a dialog), and never
  the only record of a failure.
- Neutral `surface` with an icon; a status toast uses the status icon and word, not a filled
  status ground.
- Polite live region; errors are assertive. Auto-dismiss after about 5 seconds only for
  confirmations; anything with an action or an error stays until dismissed. Dismissible by
  keyboard, and timing pauses on hover and focus.
- Toast text is plain text and never contains a secret or raw server output.

---

## 6. Accessibility

The bar is **WCAG 2.2 level AA**. In particular:

- **Contrast**: section 3.11, enforced by the audit.
- **Never colour alone** (1.4.1): status, selection, validation, required fields, links in running
  text (underlined), chart series.
- **Keyboard** (2.1.1, 2.1.2): everything is operable without a pointer; no trap; menus, dialogs,
  tabs and tables follow the WAI-ARIA Authoring Practices patterns. Use the Base UI primitives rather
  than hand-built ones.
- **Focus visible and not obscured** (2.4.7, 2.4.11): section 4.6. Sticky bars must not cover the
  focused element.
- **Target size** (2.5.8): at least 24 by 24 CSS pixels, including icon buttons in dense tables;
  44 by 44 where touch is the main input.
- **Dragging** (2.5.7): anything draggable (dashboard tiles, column order) has a non-drag
  alternative.
- **Reflow and zoom** (1.4.10, 1.4.4): usable at 320 CSS pixels wide and at 200% zoom without
  two-dimensional scrolling, except inside data tables, which scroll in their own region.
- **Reduced motion** (2.3.3): section 4.5.
- **Names, roles, values** (4.1.2) and **status messages** (4.1.3): live regions for task results,
  save confirmations and validation summaries.
- **Authentication** (3.3.8): the sign-in and one-time-code forms allow paste and password
  managers; one-time-code fields use `autocomplete="one-time-code"`.
- **Consistent help and no redundant entry** (3.2.6, 3.3.7).
- **Language**: all strings come from the translation catalogue; layouts tolerate text 40% longer
  than English and do not rely on word order.

Check each screen in light and dark, in greyscale (`filter: grayscale(1)`), and with the browser's
deuteranopia and protanopia emulation. In greyscale every status must still be identifiable.

---

## 7. Security rules for the UI

The normative requirements are in [`docs/05-security.md`](../05-security.md).
The rules below are the ones that shape components; where the two differ, that document wins.

1. **No `innerHTML`, no `dangerouslySetInnerHTML`.** Everything from the server (names, comments,
   device labels, log lines, error messages, task output) is rendered as text.
2. **No server-provided HTML or Markdown is rendered, at all** (UI-2). There is no sanitiser
   and no "rich text from the API" component; a sanitiser is a thing that can be bypassed, and
   nothing in a NAS console needs one. Help text and documentation are part of the build.
3. **No navigation to a target supplied by the server or by the URL** (UI-3). No open
   redirects, no `returnUrl` parameter of any kind (after login the app goes to a fixed route), no
   `window.open` of an API-supplied address. External links are fixed in the code, open with
   `rel="noopener noreferrer"`, and are visibly external. The classic interface's pages are
   literal paths in the hash form (`navigation.ts`); a plugin page's comes from the checked plugin
   index and is kept only as a plain path of this server (`classicHref`).
4. **No route may derive an API call from URL parameters.** A URL selects a view; it never names an
   operation, a method or its arguments. Every state-changing request follows an explicit user
   action on the page.
5. **Secrets are masked and never echoed**: section 5.3. They are never written to the URL,
   browser storage, logs, analytics or error reports.
6. **No inline scripts or styles**, so the content security policy can forbid them. No third-party
   scripts, fonts, images or analytics; the console makes no request to any other origin.
7. **Templating never evaluates data.** No client-side template engine is run over server data, and
   no string from the server is ever passed to `eval`, `new Function` or a template compiler.
8. **Destructive actions** follow 5.4 (UI-8).
9. **Error messages are plain and safe**: show the server's user-facing message as text; never a
   stack trace. (`rpc.php` returns no correlation identifier, so there is none to show.)

---

## 8. Adding or changing a colour

1. **Name its job** from the table in 2.1. If none fits, it does not get a hue.
2. **Give it its place in the scheme** of [design language](design-language.md) 3 and [visual
   foundation](visual-foundation.md), section 3.6: the Racing blue base, the attention arc opposite it,
   OK beside it, the areas' arc, or a gap between them. Words on a light fill are Racing blue's
   near-black. No violet. A colour with no place in the scheme does not come in.
3. **Reuse a family.** If a new one is unavoidable, give it the full shape (fill, foreground,
   label, stroke) with light and dark values. Build values in OKLCH so the hue stays put:
   `node tools/colour-audit.mjs oklch 0.63 0.12 205`.
4. **Declare it in `design/tokens.css`** as a primitive plus semantic roles, hex only.
5. **Add its pairs to `PAIRS`** in `tools/colour-audit.mjs` in the same change: every ground the
   colour can land on, with the right bar (`text`, `ui`, or `deco` with the reason). If it must be
   told apart from another colour, add the pair to `DISTINCT`.
6. **Run the audit.** `contrast` must exit 0. A new hue within 10 of an existing one with a
   different meaning, in any column of `distinct`, needs a non-colour cue wherever both can appear.
7. **Look at it** in `design/preview.html` (mirror the token there) and in the app: both themes,
   greyscale, deuteranopia.
8. **Update the numbers in this guide** that the change affects.

### Running the audit

```
node tools/colour-audit.mjs                # contrast + distinct + neutrals
node tools/colour-audit.mjs contrast       # exit 1 if a required pair fails; add --quiet for CI
node tools/colour-audit.mjs distinct       # status, brand and series under simulated CVD
node tools/colour-audit.mjs neutrals       # hue drift and chroma of the graphite ramp
node tools/colour-audit.mjs legacy         # the stock OMV palette's measured defects
node tools/colour-audit.mjs measure '#fff' '#5dacdf'   # one ad-hoc pair
```

`contrast --quiet` belongs in the test target so a token change that breaks a pair fails the build.
The script needs only Node; it has no dependencies. Colour-vision deficiency is simulated with the
Machado, Oliveira and Fernandes (2009) matrices at full severity; APCA uses the 0.0.98G-4g
constants. Both are approximations: the simulation is a guide to which pairs need a second cue, not
proof that a pair is safe.

---

## 9. Checklist

- [ ] Every chromatic element names one of the five jobs (section 2); the rest is neutral.
- [ ] Racing blue is the only interaction hue and Volt only says "do this", only as a fill; no lime
      words in light; a control's hover is neutral, a row's its lift and area outline, never a shade; one filled accent per
      region.
- [ ] It would not pass for the stock OMV 8 interface or for a generated page (design language 2).
- [ ] The pending gold appears only for pending configuration; nothing else is gold or yellow.
- [ ] Every colour has its place in the scheme of design language 3; ink on a light fill is
      Racing blue's near-black; no violet, indigo or purple.
- [ ] Status hues mean only status; there is no blue "info" severity.
- [ ] Words use `-label` (or `-foreground` on a solid fill); fills and strokes are not text colours.
- [ ] Every status has its word or a distinct icon shape; Unknown is a dashed ring; greyscale and
      deuteranopia views still tell the states apart.
- [ ] `node tools/colour-audit.mjs contrast` exits 0; advisory pairs are labels, not body text.
- [ ] No literal colours, raw palette classes or primitives in components.
- [ ] No gradients but the four of foundation 3.4 (the area under a live line, the platter's sheen,
      the rail's navy, the area's tint); alpha tints only on the audited grounds.
- [ ] None of the twenty habits of section 10, checked element by element: is it here because this
      screen needs it?
- [ ] Charts: at most four series, directly labelled, each with its own dash or marker; no status
      hues, Racing blue, Volt, violet or the pending gold in a series.
- [ ] Both themes checked; dark is not an inversion.
- [ ] Focus ring visible on every control, on every ground, including the top bar.
- [ ] Keyboard-only pass of the screen; targets at least 24 by 24.
- [ ] Destructive actions: named object, typed confirmation, focus on Cancel, verb on the button.
- [ ] Sizes, counts and times use tabular numerals; identifiers use mono.
- [ ] Nothing from the server is rendered as HTML; no secret is echoed; no URL parameter drives an
      API call.
- [ ] No openmediavault logo artwork; the product is labelled as a community plugin.

---

## 10. The generated look: what we never do

The owner, 2026-11-25: twenty habits mark a design as generated by a machine rather than made for
its screen. None of them is used anywhere: not in the library, the lab prototypes or a page. This
section overrides every other section of this guide, the [visual foundation](visual-foundation.md)
and any spec that asks for one of the habits.

The test behind all twenty: **a habit is used because it is the default look, not because the
screen needs it.** For any decoration, ask what it tells the person that nothing else on the screen
does. If the answer is nothing, it goes.

| #   | Never                                                                                                                        | Instead                                                                                                                                                                                                                                                                                                                                                                                |
| --- | ---------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | An arrow or chevron glyph on a button or a text link                                                                         | The words say where it goes ("Sharing settings"). Kept: the chevron of a disclosure (it shows open or closed), the chevron at the end of a row whose whole surface opens it (owner, 2026-12-07: the sign at rest that the row opens), the external mark on a link that opens a new tab (it warns of the tab), and icon-only previous and next in pagination where the words do not fit |
| 2   | Separators between words or values: `·`, `•`, `\|`, `/`                                                                      | A sentence with commas ("92 % used, 290 GiB free"); separate labelled values (label over value, or a fact list); or a real gap between distinct cells. Metadata that only repeats what the screen already shows is removed, not reformatted. Kept: the chevron between the pages of a breadcrumb trail (5.1, owner 2026-12-29), a sign of the way down, not a mark between values      |
| 3   | Eyebrows: small uppercase, letter-spaced labels above headings, sections, values or columns                                  | Sentence case at the size the job needs. A section has a real heading. A value has its label in sentence case, regular weight, secondary ink, beside or above it. Table and map column headers are in sentence case. Where the content explains itself, no label at all                                                                                                                |
| 4   | Cream, beige, paper or other warm off-white grounds                                                                          | The graphite neutrals (design language 3)                                                                                                                                                                                                                                                                                                                                              |
| 5   | Italic for emphasis in a heading or in copy, the one slanted word in a headline                                              | Emphasis comes from the words and from weight                                                                                                                                                                                                                                                                                                                                          |
| 6   | Sparkle, magic wand, stars or "AI" glyphs                                                                                    | The icon of the actual thing or action                                                                                                                                                                                                                                                                                                                                                 |
| 7   | Everything in a card                                                                                                         | Regions sit on the page ground, separated by space and their heading; groups inside a region by alignment and, where needed, a hairline rule. A card (a raised or outlined surface) is only for a thing the person handles as one unit: a dialog, a menu, a popover, an item whose whole surface opens it, a form being filled                                                         |
| 8   | The word "quiet", in copy or in a design document describing a style ("a quiet button", "quiet text")                        | Plain, secondary, subdued, or what it is: "secondary text", "a text button", "the `plain` button". The one exception is the drive's acoustic mode, "Quiet, slower"                                                                                                                                                                                                                     |
| 9   | Numbers on sections, headings or steps as decoration; a stepper rail                                                         | First steps are a checklist: a tick when done, an empty circle when not, the next one's button in the accent. Forms have no "1. 2. 3." sections. Numbers stay only where order is the content (a RAID disk order, a priority)                                                                                                                                                          |
| 10  | Anything that pulses, breathes or blinks; green "live" or "online" dots                                                      | A live readout says once, in words, how often it updates, or says nothing. A healthy thing shows no dot at all; a status mark appears only where it says something. Skeletons stand still. Drawings of disks have no light. The one thing that repeats is a spinner beside words that say work is running                                                                              |
| 11  | Ambient light, radial glows, blurred colour shapes or frosted-glass blur behind headings or regions                          | Plain grounds. The sticky top bar is the solid page ground with a hairline under it                                                                                                                                                                                                                                                                                                    |
| 12  | A display serif or a fashionable display face                                                                                | One sans family (IBM Plex Sans) and one mono (IBM Plex Mono), design language 4. The compact density's old working name "Instrument" is never shown                                                                                                                                                                                                                                    |
| 13  | A coloured left edge (a border, a bar or a `::before` strip) on cards, rows, alerts, callouts or the current navigation item | A row's state is its leading status icon and its coloured state word; a card's, the status icon before its title (`CardTitle tone`). The current navigation place has its area's filled thumb, its ink and a heavier weight (design language 6.2)                                                                                                                                      |
| 14  | Rows of same-shaped tiles: an icon, a title and a line of text, three across                                                 | Say it in the place it belongs: an add-on the map already shows is a row of the map; any other add-on is one line in the NAS's facts. Live readouts are one line of figures of different widths, not boxes                                                                                                                                                                             |
| 15  | Pills near the headline, and status drawn as a pill everywhere                                                               | The answer sentence and what needs the person carry it; the map shows status in place. A status is its icon and a coloured word (`StatusLabel`), no capsule. A pill is kept only for a removable filter token or a count badge                                                                                                                                                         |
| 16  | The word "real" in copy ("real-time", "real data", "the real thing")                                                         | Say what it is ("live"), or nothing                                                                                                                                                                                                                                                                                                                                                    |
| 17  | Made-up figures: trends, "uptime 99.9 %", invented history, counts the backend does not give                                 | Every figure on screen comes from a backend read named in the contract. A prototype's model names the source method of each figure. Fixtures stay plausible and agree with each other                                                                                                                                                                                                  |
| 18  | Fragments set as sentences ("Holds the system." "Not in use yet." "All OK." "None yet.")                                     | Either a label that is part of a field ("Shared folders: none") or a complete sentence that tells the person something ("This drive holds the system itself, so it keeps no shared folders."). A headline is a full short sentence ("Everything is working.", "Four things need you.")                                                                                                 |
| 19  | Sections fading or rising in, on scroll or on entrance                                                                       | Content is there when the page is. Motion answers the person's action or a change of state. Two exceptions the owner approved, each played once and never on scroll: the NAS assembling on the first visit and on "Show me around", and a page's blocks entering once each time a page opens (2026-12-29; foundation 7.2). A data refresh never animates                               |
| 20  | Dithered gradients, noise or grain                                                                                           | Flat grounds; where the owner asked for colour in the frame (2026-12-29), one smooth hue: the rail's navy and the area's tint, both audited (foundation 3.4)                                                                                                                                                                                                                           |

Also out, for the same reason: gradient fills on surfaces and buttons, glassmorphism, oversized
rounded corners on everything, emoji in copy, and decorative large numbers. Design language 2.2 adds
the cues the owner banned on 2026-12-20: violet, indigo or purple anywhere; any multi-hue gradient;
glow halos; gradient text; mesh or blob grounds; the default kit look; emoji in headings; bento
grids for their own sake; hype copy ("unlock", "supercharge", "seamless", "effortless"). Four
gradients are left (foundation 3.4): the area under a live line, which shows the data; the sign-in
platter's sheen, light on a disk; and, since 2026-12-29 (owner, slice 33), the rail's navy and the
area's tint at the top of the content, each one hue, which give the frame its colour.

### 10.1 What the system does about it

- **Tokens and the stylesheet.** There is no ambient-light token or utility, no `animate-pulse`,
  `animate-ping`, `animate-bounce` or breathing keyframe, and no blur step (`backdrop-blur-*` and
  `blur-*` generate nothing). `animate-spin` is the one repeating motion. The tests of
  `css-ui-style` fail if any of these comes back.
- **Components.** `StatusLabel` is the status (its icon and word); `StatusPill` is its deprecated old
  name, and `StatusDot` draws the icon, not a disc. `Card` no longer takes a lit or tinted state:
  `tone` on a `Card` is deprecated and paints nothing, and `CardTitle tone` leads the title with the
  status icon. `CardChevron` is deprecated and renders nothing. The button variant is `plain`;
  `quiet` is its deprecated alias. Table headers, menu, select and palette group labels, chart and
  map labels are sentence case and regular weight. Skeletons, loading tracks and an indeterminate
  progress bar stand still. The top bar is solid with a hairline, the page has no glow, the drive
  bay has no lights and no gradient, and a page's blocks enter once per opening (owner, 2026-12-29;
  `Page`, `Entrance`), while a data refresh never animates: no block enters again and no figure
  rolls again (`CountUp` counts once). `Breadcrumbs` renders the whole trail of pages above this one, a chevron between two pages (5.1);
  `BreadcrumbItem current` is deprecated and renders nothing. The jump highlight (`animate-arrive`,
  the ring round what a link, search or the command palette jumped to) appears once, holds still for about a second and fades; under reduced
  motion it is shown still for a second and removed without the fade. It never flashes or repeats.

### 10.2 How to check

- Search the change for `·`, `uppercase`, `tracking-`, `letter-spacing`, `border-inline-start`,
  `border-l`, `border-s` on a coloured edge, `before:` strips, `animate-pulse`, `animate-ping`,
  `radial-gradient`, `blur`, `italic`, `sparkle`, `rounded-full` around a status, and for "quiet" and
  "real" in copy; for `violet`, `purple`, `indigo` and `fuchsia`; and for "unlock", "supercharge",
  "seamless" and "effortless".
- Look at every screenshot and ask of each element: is it here because this screen needs it?

---

## 11. Words: Simplified Technical English

Every string in the interface follows ASD-STE100 (Simplified Technical English), about 80% strict
(owner, 2026-12-06: "more words doesn't mean better"). The aim is text that reads right the first
time. Fewer words help only when the sentence still sounds like a person wrote it: a clipped
fragment that must be read twice is worse than a longer sentence (owner, 2026-12-07). This section
overrides any wording in a spec, a design document or the catalogue.

### 11.0 The reader

The owner, 2026-12-11: the reader installed openmediavault. They put Linux on a machine, booted it
and found this interface, so they know their way around a NAS. Earlier copy was written for someone
who struggles with a desktop computer. That was wrong. This section overrides every older audience
statement: the "newcomer" walk in `redesign-rethink.md` P.1 and P.4, "no Linux knowledge assumed"
in specs, and plain-word names in the catalogue.

**What the reader knows:** NAS, disk, partition, file system (EXT4, Btrfs, XFS), RAID levels and
ZFS layouts, SMB, NFS, SSH, rsync, shares, users and groups, permissions, IP addresses, DHCP, DNS,
gateway, MTU, VLAN, device paths such as `/dev/sda`, and mount points.

**What the reader may not know:** Linux internals. That is systemd units, `fstab`, `mdadm`, `zpool`
commands, `smb.conf` options, NFS export options such as `no_root_squash`, POSIX ACLs and cron
syntax. It is also how openmediavault works: saving and then applying, and what an apply restarts
or cuts.

1. **Use the standard term as the name.** SMB, NFS, SSH, Rsync, RAID 1, RAID-Z2, EXT4, DHCP, MTU,
   share, user, group. Do not put a plain-word name in front of it: "SMB", not "Windows and Mac
   sharing (SMB)". Add a short gloss after the term only where the term alone does not say what a
   choice does: "RAID 5 (single parity)".
2. **Show identity values on the first view.** The device, the file system type, the mount point,
   the address. They identify the thing, so they are not hidden behind a "technical" switch.
3. **Explain only what the reader cannot know.** The save-and-apply loop, what a change cuts, what an
   option does when its name hides it, and behaviour internal to Linux. Do not explain what SMB, RAID 1
   or DHCP is. Put such explanations in a note (5.3), not in the working column.
4. **Competent is not careless.** Destructive actions still say exactly what is lost. Warnings and
   consequences stay in view, and a wipe still names the disk and its serial number.
5. **Do not talk down.** No reassurance where nothing is at risk ("Nothing changes until you press
   Create"). No "Which should I choose?" for standard choices. No describing a well-known client
   ("Kodi and other media players use it").
6. **STE still applies.** It was made for maintenance technicians. Plain sentence structure does not
   mean plain vocabulary.

**Guided, not taught** (owner, 2026-12-11, approving the sample below): the reader knows NAS boxes
but may need a little guidance through this one. Make it easy, convenient and obvious to navigate.
Guidance means the next step is plain to see: a clear primary action, a link to where a fix lives,
a status that says what to do. It does not mean explaining the terms.

**Sample for the competent reader** (approved by the owner, 2026-12-11):

| Before                                                                                       | After                                                                    |
| -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| Windows and Mac sharing (SMB)                                                                | SMB                                                                      |
| Linux sharing (NFS)                                                                          | NFS                                                                      |
| Copy jobs (rsync)                                                                            | Rsync jobs                                                               |
| Mirror (RAID1)                                                                               | RAID 1 (mirror)                                                          |
| Standard (EXT4), recommended                                                                 | EXT4 (recommended)                                                       |
| The way Windows and Mac computers open shared folders (SMB). Linux computers can use it too. | (cut: the reader knows SMB)                                              |
| Share with Linux computers and media players / Kodi and other media players use it (NFS).    | Share over NFS (no hint)                                                 |
| Share with Windows and Mac computers                                                         | Share over SMB                                                           |
| Windows and Mac computers cannot open it because sharing has stopped.                        | SMB clients cannot open it because the SMB service has stopped.          |
| Windows and Mac computers cannot open it after you apply. The files stay.                    | SMB clients lose access when you apply. The files stay.                  |
| 3 people can read and change files.                                                          | 3 users can read and write.                                              |
| Only the built-in admin account can sign in. Add people and then give them access here.      | Only admin can sign in. Add users and then give them access here.        |
| Only people with a key can sign in. Add your key before you apply.                           | Only users with a public key can sign in. Add your key before you apply. |
| A "Technical columns" switch hides the device, the file system type and the address          | The columns show at once. The switch goes                                |

### 11.1 Read it as the user

These come first. A string that passes every other rule and fails one of these is wrong.

1. **Write a sentence a person would say.** Read it aloud. If it sounds clipped or you must read it
   twice, rewrite it. Join two short sentences when one is the reason for the other ("It is turned
   on but has stopped, so computers cannot connect to it.").
2. **Lead with the intent: the action or the thing the user cares about.** The main clause comes
   first; a condition, a place or a time comes after it. "Checking the disk health will wake any disk
   that is sleeping", not "Disk health is read only when you ask". "Computers can only read the
   files over NFS", not "Over NFS, computers can only read the files". "All files are lost if one
   disk fails", not "If one disk fails, all files are lost". "Use the classic interface to import a
   pool", not "To import a pool, use the classic interface".
3. **Leave out what is implied or does not change what the user does.** No "this is read-only", no
   "which takes a few seconds", no repeat of the title, the picture or the save bar.
4. **No word that reads two ways.** "Read only when you ask" reads as "read-only". Pick another word.
5. **A technical tone, never a chatty one.** The reader runs a NAS: do not greet them, cheer them
   or talk down to them. Headings name the thing: "System", "Live usage", "System map", "Setup
   checklist", "Account", not "This NAS", "Right now", "Your NAS", "First steps" or "Your account".
   Form sections are nouns ("Name", "Access", "RAID level"), not questions ("What is it called?").
   Say "needs attention", not "needs you". No "Welcome to", "so far", "Show me around".
6. **Few commas.** A comma usually means two ideas share one sentence. Put the result first and
   the cause after it with "because" and no comma: "Computers cannot connect to it because it has
   stopped", not "It has stopped, so computers cannot connect to it". Write "and then" for
   "then", "like" or "such as" with no commas around it, and split a sentence in two rather than
   add a comma clause ("..., which ..."). Keep commas only in lists of three or more and in data
   lines (model, serial number, size).

### 11.2 Limits

The limits are guides that catch rambling text. Never cut a sentence into fragments to meet one.

| Text                              | Limit                                                 |
| --------------------------------- | ----------------------------------------------------- |
| Page answer (the first sentence)  | 1 sentence, about 12 words                            |
| Heading, button, label, menu item | at most 5 words; a button is a verb and its object    |
| Help text under a field           | 1 sentence, about 15 words; none if the label says it |
| Instruction                       | 1 action, about 15 words, imperative                  |
| Description                       | at most 20 words a sentence                           |
| Notice or "What to do now"        | a 1-sentence cause, then numbered steps               |
| Dialog body                       | at most 2 sentences: what is lost, what stays         |
| Error                             | what failed, then what to do                          |

### 11.3 Rules

1. **Active voice, simple tenses.** "Save the changes", not "The changes will be saved". "Will" is
   fine for what happens next ("will wake"). Use "can" and "cannot", not "could not", "is able to"
   or "may".
2. **Imperative for steps.** One action a sentence. Number the steps when there are two or more.
3. **No filler.** Cut "just", "simply", "please", "currently", "any more", "a while", "in order
   to", "note that", and hedges.
4. **No conditions in a sentence where a state can show them.** Show "Off" and its consequence, not
   "If it is off, then ...".
5. **One reassurance, where loss is feared.** "The files stay." once, beside the action that seems
   to delete them. Never in a status line.
6. **The standard term is the name** (11.0, rule 1): "NFS", not "Linux sharing (NFS)". A gloss,
   where one is needed, comes after the term and only once a page.
7. **No idioms, no phrasal verbs where a verb exists**: "start" not "fire up", "find" not "look
   up". "Turn on" and "turn off" are the exceptions (see 11.4).
8. **Sentence case, full stops on sentences, none on labels.**

### 11.4 One word, one meaning

| Use               | For                                    | Not                                   |
| ----------------- | -------------------------------------- | ------------------------------------- |
| turn on, turn off | a service, a feature, a share option   | enable, disable, activate, switch on  |
| start, stop       | a job, a check, a running task         | run (as a noun), fire, kick off       |
| save              | store a change on the NAS              | submit, commit, OK                    |
| apply             | make saved changes take effect         | save (for this), activate, deploy     |
| delete            | data is gone                           | erase, destroy, remove (for data)     |
| remove            | only the setting goes; the data stays  | delete (for this), unlink, detach     |
| wipe              | erase a disk                           | format, clean, delete (for a disk)    |
| disk              | the hardware                           | drive, device (in copy)               |
| file system       | where files are kept on a disk         | drive, volume, partition (in copy)    |
| shared folder     | a folder that the NAS shares           | folder alone, when it is ambiguous    |
| share             | an SMB or NFS share of a shared folder | export (for SMB), mount (for a share) |
| user, group       | an account and a group on the NAS      | person, people, account, member       |
| computer, client  | a computer that connects to the NAS    | machine, device, box                  |
| NAS               | this server                            | server, system, box                   |
| open              | a person or computer reads a folder    | access, reach, mount (for a person)   |
| cannot            | a fact                                 | could not, is unable to, may not      |

### 11.5 Before and after

| Before                                                                                                                                                                                                                                             | After                                                                                                                   |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Disk health is read only when you ask. It wakes sleeping disks, which takes a few seconds.                                                                                                                                                         | Checking the disk health will wake any disk that is sleeping.                                                           |
| Welcome to nas. / No problems found so far. / Right now                                                                                                                                                                                            | nas / No problems found. / Live usage                                                                                   |
| Over NFS, computers can only read the files.                                                                                                                                                                                                       | Computers can only read the files over NFS.                                                                             |
| It is on, but stopped. Computers cannot use it.                                                                                                                                                                                                    | It is turned on but has stopped, so computers cannot connect to it.                                                     |
| Updates finish when the NAS restarts. Restart it from the power menu of the classic interface.                                                                                                                                                     | Restart the NAS to finish installing updates. Use the power menu in the classic interface.                              |
| After the changes are applied, no shared folder can be reached from Windows or Mac computers: 3 folders are shared now (Films, Music, Photos). The files stay on the NAS, and each folder keeps its sharing options for when you turn it on again. | Windows and Mac computers cannot open Films, Music and Photos after you apply the changes. The files and settings stay. |

### 11.6 How to check

1. Read every changed string on the screen, at 390 px and at desktop width, as the user. Apply
   11.1 first.
2. Run `node tools/copy-check.mjs`. It flags filler words and very long text. It cannot tell if a
   sentence reads well, so a clean result does not mean the copy is done.
