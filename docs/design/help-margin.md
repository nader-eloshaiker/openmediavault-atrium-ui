# Help text without the (i): the help margin

Design proposal for Atrium UI. Status: **pilot built** (slice 14, 2026-12-23): section 7.3 slice 1,
on System > Date and time, a ZFS pool's page and the Compose plugin's settings. Every other page
keeps the (i). The owner decides on the sweep (slices 2 to 4) after seeing the pilot. It replaces
an owner decision (style guide 5.3, "Explanations wait behind an (i)", 2026-12-07) on the pilot
pages only.

Read on: `main` at `b603465b`, 2026-12-23.

---

## 1. The recommendation in one paragraph

Every explanation becomes a **note**: visible text with one fixed home, never behind an icon.
Where the page has room beside its form, the notes stand in a **help margin**: a column at the
inline end, in page order, under the heading "Help". Pointing at a setting, or moving focus into
it, marks its note. Where there is no room (a phone, a narrow window, 200% zoom, a create form,
a dialog), each note goes under the thing it explains. Those inline notes are hidden until the
reader presses **Show help** in the page header. Three kinds of text never wait anywhere: what a
field accepts, a warning or consequence, and an error. They are always visible. No (i) is left
in the interface.

The owner's "reserved location" idea is kept: it is the help margin. One part is changed. In the
margin, hover only marks a note. It never decides what text is shown. So nothing is hidden from a
touch user, a keyboard user or a screen-reader user.

---

## 2. What we have today

### 2.1 How the (i) is built

- `Explain` (`react-ui-components/src/components/explain/explain.tsx`) is a Base UI popover. It
  opens on hover after 250 ms (`openOnHover`, `delay={250}`) and on a press. The trigger is a
  24 px round button in the link ink (Racing blue). `ExplainText` keeps an `sr-only` copy of the
  sentence in reading order.
- These draw an `Explain` by themselves:
  - `PageHeader about`: the (i) beside the page title.
  - `PageSection lead`: the (i) beside a section heading, unless `leadVisible`.
  - `FieldHint` in a `Field` with a `FieldLabel`, unless `visible`.
  - Every library field that takes a `hint` prop and passes it to `FieldHint`: `SecretField`,
    `CheckboxField`, `NumberField`, `TextareaField`, `SearchField`, `SizeField`, `PortField`,
    `AddressFields`, `ClientField`, `MemberPicker`, `NewPasswordFields`, `FormHeader`, `Panel`.
- In the app, `ServiceSettingRow about` draws the (i) inside the 12rem label column. All plugin
  settings go through it (`PluginField`), so every plugin field that has a hint gets one more (i).
- `HelpPopover` (a (?) icon), `GlossaryTerm` and `HelpDisclosure` are in `help/help.tsx`. In
  production only one `HelpPopover` is used (`SharedFolderSummary`); the rest is in the lab.

### 2.2 How many there are

Counted in `web/apps/omv-web-app/src`, without the lab, tests, stories and mocks. Multi-line JSX
makes these counts approximate (plus or minus 10%).

| Source                                                                                            |                 Call sites | Files |
| ------------------------------------------------------------------------------------------------- | -------------------------: | ----: |
| `about=` on `ServiceSettingRow` (settings rows)                                                   |                         43 |   ~20 |
| `about=` on `PageHeader` and `PageTitle` (titles)                                                 |                         33 |   ~33 |
| `about=` elsewhere (`ServiceHeader`, `SettingSelect`, `ServiceUnreadPage`, ...)                   |                         18 |   ~10 |
| `hint=` on fields (`SecretField` 12, `CheckboxField` 12, `NumberField` 8, `SettingSwitch` 6, ...) |                         65 |    36 |
| `<FieldHint>`                                                                                     |                         35 |    25 |
| `lead=` on `PageSection` (25 in all, 8 of them `leadVisible`)                                     |                 ~17 tucked |    22 |
| `<Explain>` used directly, `<HelpPopover>`                                                        |                         11 |     9 |
| **Total (i) sources in production**                                                               |                   **~220** |  ~110 |
| Plugin fields with a hint                                                                         | one per field, at run time |       |
| Lab (prototypes)                                                                                  |                        ~75 |       |

A settings page has 4 to 20 of them: one at the title, one per section, and one per setting. On
the plugin pages that the owner tested, every row has one.

### 2.3 What is wrong with it

1. **Too many marks in the one interaction hue.** Each (i) is Racing blue, the colour that means
   "you can interact with this". Twelve of them on a form pull the eye away from the controls.
2. **Hover opens content as the pointer travels.** A pointer that crosses the form on its way to
   Save opens bubbles over the rows. That is the accidental activation that NN/g describes.
3. **Rules are hidden with the explanations.** "Names or addresses, separated by commas"
   (Date and time, Time servers) and "A scrub reads every disk for hours" (ZFS pool, Scrub) are
   behind an (i). But the reader needs them at the moment they type or press.
4. **Touch users see nothing until they tap each icon.** Each tap opens one bubble and covers
   the row under it.
5. **The space beside a settings form stays empty.** At 1440 px the form is capped at 48rem, so
   about 300 px stay empty at its right. The owner has called that kind of space barren.

---

## 3. What successful technical interfaces do

