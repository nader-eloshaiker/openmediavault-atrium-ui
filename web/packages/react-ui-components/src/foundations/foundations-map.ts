// SPDX-License-Identifier: GPL-3.0-or-later
// Where each thing the stylesheet configures stands on the Foundations pages, and what it is for.
// The entries themselves are never listed here: they come from css-ui-style's generated manifest
// (scripts/foundations.mjs reads the CSS). This file only sorts them into groups and says the job of
// each group, a utility or a file, in the words of the style guide and the design language. A token,
// utility, variant or file that no group takes fails foundations.test.ts.
import manifestJson from "@atrium-ui/css-ui-style/foundations.json";

// ─── The manifest ─────────────────────────────────────────────────────────────────────────────────

export interface Declared {
  where: string;
  value: string;
}

export interface Token {
  name: string;
  namespace: string;
  key: string;
  files: string[];
  inline: boolean;
  value: string;
  reads: string[];
  parts: Record<string, string>;
  classes: string[];
  overrides: Declared[];
}

export interface Variable {
  name: string;
  file: string;
  declared: Declared[];
  readBy: string[];
}

export interface Utility {
  name: string;
  file: string;
  body: string;
}

export interface ClassSet {
  file: string;
  classes: string[];
  slots: string[];
  parts: string[];
  attributes: { name: string; values: string[] }[];
  viewTransitions: string[];
  keyframes: string[];
  utilities: string[];
  tokens: string[];
  variables: string[];
}

export interface Manifest {
  files: string[];
  tokens: Token[];
  resets: { name: string; file: string }[];
  variables: Variable[];
  utilities: Utility[];
  variants: { name: string; file: string }[];
  keyframes: { name: string; file: string }[];
  sets: ClassSet[];
}

export const manifest = manifestJson as Manifest;

export const variableByName: ReadonlyMap<string, Variable> = new Map(
  manifest.variables.map((v) => [v.name, v]),
);

// ─── Pages and groups ─────────────────────────────────────────────────────────────────────────────

export type PageId =
  "colour" | "type" | "spacing" | "radius" | "elevation" | "motion";

export interface TokenGroup {
  id: string;
  page: PageId;
  name: string;
  /** The job, as one or two sentences: what it is for, and what it is never for. */
  about: string;
  match: (token: Token) => boolean;
  /** Colour: the prefix the class column shows (`bg`, `text`, `border`, `fill`). */
  prefix?: "bg" | "text" | "border" | "fill";
  /** Colour: the words drawn in each word colour of the group, on its own ground. */
  word?: string;
}

const colour =
  (test: RegExp | ((key: string, token: Token) => boolean)) => (token: Token) =>
    token.namespace === "color" &&
    (typeof test === "function"
      ? test(token.key, token)
      : test.test(token.key));

const SHADCN = new Set([
  "background",
  "card",
  "card-foreground",
  "popover-foreground",
  "primary",
  "primary-foreground",
  "secondary",
  "secondary-foreground",
  "accent",
  "accent-foreground",
  "input",
  "ring",
]);

