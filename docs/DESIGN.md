# GeoTimeline design notes

The interface is styled like a printed history atlas or a museum's online exhibition, not like a dashboard. The map and the stories come first; the controls stay quiet and stay out of the way.

All tokens live in the `@theme` block at the top of `app/globals.css`, so Tailwind generates classes such as `bg-paper`, `text-ink-muted` and `border-rule` from them. Change a value there and it changes everywhere.

## Principles

1. **Paper and ink.** Warm off-white surfaces, near-black text, hairline rules. Panels sit on the map as solid paper, with no blur or glow.
2. **One accent.** Oxblood marks the chosen year range, the tour's progress and the main call to action on the welcome card. Everything else is ink.
3. **Colour is never the only signal.** Each category has a muted ink colour *and* a shape, and every list row also prints the category's name.
4. **Rules separate, shadows don't.** 1 px rules divide content. Shadows are barely visible and only lift panels off the map.
5. **Almost nothing loops.** Motion is short (150 to 250 ms), eases out, and responds to something the visitor did. The one exception is the gentle ripple around the current stop of a running tour, which helps children follow the tour and switches off with reduced motion.

## Colour

| Token | Value | Use |
|---|---|---|
| `paper` | `#f5f1e8` | Page and input backgrounds |
| `paper-raised` | `#fbf9f4` | Panels on the map, the drawer, menus |
| `paper-sunk` | `#ebe5d8` | Hover, selected rows, map background while tiles load |
| `ink` | `#1c1915` | Headings, body text, primary buttons |
| `ink-muted` | `#4d463c` | Secondary text, dek, captions |
| `ink-faint` | `#665e51` | Kickers and labels (still AA on every surface) |
| `rule` | `#d8cfbe` | Hairlines between content |
| `rule-strong` | `#857a66` | Borders of buttons, inputs and selects (3:1 against every surface) |
| `accent` | `#8a2a1a` | Selected year range, tour progress, welcome step numbers, delete confirmation |
| `accent-soft` | `#f1e2dc` | Brief highlight of a tour you just saved |
| `focus` | `#1f4f9c` | Keyboard focus ring (2 px, offset 2 px) |
| `ok` / `ok-soft` | `#2e6338` / `#e4eedd` | Right quiz answer, explored progress, "Seen" marks |
| `star` | `#a66b12` | Star icons (icon only, 3:1 or more on every surface) |
| `warn` / `warn-soft` | `#7a4b00` / `#f6ead2` | Notices (no Hindi voice, invalid tour) |

### Categories

| Category | Colour | Shape |
|---|---|---|
| War | `#9b3426` brick | Square |
| Science | `#2c6473` slate teal | Circle |
| Politics | `#80541a` ochre | Triangle |
| Culture | `#6b4a86` plum | Diamond |

The shapes are drawn with roughly equal areas so no category looks more important than the others. Shapes are defined once in `lib/categoryStyles.ts` (SVG for the map markers) and `components/UI/CategoryMark.tsx` (JSX for lists and labels).

### Contrast

`npm run check:contrast` reads the tokens from `globals.css` and checks every text pair against WCAG 2.2 AA (4.5:1), plus 3:1 for control borders and the focus ring (1.4.11). Current results: body text 13.9 to 16.6:1, secondary text 7.4 to 8.8:1, the faintest label colour 5.1:1, category inks 5.2 to 6.9:1, control borders 3.4 to 4.0:1, focus ring 6.3 to 7.5:1. Disabled controls are exempt and use a faded ink.

## Type

| Role | Face | Notes |
|---|---|---|
| Headlines, event titles, years | **Newsreader** (serif) | Made for news reading at text and display sizes. Years and coordinates use tabular, lining numerals (`.tnum`). |
| Interface and body | **Source Sans 3** (humanist sans) | Clear at small sizes, wide range of weights. |
| Hindi | **Noto Sans Devanagari** | The Latin faces have no Devanagari glyphs; this face sits in both font stacks. |

All three are loaded with `next/font/google`, which downloads them at build time and serves them from the app's own domain. No request goes to Google at runtime, and the CSP keeps `font-src 'self'`.

Scale (rem): kicker 0.75 uppercase with 0.08 em tracking · meta 0.75 to 0.875 · body 0.9375 to 1 · story 1.125 (serif) · list titles 0.9375 (serif) · panel titles 1.25 to 1.5 · drawer headline 1.75 · year readout 1.5 to 2.25. Long text has a measure of at most 65 characters (`max-w-[65ch]`).

