---
name: design-language
description: The design language of the openmediavault web interface, "Graphite, Racing blue and Volt" (2026-12-20) - how to apply it in practice - graphite neutrals, the Racing blue interaction hue, the Volt lime accent and its budget, IBM Plex type, the rail's drawn area icons, the rail + index navigation, the two tests (not upstream OMV 8, not generated) and the banned generated cues. Triggers on look and feel, a new screen or component, the navigation, the rail or the index, icons, palette or accent choices, typography, "does this look like upstream OMV", "does this look generated" or "does this look AI", and design reviews.
---

# Applying the design language

This skill is **how to work in the language**. The decisions and their reasons are in
[docs/design/design-language.md](../../../docs/design/design-language.md) ("design language N" means
its section N). It wins over the visual foundation and the style guide on the palette, the type, the
icons and the navigation; the `UI-*` rules in `docs/05-security.md` win over all of them.

This skill never restates a value or a contrast number. Values live in `design/tokens.css`; numbers
come from `node tools/colour-audit.mjs` and are quoted in the design documents. Colour mechanics are
in the `colour-theory` skill, token and component mechanics in `design-system`, screen design in
`uiux-design`.

---

## 1. The two tests

Ask both of every screen, component, icon and line of copy. A yes to either is a defect, whatever
else is right about it.

1. **Would this pass for the stock OMV 8 interface?** Upstream now uses Material 3: OMV's sky blue,
   blue-metal greys, iron-grey filled buttons, steel-blue selection, a yellow and a cobalt, Inter and
   Roboto Mono, Material icons and a sidebar with expandable groups. Anything that brings one of those
   back makes the two interfaces look alike (design language 2.1).
2. **Would this pass for a generated page?** If it is the default a kit or a model would produce
   (violet, glass, a gradient headline, three icon cards, Inter with lucide on everything), it does
   not belong (design language 2.2).

## 2. Working in the palette

- **Start neutral.** Build the screen in graphite grounds and text tiers first. Add colour only
  where it does one of the jobs in design language 3.1, and name the job.
- **Racing blue is "you can interact with this".** Links, selection, checked controls, the focus ring,
  the live trace, usage, the map path and the mark. Never the primary action and never a surface.
- **Volt is "do this", and it is scarce.** Before you place it, find the one action this region
  expects. That is the only filled Volt in the region. Check the viewport: at most three accent
  elements. Volt is only a fill, with ink on it (`action-foreground`). In light, accent words are
  `action-label` (ink) on the Volt wash and the edge is `action-stroke`; a lime word is a defect.
- **Volt beside OK or pending is told apart by form**: a button with a verb against an icon with its
  word, or against the gold band or a labelled chip. Never a bare Volt dot or line.
- **Where the reader is takes Racing blue, the same in every area** (owner, 2026-12-29: the
  per-area hues are retired): the current rail tile (a light, shaded disc with the drawing in the
  near-black), the current page in the index (the selection's thumb), the page's icon, title and
  sections. No area has a hue of its own; never add one.
- **Status hues and the gold mean what they always meant**; they did not change.
- **No violet, indigo or purple, ever**, and no multi-hue gradient.
- Need a colour that is not there? Go through `colour-theory` section 11 and the audit first. A new
  colour takes a place in the scheme or does not come in.

## 3. Working in type

- `font-sans` (IBM Plex Sans) for everything; `font-mono` (IBM Plex Mono) for what a person copies or
  compares character by character: device names, paths, addresses, UUIDs, keys, log output.
- Use the named steps (`text-title`, `text-section`, `text-body`, ...); never a size off the scale.
- `tabular-nums` on numbers that align in a column or update in place.
- Sentence case. No uppercase labels, no letter-spacing, no italic emphasis. Weight and words do the
  emphasis.

## 4. Working with icons

- **An area** on the rail: a `NavIcon` drawing (design language 5). A new area gets a new drawing of
  the thing it looks after, as it looks on a NAS: 24 grid, 1.5 stroke, square ends, mitred corners,
  small radii, one closed plane marked `data-part="plane"`.
- **A domain object or an action on it**: the custom `Icon` set.
- **A small interface glyph** (chevron of a disclosure, copy, close, external mark): lucide.
- Never a stock pictogram: a grid of four squares, a puzzle piece, a sparkle, a wand, a CPU chip.
  If the first icon that comes to mind is the one every generated dashboard uses, draw the object.
- An icon beside a word is decorative (`aria-hidden`); an icon alone has an accessible name.

## 5. Working with the navigation

- The navigation is `RailNav` with `NavRail` and `NavIndex` from `react-ui-components`
  (`nav-rail/`), composed in the app's `MainNav`. Do not build another sidebar, a folding group or a
  second menu.
- A new page goes into its area's index. A new area is a new tile, in the order of design language
  6.1, with its own drawing; it takes the one palette like every other area.
- The rail is a floating navy pill, always dark (the `dark` class), its navy the same in every
  area (owner, 2026-12-29). Check what you put on it with the dark tokens on both of its gradient
  stops, in both themes.
- The current place wears the filled, inset thumb, which slides: on the rail the light disc, the same
  circle as the hover veil; in the index `selected-fill`. Do not add a second marker (an edge, a
  dot, an underline).
- Keep the accessibility contract of design language 6.3: one `nav` named "Main navigation", disclosure
  buttons with `aria-expanded` and `aria-controls`, `aria-current` on the current place.

## 6. Banned, in short

The owner's twenty (style guide 10): arrows on every button; dots between words; eyebrows; cream
grounds; one italic word in a headline; sparkle icons; everything in a card; "quiet"; numbered
sections in the interface; pulsing green dots; blurry glows; Instrument Serif; coloured left borders;
three icon cards in a row; pills above the headline; "real"; made-up stats; two-word sentences;
sections fading in on scroll; dithering.

And for this language: violet, indigo or purple anywhere; blue-to-purple or any multi-hue gradient;
glass, frosted blur, glow halos; gradient text; mesh or blob grounds, grain; the default kit look
(Inter, lucide everywhere, slate-500 text, rounded-xl cards with ring offsets); emoji in headings;
bento grids for their own sake; hype copy ("unlock", "supercharge", "seamless", "effortless").

## 7. Checklist

Use design language 8. In short:

- [ ] Not upstream OMV 8; not generated.
- [ ] No violet, indigo, purple or multi-hue gradient.
- [ ] Volt only as a fill with ink, one per region, at most three per viewport; no lime words in
      light; apart from OK and pending by form.
- [ ] Racing blue only for interaction and identity; graphite for everything else.
- [ ] Plex Sans and Plex Mono only; mono for identifiers; tabular figures where numbers align.
- [ ] Rail icons drawn to the rules; lucide only for glyphs; no stock pictogram.
- [ ] Navigation through the rail + index with its accessibility contract.
- [ ] `node tools/colour-audit.mjs contrast` exits 0.
- [ ] Seen in both themes and both densities, at 390px and at desktop width.