/** First match wins, so the order is the order of the pages. */
export const TOKEN_GROUPS: readonly TokenGroup[] = [
  // Colour: the semantic roles first, the way components read them, then the primitives.
  {
    id: "grounds",
    page: "colour",
    name: "Grounds",
    about:
      "Four steps away from the page: the page, cards and panels on it, insets and table heads inside a card, then hover on a control, chips and tracks. Popovers and menus stand one step above the page with no scrim; the scrim sits under a modal dialog and nothing is read on it.",
    match: colour(
      /^(page|surface|muted|muted-strong|popover|popover-hover|scrim)$/,
    ),
    word: "Shared folder media",
  },
  {
    id: "text",
    page: "colour",
    name: "Text",
    about:
      "Body and titles, secondary text, captions and metadata (still 4.5:1), and the subtle step for placeholders and disabled words only.",
    match: colour(
      /^(foreground|muted-foreground|tertiary-foreground|subtle-foreground)$/,
    ),
    prefix: "text",
    word: "3.6 TiB free of 7.3 TiB",
  },
  {
    id: "borders",
    page: "colour",
    name: "Borders",
    about:
      "A bare `border` is the divider, decorative. The edge of an input, a checkbox or a track is `border-control` (shadcn's `input`), which clears 3:1 on every ground. A popover's edge is stronger than a divider.",
    match: colour(/^(border|border-control|popover-border)$/),
    prefix: "border",
  },
  {
    id: "action",
    page: "colour",
    name: "The accent, Volt",
    about:
      '"Do this": the primary button of a view, the next step on an item that needs the person, the current step of a flow. Only ever a fill, with ink on it; one filled per region. Never a status, pending, a link, selection, a checked control or the focus ring. shadcn\'s `primary` maps here.',
    match: colour(/^action(-|$)/),
    word: "Apply",
  },
  {
    id: "interaction",
    page: "colour",
    name: "Interaction, Racing blue",
    about:
      '"You can interact with this": links, selection (a selected row, the current tab, a chosen segment), checked controls, the focus ring and selected text. A state of a control, never a call to act.',
    match: colour(/^(link|selected(-.*)?|focus-ring|selection)$/),
    word: "Edit the share",
  },
  {
    id: "brand",
    page: "colour",
    name: "Brand and live data",
    about:
      "Racing blue as identity: the mark, the health ring, the live trace and the one gradient, the area under a live line. Never a surface fill or anything pressable.",
    match: colour(/^(brand|trace|trace-area)$/),
  },
  {
    id: "pending",
    page: "colour",
    name: "Pending",
    about:
      "Configuration saved but not applied, and only that: the pending band and the mark on an item that waits. Gold with Racing blue's near-black ink on it; in light, its words are that ink on the gold wash.",
    match: colour(/^pending(-(foreground|label|stroke|wash))?$/),
    word: "Not applied yet",
  },
  {
    id: "ok",
    page: "colour",
    name: "OK",
    about:
      "A monitored thing is healthy. The fill draws (a dot, a meter segment) and is the same in both themes; words are the label, edges the stroke, the wash sits behind a label and is never a status ground.",
    match: colour(/^ok(-|$)/),
    word: "OK",
  },
  {
    id: "warning",
    page: "colour",
    name: "Warning",
    about:
      "A monitored thing needs attention soon: a threshold crossed, degraded but working. Never emphasis, a hover or pending changes.",
    match: colour(/^warning(-|$)/),
    word: "Warning",
  },
  {
    id: "critical",
    page: "colour",
    name: "Critical",
    about:
      'A monitored thing has failed or is failing. Red is a claim: "act now". Never emphasis, decoration or a chart series.',
    match: colour(/^critical(-|$)/),
    word: "Critical",
  },
  {
    id: "unknown",
    page: "colour",
    name: "Unknown",
    about:
      'No reading, not monitored, disabled or stopped on purpose. Never "fine", and never plain secondary text.',
    match: colour(/^unknown(-|$)/),
    word: "Unknown",
  },
  {
    id: "destructive",
    page: "colour",
    name: "Destructive",
    about:
      "The confirm button of an irreversible action, red by form and not by status. Never a status mark, a cancel button or a link.",
    match: colour(/^destructive(-|$)/),
    word: "Wipe disk",
  },
  {
    id: "series",
    page: "colour",
    name: "Chart series",
    about:
      "Telling series apart: blue, sea, magenta and ink (ice in dark), in the gaps of the scheme, so a series never looks like a state or the accent. Never a status hue, Volt, Racing blue, gold or violet.",
    match: colour(/^series-\d$/),
    prefix: "fill",
  },
  {
    id: "areas",
    page: "colour",
    name: "Areas",
    about:
      "Where the reader is, in the one theme palette (owner, 2026-12-29: no hue per area): Racing blue's family, the same in every area. The ink draws an icon's outline and the current group's words, the title is the page title's and the index's current page's deep ink, the fill is the inside of an icon, the wash is behind a mark that stands for the page, and the page tint washes the top of the content (`page-tint`, slice 33). `area`, `area-fill`, `area-wash` and `area-title` read the nearest `data-area`, and every area resolves to the same tokens (src/areas.css).",
    match: colour(/^(area(-|$)|page-tint$)/),
    word: "Disks",
  },
  {
    id: "usage",
    page: "colour",
    name: "Usage",
    about:
      "How full something is: the amount in Racing blue, the empty part a graphite that clears 3:1 against it, and the health ring's track. Past a threshold the amount takes the status stroke, with words.",
    match: colour(/^usage(-|$)/),
  },
  {
    id: "art",
    page: "colour",
    name: "Drawings",
    about:
      "The parts of the drawings: the body of a disk or a node, outlines that must read (3:1), idle and faint lines, the traced path, the chassis, metal, platter, board, chip and pin, and the one translucent plane of an icon (the rail's is stronger).",
    match: colour(/^(art-.*|nav-plane)$/),
    prefix: "fill",
  },
  {
    id: "rail",
    page: "colour",
    name: "Rail",
    about:
      "The floating rail's ground, hover veil and stops, read in the page's theme (everything drawn on the rail takes its dark values): the brand's navy as a vertical gradient, lighter at the top and deeper at the foot, deep on a light page and a step lighter on a dark page (slice 33); the ground, hover and stops are read only through RailNav's --rail-* values. The current area's disc is shaded, not tinted (owner, 2026-12-29): a near-white with the drawing in the brand's near-black, the same in both themes, so `bg-rail-current` and `text-rail-current-foreground` are used directly.",
    match: colour(/^rail(-|$)/),
    prefix: "bg",
  },
  {
    id: "terminal",
    page: "colour",
    name: "Terminal",
    about: "Task and log output, and no other surface.",
    match: colour(/^terminal(-|$)/),
    word: "Creating file system on /dev/sdb1",
  },
  {
    id: "shadcn",
    page: "colour",
    name: "The shadcn names",
    about:
      "The vocabulary components are written in, mapped onto the roles above (style guide 3.2). `primary` is the accent, Volt; `secondary` and `accent` are neutral here, since shadcn's `accent` is the hover ground of a menu item. `input` is the control edge, `ring` the focus ring. `popover` is a role of its own, under Grounds.",
    match: colour((key) => SHADCN.has(key)),
    word: "Shared folder media",
  },
  {
    id: "brand-ramp",
    page: "colour",
    name: "Primitive: Racing blue",
    about:
      "Twelve lightness steps, hue 230 in the light steps turning to 252 as it darkens. The roles above read these; a component never names a step.",
    match: colour(/^brand-\d+$/),
  },
  {
    id: "navy-ramp",
    page: "colour",
    name: "Primitive: Navy",
    about:
      "Racing blue's deep end at a modest chroma, hue 250 to 254: the rail's gradient stops and its edge on a dark page, and nothing else. brand-950 is the rail's foot on a light page.",
    match: colour(/^navy-\d+$/),
  },
  {
    id: "volt-ramp",
    page: "colour",
    name: "Primitive: Volt",
    about:
      "A lime at hue 124. Step 300 is the accent's fill in both themes; the dark steps are its own shadow, an edge in light and never a word.",
    match: colour(/^volt-\d+$/),
  },
  {
    id: "graphite-ramp",
    page: "colour",
    name: "Primitive: Graphite",
    about:
      "The one neutral family, at hue 230 and chroma 0.010, so the greys belong with Racing blue without being a blue. Every ground, line and text step of both themes is one of these.",
    match: colour(/^graphite-\d+$/),
  },
  {
    id: "status-primitives",
    page: "colour",
    name: "Primitive: status and pending fills",
    about:
      "The theme-invariant fills of the four states and the pending gold with its ink. The status and pending families above read them.",
    match: colour(/^(status-.*|pending-fill|pending-ink)$/),
  },

  // Type
  {
    id: "named-steps",
    page: "type",
    name: "The named steps",
    about:
      "Seven steps, each carrying its line height, tracking and weight, so `text-title` is the whole style. Hero, figure, body and caption change in compact density.",
    match: (t) =>
      t.namespace === "text" &&
      /^(hero|display|figure|title|section|body|caption)$/.test(t.key),
  },
  {
    id: "plain-steps",
    page: "type",
    name: "The plain steps",
    about:
      "Kept for page code written before the named steps. `text-base` is the body and follows it in compact density; nothing is smaller than 12px.",
    match: (t) => t.namespace === "text",
  },
  {
    id: "families",
    page: "type",
    name: "Families",
    about:
      "IBM Plex Sans for everything, IBM Plex Mono for what a reader copies or compares character by character (device paths, addresses, keys, log output). `font-readout` is the face of live figures: Plex Mono in compact density. Both are bundled; no font comes from a host.",
    match: (t) => t.namespace === "font",
  },
  {
    id: "weights",
    page: "type",
    name: "Weights",
    about:
      "Regular for body, medium for labels and buttons, semibold for titles. No lighter weights, no italics, no all-caps.",
    match: (t) => t.namespace === "font-weight",
  },
  {
    id: "leading",
    page: "type",
    name: "Line heights",
    about: "1.5 for prose, 1.25 for titles and figures.",
    match: (t) => t.namespace === "leading",
  },

  // Spacing
  {
    id: "spacing-base",
    page: "spacing",
    name: "The base",
    about:
      "A 4px base: `p-1` is 4px, `p-4` is 16px. Use the steps 4, 8, 12, 16, 24, 32 and 48; nothing off the scale.",
    match: (t) => t.namespace === "spacing" && t.key === "",
  },
  {
    id: "spacing-rule",
    page: "spacing",
    name: "The spacing rule",
    about:
      "One step per level of the hierarchy, each at least double the one under it: the lines of one thing, a thing and what belongs to it alone, the things inside a section, the sections of a page.",
    match: (t) =>
      t.namespace === "spacing" && /^(line|pair|group|section)$/.test(t.key),
  },
  {
    id: "density",
    page: "spacing",
    name: "Density",
    about:
      "Card padding, the gap between cards, table cells and header cells, list and settings rows. Each follows `data-density`: comfortable by default, Instrument's values in compact.",
    match: (t) =>
      t.namespace === "spacing" &&
      /^(card|gutter|cell-y|cell-x|row|head-y)$/.test(t.key),
  },
  {
    id: "controls",
    page: "spacing",
    name: "Control heights",
    about:
      "Table toolbars, the default control and the sign-in form, as `h-`, `min-h-` and `size-` utilities. Every size clears the 24px target minimum.",
    match: (t) => t.namespace === "spacing",
  },

  // Radius
  {
    id: "radii",
    page: "radius",
    name: "Radius tokens",
    about:
      "4px for checkboxes and inner marks, 8px for controls, 12px for cards and dialogs, round for switches, meters, rings and count badges. Interface chrome takes `rounded-control` and `rounded-card` (below), which add the squircle.",
    match: (t) => t.namespace === "radius",
  },

  // Elevation
  {
    id: "shadows",
    page: "elevation",
    name: "Shadows",
    about:
      "By meaning: the resting depth of something pressable, cards, panels and tables, then dialogs and what floats. In dark each carries a 1px inner top highlight. The selected light is the one glow: the chosen item of a group selector and a control that is on.",
    match: (t) => t.namespace === "shadow",
  },

  // Motion
  {
    id: "duration-tokens",
    page: "motion",
    name: "Durations",
    about:
      "Pressed, a row's hover arriving and leaving, hover and focus, toggles and menus, entrances and dialogs, meters and rings. Exits are shorter than entrances. Every one is 0ms under reduced motion.",
    match: (t) => t.namespace === "duration",
  },
  {
    id: "duration-utilities",
    page: "motion",
    name: "Duration utilities",
    about:
      "The durations as `duration-*` classes, and the default a bare `transition` takes: the fast duration on the standard curve. A numeric `duration-150` bypasses the tokens and is not used.",
    match: (t) =>
      t.namespace === "transition-duration" ||
      t.namespace.startsWith("default-transition"),
  },
  {
    id: "curves",
    page: "motion",
    name: "Curves",
    about:
      "Standard for everything by default, enter to decelerate hard, exit to accelerate away, and two springs as native `linear()`: settle overshoots 8% (a switch thumb, a toast), soft 1.5% (heights).",
    match: (t) => t.namespace === "ease",
  },
  {
    id: "animations",
    page: "motion",
    name: "Animations",
    about:
      "Each answers an action or a change of state and runs once; the spinner is the one that repeats, for as long as work runs. Nothing pulses, breathes or blinks, and no region fades in on load.",
    match: (t) => t.namespace === "animate",
  },
];