## Space, radius, elevation

- Spacing follows a 4/8 px rhythm (Tailwind's default scale).
- Radius: 3 px (labels), 6 px (controls), 8 px (panels). The year handles are square-cut ink bars with a notch.
- Shadow: `shadow-panel` (`0 1px 2px` + `0 4px 16px`, both at 6% ink). Modal dialogs use a slightly deeper shadow over a 40% ink scrim.

## Components

- **Top bar**: a full-width paper strip with a hairline under it, with controls grouped as *Tours and India focus*, *Show*, *Region* and *Subject*. Group labels appear from 1024 px. On phones the filters scroll sideways and every control is 44 px tall.
- **Events list**: serif title, the count in plain text ("34 events"), a labelled search field, rows divided by rules, and an ink bar marking the selected row.
- **Map markers**: the category shape on a round white badge with a dark rim and a soft shadow, like a map pin, so every event stands out on the light, dark and satellite maps. Badges are 38 px (major) and 28 px (minor), inside a 44 or 36 px hit box. The selected event gets a solid ink ring. Tooltips are paper cards with a serif title.
- **State outline**: a 2.5 px dashed line in the category colour over a paper halo, a 12% fill and a small uppercase label. It doesn't animate.
- **Timeline bar**: a ruled line with decade ticks, half-decade ticks and decade labels (every other one on phones), the chosen range as a 4 px oxblood band, and serif year readouts. The handles are 12 px ink bars inside a 28 by 44 px hit area.
- **Event drawer**: an editorial page with a kicker (category, year, region, *Major event*), serif headline, italic dek from the summary, place line, "Story time" with plain-text *Read aloud*, a photo figure with caption and "Photo: Wikipedia" credit, facts as a ruled definition list, and *Grown-up details* as a disclosure.
- **Tour spotlight (map)**: everything outside the current state is dimmed (42% ink, drawn on its own SVG layer with a large clip margin so it survives camera flights); the state has a 4.5 px solid outline in the category colour on an 11 px white glow and a 24% tint; its name is a chip in the category colour; the current marker is a 50 px badge ringed in its colour with a 2.4 s ripple and a permanent callout (year on the category colour, title on paper).
- **Tour panel**: a 6 px top edge, filled category badge and year badge in the category colour; a journey bar with one segment per stop in its category colour (done solid, upcoming 45%, current tall with an ink outline); an *Up next* line and a colour key.
- **Tour panel (base)**: a paper card with the kicker, controls as plain icon or text buttons, the serif title and a 2 px progress line.
- **Quick quiz**: a paper card under the story with three 48 px answer buttons (years in a row, places stacked). A wrong pick turns oxblood with a strike-through and an ✕, the right one turns green with a ✓, and the result is announced through `aria-live` as well as by colour and icon.
- **Explorer progress**: a thin green bar and "You explored N of M" under the Events title, plus a "Seen" mark on each opened row.
- **Basemap switcher**: a small paper card labelled "Map". Names have no emoji. On phones it uses two columns of 44 px rows.

## Motion

- Panel and drawer transitions: 200 to 250 ms, ease-out (`cubic-bezier(0.2, 0.7, 0.2, 1)`), opacity plus a short slide. No springs, no bounce.
- Removed: pulsing rings on major markers, the bouncing selected marker, the marching dashes on the state outline, the radar loader, `animate-ping` on the tour button, and the "Initializing Satellite Map Layer..." text.
- `prefers-reduced-motion: reduce`: CSS transitions and animations drop to near zero, and Framer Motion runs with `reducedMotion="user"`, so panels appear without moving. Map flights are Leaflet's and still run, because they are how the map shows where an event is.

## Accessibility checklist

- Text contrast AA everywhere (scripted check above).
- Visible 2 px focus ring on every interactive element, including the slider handles and map markers.
- Touch targets at least 44 px on phones: buttons, selects, list rows, preset chips, basemap rows, the drawer's handle and the earlier/later buttons. Markers have a 36 to 44 px hit box (WCAG 2.2's minimum is 24 px), and the Events list offers the same events as full-width 44 px rows.
- No information by colour alone: shapes on markers, category names in every list row, "Major" printed as a word, and the selected row marked by an ink bar as well as a tint.
- Hindi text has `lang="hi"` where it is rendered, so screen readers switch voice.