Facts come from the pages named. "Unverified" means that I could not read the claim on an
official page.

| Product or guide                                                                                                                                                                                                                           | Page help                                                                                                  | Section help                                                                                             | Field help                                                                                                                                                                                                    | Touch and keyboard                                                                                                                                                                          |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **AWS Console, Cloudscape** ([help system](https://cloudscape.design/patterns/general/help-system/), [secondary panels](https://cloudscape.design/patterns/general/secondary-panels/))                                                     | An "Info" link beside the page header opens the **help panel** at the side. It shows page help by default. | An Info link beside the section header.                                                                  | A description (1 to 2 lines) and constraint text below the input are always visible. An Info link beside the label opens the panel.                                                                           | The panel opens on a selection, never on hover. Its content changes only on another Info selection or on navigation. On small screens it takes all the space.                               |
| **Microsoft Fluent 2, InfoLabel** ([usage](https://fluent2.microsoft.design/components/web/react/core/infolabel/usage))                                                                                                                    | n/a                                                                                                        | n/a                                                                                                      | An (i) that opens on a select or Enter, never on hover.                                                                                                                                                       | "Avoid cluttering an interface with multiple info labels... more than two or three in one area... may point to larger design issues." "Don't use the info button for critical information." |
| **GitHub Primer** ([form control](https://primer.style/product/components/form-control/), [tooltip](https://primer.style/product/components/tooltip/guidelines), [alternatives](https://primer.style/accessibility/tooltip-alternatives))  | n/a                                                                                                        | n/a                                                                                                      | A caption under the field, always visible.                                                                                                                                                                    | Tooltips name icon buttons only. "Find an appropriate permanent place to display additional information." "Tooltips are never accessible on mobile devices."                                |
| **Grafana** ([subtitles, 2026](https://grafana.com/whats-new/2026-09-14-make-panels-easier-to-understand-with-subtitles/))                                                                                                                 | n/a                                                                                                        | The panel description was an (i) tooltip. A new option shows it as a subtitle "to keep context visible". | n/a                                                                                                                                                                                                           | Moves from hidden to visible.                                                                                                                                                               |
| **Cloudflare Kumo** ([field](https://kumo-ui.com/components/field))                                                                                                                                                                        | n/a                                                                                                        | n/a                                                                                                      | A description below the control, plus an optional label tooltip.                                                                                                                                              | No rule on when to use which.                                                                                                                                                               |
| **Proxmox VE** ([GUI chapter](https://pve.proxmox.com/pve-docs/chapter-pve-gui.html))                                                                                                                                                      | "Documentation" in the header opens the manual.                                                            | A Help button in an edit dialog opens that chapter.                                                      | n/a                                                                                                                                                                                                           | Help is the manual in a new tab.                                                                                                                                                            |
| **TrueNAS SCALE** ([forum feedback](https://forums.truenas.com/t/feedback-captured-improve-inline-help-tooltip-contents/55047))                                                                                                            | n/a                                                                                                        | n/a                                                                                                      | A "?" tooltip on most fields.                                                                                                                                                                                 | Users report tooltips too thin, and some rendered off screen.                                                                                                                               |
| **Unraid** ([forum](https://forums.unraid.net/topic/73089-how-to-remove-blue-information-text-boxes))                                                                                                                                      | A "?" in the header shows or hides all inline help on every page.                                          | n/a                                                                                                      | A press on a label shows that one field's help inline.                                                                                                                                                        | Users did not find the toggle ("I looked everywhere"), saw pages full of help boxes, and had to close help again on each page load.                                                         |
| **Synology DSM**                                                                                                                                                                                                                           | DSM Help from the main menu, and search.                                                                   | Unverified: a "?" per window.                                                                            | n/a                                                                                                                                                                                                           | n/a                                                                                                                                                                                         |
| **Apple HIG** ([offering help](https://developer.apple.com/design/human-interface-guidelines/offering-help))                                                                                                                               | A help button (circled ?) opens the help for that context.                                                 | n/a                                                                                                      | A help tag on pointer hold, 60 to 75 characters. "If you need a lot of text to describe a control, consider simplifying your interface design."                                                               | Touch: inline tips that are easy to dismiss.                                                                                                                                                |
| **NN/g** ([tooltips](https://www.nngroup.com/articles/tooltip-guidelines/), [info tips](https://www.nngroup.com/articles/info-tips-bad/), [timing](https://www.nngroup.com/articles/timing-exposing-content/))                             |                                                                                                            |                                                                                                          | "Users shouldn't need to find a tooltip in order to complete their task." Info tips are often band aids for weak labels. "Assume that most users will never see the info tip." Keep rules and limits visible. | Tooltips fail on touch. Hover intent needs 0.3 to 0.5 s. "The more disruptive the content displayed, the more certain designers need to be of user's intent."                               |
| **GOV.UK** ([text input](https://design-system.service.gov.uk/components/text-input/), [details](https://design-system.service.gov.uk/components/details/))                                                                                |                                                                                                            |                                                                                                          | Hint text between the label and the input, linked with `aria-describedby`, one short sentence, no links.                                                                                                      | It has no tooltip component. "Do not use the details component to hide information that the majority of your users will need."                                                              |
| **IBM Carbon** ([tooltip](https://carbondesignsystem.com/components/tooltip/usage/), [toggletip](https://carbondesignsystem.com/components/toggletip/usage/), [disclosures](https://carbondesignsystem.com/patterns/disclosures-pattern/)) |                                                                                                            |                                                                                                          | A tooltip (hover or focus) is for brief, extra information. A toggletip opens on a click and can hold links.                                                                                                  | "Don't use [a toggletip] to present critical information." "Disclosures should always be triggered to open or close by the user."                                                           |
| **Atlassian** ([tooltip](https://atlassian.design/components/tooltip/usage))                                                                                                                                                               |                                                                                                            |                                                                                                          | Helper text or an inline message.                                                                                                                                                                             | "Never put critical information in tooltips." They are "hard to discover, especially on devices without hover support".                                                                     |
| **Shopify Polaris** ([text field](https://shopify.dev/docs/api/app-home/polaris-web-components/forms/textfield))                                                                                                                           |                                                                                                            |                                                                                                          | `details` text below the field, announced to screen readers.                                                                                                                                                  |                                                                                                                                                                                             |
| **Inclusive Components** ([tooltips and toggletips](https://inclusive-components.design/tooltips-toggletips/))                                                                                                                             |                                                                                                            |                                                                                                          | A toggletip opens on a click, so it works the same for mouse, keyboard and touch. Often the content should simply be visible text.                                                                            |                                                                                                                                                                                             |
| **WCAG 2.2 SC 1.4.13** ([understanding](https://www.w3.org/WAI/WCAG22/Understanding/content-on-hover-or-focus.html))                                                                                                                       |                                                                                                            |                                                                                                          | Content shown on hover or focus must be dismissible, hoverable and persistent.                                                                                                                                |                                                                                                                                                                                             |
| Google Cloud console, Azure portal's own balloons, Stripe Dashboard, Vercel, Linear, Material 3 field text                                                                                                                                 | Unverified. No official help-pattern page was found or could be read.                                      |                                                                                                          |                                                                                                                                                                                                               |                                                                                                                                                                                             |

### 3.1 What the sources agree on

1. **Help that the reader needs is visible text.** It is a description under the label, and the
   rule beside the field (Cloudscape, GOV.UK, Primer, Polaris, Atlassian, Fluent, NN/g). Hidden
   help is only for extra information, because most readers never open it.
2. **Many (i) icons are a known fault.** Fluent says more than two or three in one area points to
   a design problem. NN/g calls them band aids for weak labels. Fix the labels and the copy first.
3. **The reserved place exists, and it works on a selection, not on hover.** The AWS help panel
   shows the page's help by default. It changes only when the reader selects an Info link, and it
   fills the screen on a phone.
4. **No source recommends a panel whose text follows the pointer.** That is an inference from the
   hover-intent and tooltip guidance (NN/g, Carbon, Atlassian), not from a direct study.
5. **A global "show all help" switch fails when it is unlabelled, far away, on by default, or
   reset on each page** (Unraid).
6. **The trend is from hidden to visible** (Grafana 2026, TrueNAS users).

---

## 4. The pattern: notes, the help margin, and Show help

### 4.1 Four kinds of text, four rules

Each of the ~220 strings is sorted into one of these. The author picks the kind. The layout
picks where a note goes.

| Kind         | What it is                                                                                                                                  | Where it goes                                                                                    | Example (Date and time, ZFS pool)                                                                                      |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------- |
| **Rule**     | What the control accepts: format, range, unit, separator.                                                                                   | Always visible, under the control, at most one sentence. In `aria-describedby`.                  | "Names or addresses, separated by commas."                                                                             |
| **Must see** | A warning, a consequence at the moment it applies, a status, a count, a value that changes as the reader types.                             | Always visible, where it applies (as `warning`, `FieldHint visible` and `leadVisible` do today). | "A scrub reads every disk for hours. You can use the pool meanwhile, but it is a little slower." beside **Scrub now**. |
| **Note**     | What the setting does, why the reader would change it, what is specific to openmediavault or internal to Linux. Useful the first few times. | Its **help home**: the margin, or inline under its owner (4.2). In `aria-describedby` always.    | "The NAS sets its clock from these servers over NTP and keeps it correct."                                             |
| **Cut**      | It repeats the label, or it explains a standard NAS term.                                                                                   | Deleted (style guide 11.0).                                                                      | "Time zone: the time zone of the NAS."                                                                                 |

Rules for notes:

- One or two sentences, about 15 words each (style guide 11.2). Plain text: **no links in a
  note**. A link that the reader needs is a visible link on the page. This also keeps the margin
  out of the tab order.
- A note never starts with its label's words. Its heading in the margin is the label.
- A page with more than about 12 notes has a label problem. Fix the labels first (Fluent, NN/g).
- Plugin notes come from the plugin's own configuration. They are drawn as text only (UI-2), as
  `PluginField` does today with `textOf`.

### 4.2 The help home: the margin or inline

The page measures its own region (as `useFormLayoutWide` already does for create forms).

- **Margin**: when the content column at its cap, plus a 2.5rem gap, plus a 15rem column, fits
  in the region. For a settings form (48rem cap) that is a region of at least 900 px. That is the
  same threshold as `FormLayout`'s outcome rail. It holds at a 1024 px window and wider. For an
  object page (56rem cap) it needs about 1180 px of region, which is a 1530 px window.
- **Inline** in all other cases: a phone, a tablet in portrait, a narrow window, 200% zoom on a
  laptop. Also on create forms, where the outcome rail already holds the margin (`FormLayout`),
  and in dialogs.

### 4.3 The help margin (wide)

- A column at the inline end of the page, 15 to 20rem wide, on the page ground. It has no card,
  no rule and no coloured edge. The 2.5rem gap and its heading set it apart.
- It is sticky under the top bar and the pending band, as the outcome rail is (`top-19` and
  the same `max-h`). If it is taller than the screen, it scrolls inside itself.
- **Content, in page order:** the page's note first (no heading; it is the page's), then each
  section's note under the section's name, then each field's note under the field's label, in
  the order of the form. A field that is not on the page (Time servers, while "Use time servers"
  is off) has no note in the margin.
- **The mark.** The note of the setting that the reader is at gets the neutral `muted` ground,
  with its words in `foreground` instead of `muted-foreground`. Its heading stays semibold.
  - Focus anywhere in a settings row (or a field, or a section heading's own controls) marks
    its note at once.
  - The pointer resting on a row for 300 ms marks its note (NN/g hover intent). Hover never
    moves the mark while a control in the form has focus, so typing is never disturbed.
  - Leaving every row keeps the last mark. Nothing flickers back.
  - If the marked note is out of view in the margin, the margin scrolls just enough to show it
    (`block: "nearest"`). The pointer is on the form, so nothing moves under it. With reduced
    motion it jumps.
  - The mark fades in on `duration-fast`. It does not slide: a thumb that slid on every hover
    would be motion with no cause the reader chose.
- Hover only marks. Every note is already visible, so hover carries no content. On a touch
  tablet in landscape, a tap into a field marks its note.
- The rows themselves get no hover look, because rows that open nothing have no hover (owner,
  2026-12-07). The margin heading names the field, and that is the link between them.

### 4.4 Show help (inline)

- When the home is inline and the page has at least one note, the page header shows a button
  **Show help** (the `CircleHelp` icon and the words) at the end of the title line. It is a toggle
  button (`aria-pressed`), and its words do not change. When it is pressed, it takes the
  `selected` fill, as a chosen item does. Its target is 44 by 44 px on touch.
- When it is pressed, each note shows under its owner, in `text-sm` and `muted-foreground`, a
  `pair` step under it:
  - the page's note under the subtitle,
  - a section's note under its heading,
  - a field's note between its label and its control (the GOV.UK hint position), across the
    full row on a phone.
- **It starts not pressed** on pages the reader comes back to (settings, objects, lists), so the
  phone page stays short. **It starts pressed in create forms and in dialogs that add
  something**, because the reader answers those questions only once.
- The choice is stored in the browser as a preference (UI-13: non-sensitive). It holds across
  pages and tabs, so the reader does not close help again on each page load (the Unraid fault).
- A dialog with notes has the same button in its header.
- The command palette offers "Show help on this page" and "Hide help on this page".
- A page with no notes has no button and no margin.

### 4.5 Keyboard, touch and screen readers

- **Screen readers.** Each control's `aria-describedby` lists its rule, its note and its error.
  The note is one element in one place, the margin or inline (rendered into its home with a
  portal, so its `id` stays the same). When inline help is not shown, the note is `hidden`, and
  `aria-describedby` still reads it (accname: hidden content that is referenced directly is
  used). So a screen-reader user always hears every note, as today with `ExplainText`. The
  `sr-only` copies are deleted.
- The margin is an `aside` landmark named "Help for Date and time". It is not a live region, so
  a change of mark is not announced; the reader already hears the note on the focused control.
- **Keyboard.** The margin holds no links or controls, so it is not in the tab order. Show help
  is in the tab order after the title. Focus moves the mark (4.3). Nothing appears on focus or
  hover, so WCAG 1.4.13 has nothing to apply to. A change of mark is not a change of context
  (WCAG 3.2.1).
- **Touch.** No content depends on hover. In the margin all notes are visible, and a tap marks.
  Inline, one labelled button shows them all.
- **200% zoom and 320 px.** At 200% the page is in inline mode. Notes wrap
  (`overflow-wrap: anywhere` for long plugin words). No sideways scroll.
- **Focus not obscured (WCAG 2.4.11).** The margin is in the grid, beside the form, never over it.
- **Colour.** No new colour. The mark is a neutral state layer (`muted`) plus a change of ink,
  so it does not rely on hue. Show help pressed is a selection (`selected`), inside the Racing
  blue budget. The 12 Racing blue (i) icons per page are gone. Run `node tools/colour-audit.mjs
contrast` for `foreground` on `muted` and `muted-foreground` on `page` in both themes; both are
  existing pairs.

### 4.6 The four async states

Notes are part of the build (UI-2), so the margin never waits for the backend.

- **Loading**: the margin shows the page's note at once. Field notes come in with their fields.
  The skeleton does not reach into the margin.
- **Error** (could not read the settings): the margin shows the page's note. The error and its
  retry are in the form column.
- **Empty** (a page with no notes): no margin and no button. The form keeps its cap.
- **Populated**: as 4.3.

### 4.7 What else changes

- The **page title** loses its (i). The **section heading** loses its (i).
- **Icon-only buttons** keep their tooltip. That is a name, not help (Primer, Apple, Carbon).
- **A disabled control's reason** becomes a visible line, a "Must see" item, instead of a
  tooltip, where the row has room for it.
- **First-time tips** (`Tip`, the "Show tips" switch in the account menu) are not changed. A tip
  is a one-time line that answers an event. A note is fixed text about a setting.

---

## 5. Wireframes

Regions are drawn with boxes for the eye. They are not cards: the form and the margin stand on
the page ground. `##` is the filled thumb of the rail and index. `:::` is the marked note.
Values are examples for the drawing.

### 5.1 Date and time, 1440 px, margin home

Rail 84 px, index 208 px, main padding 32 px, so the region is 1084 px: the form takes 48rem
(768 px), the gap 40 px, the margin about 276 px. Focus is in "Use time servers".

```
+------+--------------+------------------------------------------------------------------------------------------+
| RAIL | INDEX        |                                                                                          |
|      |              |  Date and time                                         +---------------------------+     |
| Dash | [System]     |  The clock is set from 2 time servers.                 |  2 servers  --->  NAS     |     |
|##Sys | General      |                                                        |  (FlowPicture)            |     |
| Net  |##Date and time                                                        +---------------------------+     |
| Stor | Notifications|                                                                                          |
| Serv | Power        |  +- form, up to 48rem ------------------------------+    +- Help --------------------+   |
| Users| Monitoring   |  |                                                  |    | Help                      |   |
| Diag | Certificates |  | Time zone          [ Europe/Berlin          v ]  |    |                           |   |
|      | ...          |  |--------------------------------------------------|    | Logs, schedules and file  |   |
|      |              |  | Use time servers   [ on  ]                       |    | times use the clock and   |   |
| Acct |              |  |--------------------------------------------------|    | time zone of the NAS.     |   |
|      |              |  | Time servers       [ pool.ntp.org, time.exam ]  |    |                           |   |
|      |              |  |                    Names or addresses,           |    | Time zone                 |   |
|      |              |  |                    separated by commas.          |    | Logs and schedules use    |   |
|      |              |  |--------------------------------------------------|    | this zone. Type a place   |   |
|      |              |  | Gives the time to  [ None                     ]  |    | to find it.               |   |
|      |              |  |                    Addresses, networks such as   |    |:::::::::::::::::::::::::::|   |
|      |              |  |                    192.0.2.0/24, or names,       |    |: Use time servers        :|   |
|      |              |  |                    separated by commas.          |    |: The NAS sets its clock  :|   |
|      |              |  |                                                  |    |: from these servers over :|   |
|      |              |  |                                     [ Save ]     |    |: NTP and keeps it right. :|   |
|      |              |  +--------------------------------------------------+    |:::::::::::::::::::::::::::|   |
|      |              |                                                          | Gives the time to         |   |
|      |              |  Date and time in the classic interface (opens in a      | Computers that may ask    |   |
|      |              |  new tab)                                                | this NAS for the time     |   |
|      |              |                                                          | over NTP. Empty serves    |   |
| Add- |              |                                                          | no one.                   |   |
| ons  |              |                                                          +---------------------------+   |
+------+--------------+------------------------------------------------------------------------------------------+
```

The form column has no help words except the two rules. The margin holds what the (i) held,
in order, with the current one marked.

### 5.2 Date and time, 390 px, inline home

Left: Show help not pressed (the default). Right: pressed.

```
+--------------------------------------+      +--------------------------------------+
| [menu]  Atrium UI        [account]   |      | [menu]  Atrium UI        [account]   |
+--------------------------------------+      +--------------------------------------+
| Date and time                        |      | Date and time                        |
| The clock is set from 2 time         |      | The clock is set from 2 time         |
| servers.                [(?) Show    |      | servers.                [(?) Show    |
|                          help    ]   |      |                          help ####]  |
|  +--------------------------------+  |      | Logs, schedules and file times use   |
|  |  2 servers ---> NAS            |  |      | the clock and time zone of the NAS.  |
|  +--------------------------------+  |      |  +--------------------------------+  |
|                                      |      |  |  2 servers ---> NAS            |  |
| Time zone                            |      |  +--------------------------------+  |
| [ Europe/Berlin                  v ] |      |                                      |
| ------------------------------------ |      | Time zone                            |
| Use time servers            [ on  ]  |      | Logs and schedules use this zone.    |
| ------------------------------------ |      | Type a place to find it.             |
| Time servers                         |      | [ Europe/Berlin                  v ] |
| [ pool.ntp.org, time.example.com ]   |      | ------------------------------------ |
| Names or addresses, separated by     |      | Use time servers            [ on  ]  |
| commas.                              |      | The NAS sets its clock from these    |
| ------------------------------------ |      | servers over NTP and keeps it right. |
| Gives the time to                    |      | ------------------------------------ |
| [ None                           ]   |      | Time servers                         |
| Addresses, networks such as          |      | [ pool.ntp.org, time.example.com ]   |
| 192.0.2.0/24, or names, separated    |      | Names or addresses, separated by     |
| by commas.                           |      | commas.                              |
|                                      |      | ------------------------------------ |
| [ Save ]                             |      | Gives the time to                    |
|                                      |      | Computers that may ask this NAS for  |
|                                      |      | the time over NTP. Empty serves no   |
|                                      |      | one.                                 |
|                                      |      | [ None                           ]   |
|                                      |      | Addresses, networks such as ...      |
+--------------------------------------+      +--------------------------------------+
```

Notes are `text-sm` in `muted-foreground`. Rules are the same size, under the control. A note is
above its control, so the reader reads before they type. A rule is under it, beside the input.

### 5.3 ZFS pool "tank", 1440 px

After the sort, this page has **no notes**. Its two (i) held a "Must see" item and a
description:

- `zfsCheck.cost` ("A scrub reads every disk for hours...") is a consequence of **Scrub now**.
  It moves beside that button.
- `zfs.pages.pool.details.lead` names what "Technical details" opens. It becomes the disclosure's
  one visible line.

So the page has no margin and no Show help button. The object page reads as it did, with two
lines more and no icons. At 1530 px and wider, a page with notes would get its margin. This one
has none.

```
+------+--------------+------------------------------------------------------------------------------------------+
| RAIL | INDEX        |  Storage > ZFS > tank                                                                    |
|      | [Storage]    |                                                                                          |
| Dash | Disks        |  tank                                                  +----------------------------+    |
| Sys  | S.M.A.R.T.   |  RAID-Z1, about 10.9 TiB for files                     |  4 disks in 1 vdev         |    |
| Net  | RAID         |  Every disk is working.                                |  (PoolPicture)             |    |
|##Stor|##ZFS         |                                                        +----------------------------+    |
| Serv | File systems |  +- content, up to 56rem ----------------------------------------------+                 |
| Users| Shared       |  | What it holds                                                       |                 |
| Diag |  folders     |  |   tank/media     2.1 TiB    SMB share "media"               >       |                 |
|      |              |  |   tank/backup    640.0 GiB  no share                        >       |                 |
|      |              |  |                                                                     |                 |
|      |              |  | Disks                                                               |                 |
|      |              |  |   /dev/sda  WDC WD40EFRX   3.6 TiB   OK                    >       |                 |
|      |              |  |   ...                                                               |                 |
|      |              |  |                                                                     |                 |
|      |              |  | Scrub                                                               |                 |
|      |              |  |   The last scrub ended on 14 December 2026 and repaired nothing.    |                 |
|      |              |  |   [ Scrub now ]  A scrub reads every disk for hours. You can use    |                 |
|      |              |  |                  the pool meanwhile, but it is a little slower.     |                 |
|      |              |  |                                                                     |                 |
|      |              |  | > Technical details                                                 |                 |
|      |              |  |   Mount point, settings and the ZFS report: vdevs, error counts,    |                 |
|      |              |  |   last scrub and damaged files.                                     |                 |
|      |              |  |                                                                     |                 |
|      |              |  | Delete this pool                                                    |                 |
|      |              |  +---------------------------------------------------------------------+                 |
+------+--------------+------------------------------------------------------------------------------------------+
```

### 5.4 ZFS pool "tank", 390 px

```
+--------------------------------------+
| [menu]  Atrium UI        [account]   |
+--------------------------------------+
| ZFS > tank                           |
| tank                                 |
| RAID-Z1, about 10.9 TiB for files    |
| Every disk is working.               |
|  +--------------------------------+  |
|  |  4 disks in 1 vdev             |  |
|  +--------------------------------+  |
|                                      |
| What it holds                        |
| tank/media                        >  |
|   2.1 TiB, SMB share "media"         |
| tank/backup                       >  |
|   640.0 GiB, no share                |
|                                      |
| Disks                                |
| /dev/sda  OK                      >  |
|   WDC WD40EFRX, 3.6 TiB              |
| ...                                  |
|                                      |
| Scrub                                |
| The last scrub ended on 14 December  |
| 2026 and repaired nothing.           |
| [ Scrub now ]                        |
| A scrub reads every disk for hours.  |
| You can use the pool meanwhile, but  |
| it is a little slower.               |
|                                      |
| > Technical details                  |
| Mount point, settings and the ZFS    |
| report: vdevs, error counts, last    |
| scrub and damaged files.             |
+--------------------------------------+
```

---

## 6. Copy for the catalogue

| Key                 | English                |
| ------------------- | ---------------------- |
| `help.heading`      | Help                   |
| `help.landmark`     | Help for {{page}}      |
| `help.show`         | Show help              |
| `help.command.show` | Show help on this page |
| `help.command.hide` | Hide help on this page |

Re-sorted strings for the two pilot pages:

| Key                             | Kind                   | New English                                                                                                                          |
| ------------------------------- | ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `system.time.about`             | Note                   | Logs, schedules and file times use the clock and time zone of the NAS. With time servers, the NAS keeps its clock correct by itself. |
| `system.time.zoneAbout`         | Note                   | Logs and schedules use this zone. Type a place to find it.                                                                           |
| `system.time.ntpAbout`          | Note                   | The NAS sets its clock from these servers over NTP and keeps it right. Without them, set the clock by hand in the classic interface. |
| `system.time.serversHint`       | Rule                   | Names or addresses, separated by commas.                                                                                             |
| `system.time.clientsAbout`      | Note                   | Computers that may ask this NAS for the time over NTP. Empty serves no one.                                                          |
| `system.time.clientsRule` (new) | Rule                   | Addresses, networks such as 192.0.2.0/24, or names, separated by commas.                                                             |
| `zfsCheck.cost`                 | Must see               | A scrub reads every disk for hours. You can use the pool meanwhile, but it is a little slower.                                       |
| `zfs.pages.pool.details.lead`   | Must see (description) | Mount point, settings and the ZFS report: vdevs, error counts, last scrub and damaged files.                                         |

Seen in passing: `zfsCheck.refused.rebuilding` says "A check cannot start during a rebuild". The
page calls it a scrub everywhere else (style guide 11.4, one word for one meaning). It should say
"A scrub cannot start during a rebuild."

Run `node tools/copy-check.mjs` on all of them.

---

## 7. Migration plan

### 7.1 Library (`@atrium-ui/react-ui-components`), by the design-system engineer

New, with stories for every state in both themes and both densities:

- `HelpProvider` and `useHelpHome()`: the page's notes in order, the marked note, and the home
  (margin or inline), measured on the page region like `useFormLayoutWide(ref, 900)`.
- `HelpNote`: one note (`owner`: page, section or field; `heading`; text). It renders into its
  home through a portal and keeps one `id` for `aria-describedby`.
- `HelpMargin`: the `aside`, its order, its mark, sticky and scrolling.
- `ShowHelpButton`: the toggle, its stored preference, its command-palette entries.
- `FieldRule`: the always-visible rule under a control. It can be `FieldHint kind="rule"`.

Changed (the prop names stay, so most call sites need no edit):

- `Page`: a grid with the margin when the home is the margin. The content cap moves from the
  page's `className` to its content column.
- `PageHeader about`: registers the page's note, and holds `ShowHelpButton` at the end of the
  title line.
- `PageSection lead`: registers a section note. `leadVisible` stays and means "Must see".
- `Field`, `FieldLabel`, `FieldHint`: `FieldHint` registers a field note and links it.
  `FieldHint visible` stays and means "Must see". `kind="rule"` is new.
- The 13 fields with a `hint` prop pass it through `FieldHint`, so they change in one place.
- `FormLayout`: forces the inline home, starting pressed.
- `Dialog`: inline home, the button in its header when it has notes.

Deleted after the sweep: `Explain`, `ExplainText`, `HelpPopover`, `GlossaryTerm`, and the
popover branch of `HelpDisclosure` (lab only). Add a lint rule that refuses an `Explain` import.

### 7.2 App (`omv-web-app`), by the React developer

- `ServiceSettingRow about`: a field note. Its `pe-7` room for the (i) goes. 43 rows, one edit in
  one file.
- `PluginField`: the plugin's `hint` becomes a field note, text only. One edit covers every
  plugin page.
- `SettingSwitch`, `SettingSelect`, `ServiceHeader`, `ServiceUnreadPage`: one edit each.
- The 11 direct `Explain` and `HelpPopover` sites in 9 files are rewritten by hand:
  `SshWayCard`, `CopyJobPage`, `RsyncModuleDialog`, `AddJobRun`, `AddJobDecisions` (3),
  `RsyncWhoChoice`, `JobSideQuestion`, `SharedFolderSummary`.
- **The copy sort** is the largest job: about 220 strings, each marked Rule, Must see, Note or
  Cut, with new keys where a string splits (as `clientsAbout` does). Expect about a quarter to
  become rules or must-see items and some to be cut.
- The lab (~75 uses) is not migrated. It stays as it is until it is deleted.

### 7.3 Slices

1. **Pilot**: the library pieces, Date and time, the ZFS pool page and one plugin settings page.
   Send screenshots at 1440, 1280, 1024 and 390, light and dark, both densities, before merge.
   **The owner decides here, before the sweep.**
2. **Settings pages**: every `ServiceSettingRow` page, and the copy sort for them.
3. **Create forms and dialogs**: `FormLayout` pages, the plugin form dialogs, the job pages.
4. **Retire**: delete `Explain` and the rest, add the lint rule, and rewrite style guide 5.3
   (draft in 7.4). Add a dated entry to `docs/journal.md`.

Tests: the note is in `aria-describedby` in both homes and when hidden; focus marks; hover
does not move the mark while a control has focus; the home switches at 900 px; the preference
survives a reload; axe in both homes.

### 7.4 Draft for style guide 5.3

**Help is visible text with one home** (owner, date). Sort every explanation into four kinds.
A **rule** (what the control accepts) stays under the control. A **must-see** item (a warning,
a consequence, a status, a count, a value that changes) stays where it applies. A **note**
(what a setting does, what is specific to openmediavault) goes to its help home. Text that
repeats its label is cut. When the page has room beside its content, the notes stand in the
help margin in page order, and the setting in focus or under the pointer marks its note. When
there is no room, each note goes under its owner, shown with **Show help**. No (i) is used.
Each control's `aria-describedby` reads its rule, note and error.

---

## 8. Why not the alternatives

- **Keep the (i) and make it quieter** (grey, click only). This fixes the colour and the
  accidental hover. But rules stay hidden, touch still needs one tap per field, and the empty
  space stays empty. Fluent's own limit is two or three per area. Our pages have 4 to 20.
- **A margin that shows only the note under the pointer** (the owner's first idea, read
  literally). The text would change as the pointer crosses the form. No source recommends this,
  and NN/g's timing guidance warns against it. Touch users would get nothing until they tap. A
  margin that shows every note and only marks one keeps the reserved place without these faults.
- **The AWS help panel** (Info links that open a side panel). It still needs one Info link per
  item, so the icons come back as links. And the panel is closed until the reader asks, which
  wastes the space we have.
- **A bottom sheet on the phone.** It covers the form that the note explains. The owner has ruled
  out full-height dialogs. Inline notes keep the label and its note together, as GOV.UK does.
- **Unraid's global switch.** It is kept only for the narrow home, with its faults fixed: the
  button has words, it is beside the title on every page, it starts off on pages the reader comes
  back to, and the reader's choice is kept.

---

## 9. Adversarial pass

### 9.1 Trying to break it

- **0 notes**: no margin, no button, no empty column. Checked on the ZFS pool page (5.3).
- **1 note**: a margin with one paragraph. That is still better than the empty space today.
- **A plugin with 40 fields**: the margin scrolls inside itself, and focus brings the marked note
  into view. More than 12 notes on one page is reported in the copy sort as a label problem. A
  plugin's own hints cannot be edited, so plugin pages are the stress case for the pilot.
- **A field that appears** (switching "Use time servers" on): its note appears in the margin in
  its place, with no motion. The cause is the reader's own action.
- **A plugin hint that interpolates values** (`textOf(field.hint, values)`): the note changes as
  the reader types. It is not a live region, so nothing is announced twice.
- **A 200-character label or a word with no break**: the margin heading wraps with
  `overflow-wrap: anywhere`. **Right to left**: the margin is at the inline end, by logical
  properties, so it is on the left. **Markup in a plugin hint**: drawn as text (UI-2).
- **The pending band is shown**: the sticky margin must sit under the band too. Use the same
  offset as the `FormLayout` rail, and check it with the band on.
- **Refresh, back, a second tab**: the preference is in browser storage and is read on load; the
  mark starts empty. A storage event keeps two tabs the same.
- **Session expires mid-form**: no change; the notes are part of the build.
- **The pointer sweeps across the form to Save**: the mark moves only after a 300 ms rest, and
  never while a control has focus. The worst case is a neutral fill changing once.
- **Resizing across 900 px**: the notes move between homes without being created again. Their
  `id` is kept, so `aria-describedby` does not break. A test covers it.
- **Hidden rules**: the sort could put a rule in a note by mistake. The review checklist asks of
  every note: "Can the reader type a wrong value without this?" If yes, it is a rule.

### 9.2 As someone who cannot see it

- **Tab through Date and time**: title, Show help (narrow only), Time zone, Use time servers,
  Time servers, Gives the time to, Save, the classic link. The margin is not a stop. Focus is
  always visible and in reading order.
- **Screen reader on "Time servers"**: "Time servers, edit text, pool.ntp.org..., Names or
  addresses, separated by commas. The NAS sets its clock..." The rule comes first, then the
  note. Loading, saved, applying and failed keep their live regions; nothing here changes them.
- **Colour alone**: the mark is fill plus ink. Show help pressed has `aria-pressed` and the fill.
- **200% zoom at 1440**: the region is about 540 px, so the home is inline. There is no sideways
  scroll, and the notes wrap.
- **Reduced motion**: the mark appears with no fade, and the margin jumps to the marked note.

### 9.3 Open risks for the owner

- **More words in view on desktop.** The margin shows every note. The owner's book complaint
  (2026-12-10) was about words inside the working column. The margin keeps them out of the
  working column, in smaller, secondary ink. The pilot screenshots must show it at 1440 with a
  long plugin page, so the owner can judge it.
- **Phone readers who never press Show help never see the notes.** That is the same as today,
  where they never tap the (i). The button has a word, not only an icon, and it is on every page.

---

## 10. Files read

- `.agents/skills/uiux-design/SKILL.md`, `.agents/skills/colour-theory/SKILL.md`
- `docs/design/style-guide.md` (4.7, 5.3, 6, 10, 11), `docs/design/design-language.md` (2, 6, 7),
  `docs/design/visual-foundation.md` (popover grounds), `docs/05-security.md` (UI-2, UI-13)
- `web/packages/react-ui-components/src/components/explain/explain.tsx`, `help/help.tsx`,
  `field/field.tsx`, `page-layout/page-layout.tsx`, `tip/`, `form-layout/`, `nav-rail/nav-rail.tsx`,
  `shell/shell.tsx`
- `web/apps/omv-web-app/src/components/molecules/ServiceSettingRow.tsx`, `PluginField.tsx`,
  `pages/DateTimePage.tsx`, `pages/ZfsPoolPage.tsx`, `organisms/ZfsCheckSection.tsx`,
  `locales/en/common.json`