export function groupOf(token: Token): TokenGroup | undefined {
  return TOKEN_GROUPS.find((group) => group.match(token));
}

export function tokensOf(groupId: string): Token[] {
  return manifest.tokens.filter((t) => groupOf(t)?.id === groupId);
}

export function groupsOn(page: PageId): TokenGroup[] {
  return TOKEN_GROUPS.filter((g) => g.page === page);
}

/**
 * Variables of design/tokens.css that no token reads, shown on a page by themselves. The ones a token
 * reads (`--theme-page` behind `bg-page`) stand on that token's row; the ones a class set declares
 * stand under its file.
 */
export const VARIABLE_HOMES: readonly {
  page: PageId;
  name: string;
  about: string;
  match: RegExp;
}[] = [
  {
    page: "radius",
    name: "Squircle radii",
    about:
      "Where the browser supports `corner-shape: squircle`, controls and cards take these larger radii, since a squircle corner looks tighter than a round one of the same radius. Only `rounded-control`, `rounded-card` and their inline-end forms read them.",
    match: /^--radius-squircle-/,
  },
  {
    page: "motion",
    name: "Motion distances",
    about:
      "The delay per item of a list entrance (capped at about ten items) and how far an entering card rises. Both are 0 under reduced motion.",
    match: /^--motion-/,
  },
  {
    page: "colour",
    name: "The page's tint",
    about:
      "How far down the content the page's tint fades out to the plain page (`page-tint`, slice 33).",
    match: /^--page-tint-reach$/,
  },
  {
    page: "type",
    name: "Font features",
    about:
      "Plex's own forms. Tabular figures are not global: numbers that align or update in place take `tabular-nums`.",
    match: /^--font-features$/,
  },
];

// ─── Utilities, variants and the namespaces the theme empties ─────────────────────────────────────

export const UTILITY_ABOUT: Readonly<Record<string, string>> = {
  stagger:
    "List entrance in reading order: the caller sets `--stagger-index` (0 to about 9) through the CSSOM and each item starts one stagger step later. 0 under reduced motion.",
  "rounded-control":
    "The corner of a control: 8px, an 11px squircle where the browser supports it.",
  "rounded-control-inner":
    "Inside a control's 1px edge, flush with it: the chosen segment of a segmented choice.",
  "rounded-card":
    "The corner of a card, a dialog, a menu or a toast: 12px, an 18px squircle where supported.",
  "rounded-e-control":
    "The inline-end corners of a control alone: a button flush with a field's end.",
  "rounded-e-card":
    "The inline-end corners of a card alone: a drawer against the start edge.",
  "surface-raised":
    "Cards, panels and tables: the surface ground with the raised shadow.",
  "surface-floating":
    "Dialogs and drawers over the scrim: the surface ground with the floating shadow.",
  "surface-popover":
    "What floats with no scrim (popovers, menus, select lists, the palette, toasts, a chart's tooltip): the popover ground, its edge and the floating shadow.",
  "animate-pending-apply":
    "The line along the pending band's foot while an apply runs: most of the way, then it waits for the answer. Once, never in a loop.",
  "page-tint":
    "The top of the content in a faint wash of Racing blue (`--theme-page-tint`), the same in every area, fading to the plain page over `--page-tint-reach`. The shell wears it under its bars; nothing else does.",
  "grow-box":
    "Sets `transform-box: fill-box`, so an SVG mark grows from its own box (a bar, a mark joining a drawing).",
  "line-draw":
    'A map line drawn along its length on entrance; the path carries `pathLength="1"`. Takes `--stagger-index`.',
  "travel-dash":
    "A dash travels from source to destination twice on arrival, then fades and leaves the static arrow.",
};

export const VARIANT_ABOUT: Readonly<Record<string, string>> = {
  dark: "The dark theme: the `.dark` class, or the system's dark preference unless `.light` is set. Prefer a semantic token; `dark:` is for what a token cannot express.",
  compact:
    'Compact density, `data-density="compact"` on the page or a subtree, for what a density token cannot express.',
  stacked:
    "Inside a data table whose frame carries `data-stacked`: it did not fit, and its rows are drawn as blocks.",
  unstacked: "Inside a data table that fits, drawn as columns.",
};

export const RESET_ABOUT: Readonly<Record<string, string>> = {
  "--color-*":
    "No Tailwind palette (`bg-blue-500`) and no `white` or `black`: only the colours on the Colour page.",
  "--radius-*": "One radius per kind of thing; no `rounded-xl`.",
  "--shadow-*": "Only the elevation levels by meaning.",
  "--text-*": "Only the type scale on the Type page.",
  "--ease-*": "Only the named curves.",
  "--animate-*":
    "Only the shared motions: no `animate-pulse`, `animate-ping` or `animate-bounce`, since nothing pulses, breathes or blinks.",
  "--blur-*": "None: no frosted glass and no blurred glow.",
};

// ─── Class sets: the files of css-ui-style ────────────────────────────────────────────────────────

export interface SetAbout {
  name: string;
  about: string;
  /** Story titles that show the file at work: each links to its docs page. */
  stories: string[];
}

export const SET_ABOUT: Readonly<Record<string, SetAbout>> = {
  "index.css": {
    name: "The entry stylesheet",
    about:
      "Narrows Tailwind's theme to the tokens, maps the shadcn names, adds the density, corner, elevation and motion utilities and the variants, bundles the fonts and writes the base rules: themed native controls, the divider colour, the body step, text selection and the caret, the pointer over what acts, the focus ring, Base UI's scrollbar rule and the reduced-motion net.",
    stories: ["Foundations/Utilities"],
  },
  "generated/tokens.css": {
    name: "The tokens",
    about:
      "design/tokens.css copied in, then derived from it: the dark theme from the system preference, `.light` for a light subtree in a dark page, the inverse theme for a surface that stands apart in both themes (the save dock), comfortable density inside a compact subtree, and one utility per semantic role.",
    stories: ["Foundations/Colour", "Foundations/Spacing"],
  },
  "src/theme-reset.css": {
    name: "Theme reset",
    about:
      "Empties Tailwind's namespaces before the tokens fill them again, so a class outside the system generates nothing.",
    stories: ["Foundations/Utilities"],
  },
  "src/visuals.css": {
    name: "Charts, meters and drawings",
    about:
      "The motions of meters, rings, the map and the drawings: a fill growing from zero, a ring's arc, a part landing, a mark joining, the arrival ring after a jump, a line drawing itself, a dash travelling.",
    stories: [
      "Components/Capacity meter",
      "Charts/Rings",
      "Drawings/Copy direction",
    ],
  },
  "src/shell.css": {
    name: "The shell",
    about:
      "The page change, where the shell stays still and only the old page in `main` fades out over the new one, and the pending band's apply line.",
    stories: ["Patterns/Shell", "Components/Pending band"],
  },
  "src/page-enter.css": {
    name: "Page entrance",
    about:
      "A page's blocks entering once when it opens: from transparent, soft and lower to sharp and in place, one after another, only while the page or an `Entrance` wears `data-entering`.",
    stories: ["Components/Page entrance"],
  },
  "src/icons.css": {
    name: "Icons",
    about:
      "The icon set's two tones (the outline and its one plane) and the motions of action icons: each acts out its action on the hover of its button and on success, never in a list or the navigation.",
    stories: ["Components/Icon"],
  },
  "src/areas.css": {
    name: "Areas",
    about:
      "`data-area` sets the area's ink, fill, wash and title colour for everything inside it, so a page, a menu group or a section draws its icons without naming a colour; every area resolves to the same Racing blue family (owner, 2026-12-29), `neutral` to the secondary ink. The page's tint (`page-tint`) is here too. The page icon arrives once.",
    stories: ["Components/AreaTile"],
  },
  "src/nas-map.css": {
    name: "The NAS map",
    about:
      "The map's assembly on a first visit, a ghost becoming real, and the row in focus: its plates and the one target.",
    stories: ["Drawings/NAS map", "Patterns/Dashboard"],
  },
  "src/nas-front.css": {
    name: "The NAS front",
    about:
      "The drawing of the NAS's front: its first-visit assembly and a check's result arriving.",
    stories: ["Components/NAS front"],
  },
  "src/drive-motion.css": {
    name: "Drive motion",
    about:
      "A drive at work: the hard disk's actuator seeking, an SSD's chips lighting while it is busy.",
    stories: ["Components/Drive picture", "Drawings/Drive bay"],
  },
  "src/open-disk.css": {
    name: "The opened disk",
    about:
      "The opened hard disk on the sign-in page: the arm swinging in once on arrival, the platter turning, a drive light reading.",
    stories: ["Drawings/Open disk"],
  },
  "src/flow-picture.css": {
    name: "Flow picture",
    about:
      "A page's picture at work: packets along the cable and the port lights, only while the service is on.",
    stories: ["Drawings/Flow picture"],
  },
  "src/copy-picture.css": {
    name: "Copy picture",
    about:
      "A copy job at work: files travel along its line only while it runs.",
    stories: ["Drawings/Copy picture"],
  },
  "src/ports-picture.css": {
    name: "Ports picture",
    about:
      "Packets on the cable of the port this page uses, while the page is open.",
    stories: ["Drawings/Ports picture"],
  },
  "src/firewall-lanes.css": {
    name: "Firewall lanes",
    about: "Packets on a lane that is let in, while the page is open.",
    stories: ["Drawings/Firewall lanes"],
  },
  "src/forms.css": {
    name: "The form pattern",
    about:
      '"1 changed" arriving on More options, a run step\'s ring and its check, the erase picture emptying.',
    stories: [
      "Components/Form/Run steps",
      "Components/Form/More options",
      "Components/Form/Erase picture",
    ],
  },
  "src/touch-fields.css": {
    name: "Text fields on a touch screen",
    about:
      "On a touch screen a text field's text is at least 16px, so Safari on iOS does not zoom the page in when one takes focus and leave every later page wider than the phone. Outside any layer, so a field's own text size cannot undo it.",
    stories: ["Components/Field"],
  },
  "src/segments.css": {
    name: "Group selectors",
    about:
      "The corners of an item that touches a corner of its track, so the square fill is clipped by the track and never leaves a gap to its border.",
    stories: ["Components/SegmentedChoice"],
  },
  "src/nav.css": {
    name: "Navigation",
    about:
      "The navigation's drawings (the palette splash, the LED) and the index's arrival when an area opens. The rail's floating pill, disc and notch are classes in `NavRail`.",
    stories: ["Components/Navigation index"],
  },
  "src/rows.css": {
    name: "Rows that open something",
    about:
      "The stretched link of a row, its hover fill sweeping in once, its chevron, the row's icon, the controls that sit in a row, and rows pinned to a card's last corner.",
    stories: ["Components/RowLink", "Components/Table"],
  },
};

/** The id of a story title's docs page, as Storybook makes it. */
export function docsId(title: string): string {
  return `${title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")}--docs`;
}
