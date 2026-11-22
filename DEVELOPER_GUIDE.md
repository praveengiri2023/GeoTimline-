# GeoTimeline: Developer Guide (build it from scratch)

This guide explains everything a developer needs to know to build GeoTimeline from an empty folder to a deployed website: the tools to learn, the order to build things in, how every part works, the data and content rules, and the mistakes we already made so you don't have to.

> **GeoTimeline** is an interactive, child-friendly map of the 20th century (1900-1999) with a focus on India. Children drag a timeline, see events appear on a real world map, read and listen to short stories in English or Hindi, take a spoken "Cinematic Tour", answer quizzes to win stars, and build their own tours.
>
> Current size: 162 events (100 India-related), 87 state outlines, 162 hand-written quiz questions, about 6,400 lines of TypeScript/CSS, 102 unit tests.

---

## Contents

1. [What you need to know first](#1-what-you-need-to-know-first)
2. [Tools to install](#2-tools-to-install)
3. [Technology choices and why](#3-technology-choices-and-why)
4. [Project structure](#4-project-structure)
5. [Build order: the 16 phases](#5-build-order-the-16-phases)
6. [Phase details](#6-phase-details)
7. [Data and content rules](#7-data-and-content-rules)
8. [Design system](#8-design-system)
9. [Accessibility checklist](#9-accessibility-checklist)
10. [Security checklist](#10-security-checklist)
11. [Testing and quality](#11-testing-and-quality)
12. [Deployment](#12-deployment)
13. [Pitfalls we hit (and the fixes)](#13-pitfalls-we-hit-and-the-fixes)
14. [Commands cheat sheet](#14-commands-cheat-sheet)
15. [Ideas for the future](#15-ideas-for-the-future)

---

## 1. What you need to know first

| Skill | Level needed | Used for |
|---|---|---|
| HTML, CSS, JavaScript (ES2020+) | Good | Everything |
| TypeScript | Good: types, unions, generics, type guards | All source files |
| React 19 | Good: components, props, `useState`, `useEffect`, `useMemo`, `useRef`, `memo`, custom hooks | All UI |
| Next.js 15 App Router | Basic: `app/` folder, Client vs Server Components, API routes, `next/dynamic`, `next/font`, `next.config.mjs` | Pages, API, build |
| Tailwind CSS v4 | Basic, plus the `@theme` block | Styling |
| Leaflet / react-leaflet | Medium: map, tile layers, markers, `divIcon`, GeoJSON, tooltips, `useMap`, projections | The map |
| SQL (SQLite) | Basic: `CREATE TABLE`, `CHECK`, `SELECT` with bound parameters | Database |
| Web Speech API | Basic | Read aloud and tour voice |
| Git | Basic: branches, commits | Working safely |
| Some geography/GeoJSON | Basic: lat/lng, Polygon vs MultiPolygon | State outlines |

Good to know but not required: Zustand, Framer Motion, Vitest, GitHub Actions, WCAG contrast rules, Content-Security-Policy.

---

## 2. Tools to install

- **Node.js 20 LTS or newer** (22 recommended) and npm.
- **Git**.
- A code editor (VS Code with ESLint and Tailwind CSS IntelliSense extensions).
- **Google Chrome or Edge** for testing voices (Edge has the best "Natural" voices, Chrome has "Google हिन्दी").
- Optional: Python 3 (handy for one-off data scripts, such as simplifying map outlines).

---

## 3. Technology choices and why

| Layer | Choice | Why |
|---|---|---|
| Framework | **Next.js 15 (App Router) + TypeScript** | Pages and a small API in one project; one-command deploy to Vercel; strict types for the event data. |
| Database | **SQLite via `sql.js`** (WebAssembly) | Free, file-based, real SQL with `CHECK` constraints; no native compilation, so it installs on any OS and runs on serverless hosts. The data is read-only, so a bundled file is safe. |
| Static fallback | `public/data/events.json` | If the API fails, the app still works. Generated from the same seed. |
| Map | **Leaflet + react-leaflet** | Free, no API key or billing, small (~42 KB), perfect for 2D marker maps. |
| Tiles | Esri World Topo / World Imagery, OpenStreetMap | Free with attribution and no key. OSM tiles are for light use only (see Deployment). |
| State | **Zustand** | Tiny (~1 KB), no provider; `getState()` lets timers read fresh state without stale closures. |
| Styling | **Tailwind CSS v4** with design tokens in `@theme` | One place for colours, fonts and radii. |
| Motion | **Framer Motion** | Short enter/exit transitions; `MotionConfig reducedMotion="user"`. |
| Icons | **lucide-react** | Consistent line icons, tree-shakeable. |
| Fonts | **next/font/google**: Newsreader, Source Sans 3, Noto Sans Devanagari | Self-hosted at build time, so no runtime request to Google and the CSP can stay `font-src 'self'`. |
| Voice | **Web Speech API** (`speechSynthesis`) | Free, built into browsers, has Hindi voices on most devices. |
| Photos | **Wikipedia REST API** (`/api/rest_v1/page/summary/{title}`) | Free, no key; each photo links back to its article for attribution. |
| Tests | **Vitest** | Fast unit tests for pure functions. |
| CI | **GitHub Actions** + Dependabot | Lint, types, tests, build and `npm audit` on every push. |

---

## 4. Project structure

```
app/
  api/events/route.ts      REST API over SQLite (GET /api/events)
  layout.tsx               Fonts (next/font) and <html>
  page.tsx                 Loads data, filters it, assembles the screen
  globals.css              Design tokens (@theme) and all Leaflet/marker CSS
  error.tsx, global-error.tsx, not-found.tsx
components/
  Map/WorldMap.tsx         next/dynamic wrapper (ssr: false) + loading text
  Map/LeafletMapInner.tsx  Map, basemaps, markers, clusters, outline, spotlight, camera
  UI/TopBar.tsx            Logo, tours, India focus, type filters, More, stars, Help
  UI/EventList.tsx         Searchable list + explorer progress
  UI/TimelineScrubber.tsx  Two-handle year slider, play, quick years
  UI/EventDrawer.tsx       Event "magazine page": story, listen, quiz, photo, facts
  UI/QuizCard.tsx          3-question quiz with stars and "Did you know?"
  UI/StoryMode.tsx         Cinematic Tour engine and tour card
  UI/TourJourney.tsx       Coloured journey bar of the tour
  UI/TourDetails.tsx       Photo/documentation panel during the tour
  UI/CustomTours.tsx       My tours drop-down and tour builder
  UI/VoiceSettings.tsx     Language, voice, speed
  UI/WelcomeCard.tsx       First-visit guide (reopened by Help)
  UI/EventPhoto.tsx        Wikipedia photo figure
  UI/CategoryMark.tsx      Category shape (square/circle/triangle/diamond)
lib/
  db.ts                    sql.js database access (server only)
  eventParams.ts           Validates the API query string
  data.ts                  Client loader: API, validation, static fallback
  boundaries.ts            Loads state outlines
  categoryStyles.ts        Category colours, shapes, SVG
  cluster.ts, spread.ts    Marker clustering and fan-out layout
  narration.ts             What is spoken (year, title, story) and in which language
  speech.ts                Voice ranking, text clean-up, pacing, chime
  quiz.ts, quizBank.ts     Quiz generation and the hand-written question bank
  progress.ts              Explored events and stars (localStorage)
  customTours.ts           Custom tours (localStorage)
  wikipedia.ts, safeUrls.ts Photo fetch and URL validation
store/useTimelineStore.ts  Global Zustand store
types/event.ts             HistoricalEvent, Category, Region
db/events.seed.json        SOURCE OF TRUTH for events
db/geotimeline.db          Generated SQLite file
data/quiz/*.json           SOURCE OF TRUTH for quiz questions
public/data/events.json    Generated static fallback
public/data/boundaries.json State outlines (Natural Earth, simplified)
public/data/quiz.json      Generated quiz bank
scripts/seed.mjs           Builds db, events.json and quiz.json (with validation)
scripts/check.mjs          Health check
scripts/contrast.mjs       WCAG contrast check of the colour tokens
tests/                     Vitest unit tests
docs/DESIGN.md             Design system notes
.github/                   CI workflow and Dependabot
```

**Rule:** files under `db/` (except the seed), `public/data/events.json` and `public/data/quiz.json` are *generated*. Edit the seed or `data/quiz/`, then run `npm run db:seed`.

---

## 5. Build order: the 16 phases

Build in this order. Each phase gives you something working you can show.

| # | Phase | You can show |
|---|---|---|
| 1 | Project setup | Empty Next.js page |
| 2 | Data model and seed file | 10-20 events in JSON |
| 3 | SQLite database and seed script | `npm run db:seed` builds a database |
| 4 | API route | `GET /api/events?year=1947` returns JSON |
| 5 | Client data loading with fallback | Events load even if the API is down |
| 6 | Zustand store | Filters and selection in one place |
| 7 | The map | Markers on a real map |
| 8 | Timeline slider and filters | Map updates as you drag |
| 9 | Event list and event drawer | Click a marker, read the story |
| 10 | Wikipedia photos and state outlines | Photo + highlighted state |
| 11 | Voice: read aloud | Story is spoken in English or Hindi |
| 12 | Cinematic Tour | Automatic spoken tour |
| 13 | Kids features | Quiz, stars, progress, Surprise me, welcome guide |
| 14 | Custom tours | Children build their own tours |
| 15 | Map polish | Clusters, fan-out, tour spotlight |
| 16 | Hardening, tests, CI, deploy | Live, secure site |

---

## 6. Phase details

### Phase 1: Project setup

```bash
npx create-next-app@15 geotimeline --typescript --eslint --tailwind --app --no-src-dir --import-alias "@/*"
cd geotimeline
npm install leaflet react-leaflet sql.js zustand framer-motion lucide-react
npm install -D @types/leaflet @types/sql.js vitest
git init && git add -A && git commit -m "Start"
```

- Add `"engines": { "node": ">=20" }` to `package.json`.
- Use `npm ci` (not `npm install`) in CI so the lockfile is respected.
- In `next.config.mjs` set `poweredByHeader: false`, `serverExternalPackages: ['sql.js']`, and
  `outputFileTracingIncludes: { '/api/events': ['./db/geotimeline.db', './node_modules/sql.js/dist/sql-wasm.wasm'] }`
  so the database and the WebAssembly file are shipped with the API route.
- Also set `outputFileTracingRoot` to the project folder (see Pitfalls).

### Phase 2: Data model and seed file

`types/event.ts`:

```ts
export const CATEGORIES = ['war', 'science', 'politics', 'culture'] as const;
export const REGIONS = ['Europe', 'Asia', 'Americas', 'Africa', 'Oceania', 'Middle East'] as const;
export type Category = (typeof CATEGORIES)[number];
export type Region = (typeof REGIONS)[number];
export const MAX_SUMMARY_LENGTH = 120;

export interface HistoricalEvent {
  id: string;            // kebab-case + year, e.g. "salt-march-1930"
  title: string;
  year: number;          // 1900-1999 only
  dateString: string;    // "March 12 - April 6, 1930"
  lat: number; lng: number;
  country: string;       // present-day name; "Pakistan (then British India)" when it changed
  region: Region;
  category: Category;
  isMajor: boolean;      // only a few: about 24 of 162
  indiaRelated: boolean;
  shortSummary: string;  // max 120 characters
  kidStory: string;      // 2-3 simple sentences a child can follow
  titleHi: string;       // Hindi title
  kidStoryHi: string;    // Hindi story
  fullDescription: string; // grown-up details
  wikipediaTitle: string;  // exact English Wikipedia article name, e.g. "Salt_March"
}
```

Keep all events in `db/events.seed.json`. This file is the **source of truth**.

### Phase 3: SQLite database and seed script

`scripts/seed.mjs`:
1. Read and **validate every record** (types, ranges, lengths, unique ids). Fail loudly with the file and id.
2. Create the table with `CHECK` constraints so bad data cannot even be stored:
   `year BETWEEN 1900 AND 1999`, `lat BETWEEN -90 AND 90`, `category IN (...)`, `length(short_summary) <= 120`, etc. Add indexes on `year`, `region`, `category`.
3. Insert inside a transaction with a prepared statement.
4. `db.export()` to `db/geotimeline.db`.
5. Write `public/data/events.json` (static fallback).
6. Validate `data/quiz/*.json` and merge it into `public/data/quiz.json`.

`lib/db.ts` (server only): load the file once with `initSqlJs({ locateFile })`, cache the promise, reset it on error so the next request retries, and **only ever run `SELECT` with bound parameters**.

### Phase 4: API route

`app/api/events/route.ts`, `export const runtime = 'nodejs'`:

| Param | Example | Rule |
|---|---|---|
| `year` | `?year=1945` | integer 1900-1999, events up to that year |
| `from`, `to` | `?from=1947&to=1960` | integers, `from <= to` |
| `region`, `category` | `?region=Asia` | must be in the allowed list, or `All` |
| `india` | `?india=1` | `1` or `true` |
| `importance` | `?importance=major` | `major`, `minor` or `all` |
| `q` | `?q=berlin` | text search, cut to 100 characters |

- Put the validation in a **pure function** (`lib/eventParams.ts`) so it can be unit-tested.
- Invalid input returns **HTTP 400** with `{ error }`; database failure returns **500** with `{ error: 'Database unavailable' }`. Show internal error text only when `GEOTIMELINE_DEBUG=1`.
- Responses: `{ count, events }`, headers `Cache-Control: public, s-maxage=3600, stale-while-revalidate=86400` and `X-Content-Type-Options: nosniff`.

### Phase 5: Client data loading with fallback

`lib/data.ts` `loadEvents()`:
1. Fetch `/api/events`, then `sanitize()` (validate each event, drop invalid or duplicate ones, sort by year).
2. If that fails or is empty, fetch `/data/events.json` and sanitize it.
3. Never throw; return `{ events, problems, source }` so the page can show a helpful notice ("Could not load events" / "Your data files are outdated") with fix steps.

### Phase 6: Zustand store

`store/useTimelineStore.ts` holds everything shared between components:

- Filters: `yearFrom`, `yearTo` (default 1900-1947), `selectedRegion`, `selectedCategory`, `importance`, `searchQuery`, `indiaOnly` (default **true**).
- Selection and playback: `selectedEvent`, `isPlaying`, `dockCompact`, `showWelcome`.
- Tour: `isTourActive`, `tourEvents`, `tourStep`, `tourEventId`, `tourName`, `tourPaused`.
- Voice: `voiceEnabled`, `language` (`'en' | 'hi'`), `voiceNames`, `voiceRate`.
- Kids: `explored`, `stars`, `customTours`.

Rules:
- The lower year can never pass the upper one (clamp in the setters).
- Opening an event (`setSelectedEvent`) or a tour stop (`setTourEventId`) marks it as **explored**.
- Read browser storage **after mount** (`hydrateProgress`, `hydrateCustomTours`) so the server render and the first client render match.
- In timers use `useTimelineStore.getState()` to read fresh values.

The page derives `visibleEvents` with `useMemo` from the events plus the filters. Every component reads from the store, so map, list and drawer always agree.

### Phase 7: The map

- Leaflet touches `window` on import, so load it only in the browser:
  `const LeafletMapInner = dynamic(() => import('./LeafletMapInner'), { ssr: false, loading: () => <p>Loading the map…</p> })` inside a `'use client'` file.
- Import `leaflet/dist/leaflet.css`.
- `MapContainer` with `zoomSnap={0.5}`, `minZoom={2}`, `maxZoom={10}`, `worldCopyJump`, India view `[22.5, 77]` zoom 4.5, world view `[20, 0]` zoom 2.5.
- `LayersControl` with four basemaps: Colourful (Esri World_Topo_Map), Street (OSM), Satellite (Esri World_Imagery), Dark (OSM with CSS `filter: invert(1) hue-rotate(185deg) ...`). Always include attribution.
- Give the map container its own stacking context (`isolation: isolate; z-index: 0`) so Leaflet's z-indexes never rise above your panels.
- **Markers** are `L.divIcon` with inline SVG: a white round badge with a dark rim holding the category shape. **Cache icons** (category x major x selected x touring x small) so moving the timeline never rebuilds marker DOM. Wrap each marker in `React.memo`.
- **One component moves the camera** (`MapController`): `flyTo` on India-focus toggle, `flyToBounds` to the state outline on selection, with padding that leaves room for the top bar, drawer and timeline (read measured heights from CSS variables `--topbar-offset` and `--dock-offset`).

### Phase 8: Timeline slider and filters

- Two `<input type="range">` on top of each other ("dual range"). Track `pointer-events: none`, thumbs `pointer-events: auto`. When both thumbs overlap, raise the one that can still move.
- Draw it like a printed ruler: decade ticks and labels, the chosen range as a coloured band. Keep the JS constant `THUMB` equal to the CSS thumb width.
- **Play**: every 800 ms the upper year grows by 1 (`setInterval`, cleared on pause/unmount); stops at 1999.
- Quick-year presets: All years, Freedom struggle (1900-1947), Free India, World Wars, Space age.
- Top bar: Tours, India focus, Type (All/War/Science/Politics/Culture), and a **More** row with Big/Small events and Part of the world. Keep it simple for children.

### Phase 9: Event list and event drawer

- **List**: newest first, search box with a visible label, "34 events" as text, explorer progress bar ("You explored 5 of 34"), "Seen" marks, "Big event" label. It folds when an event opens so it does not cover the map.
- **Drawer** (right panel on desktop, bottom sheet on phones with "Show map / Read more"): kicker line (category / year / region), serif headline, one-line summary, place, **Story time** with a big "Listen to the story" button, the **quiz**, a photo figure with caption and "Photo: Wikipedia" credit, a facts list (date, place, coordinates), and "Grown-up details". Earlier/Later buttons at the bottom; **Escape** closes it.

### Phase 10: Wikipedia photos and state outlines

- Fetch `https://en.wikipedia.org/api/rest_v1/page/summary/{encodeURIComponent(title)}`; cache results in a `Map`; abort on unmount. Ask for a sharper thumbnail by replacing `/NNNpx-` with `/500px-`, and fall back to the original, then to a "No photo" placeholder.
- **Validate the URLs before use** (`lib/safeUrls.ts`): images only from `https://thumb.wikimedia.org` or `https://upload.wikimedia.org`; article links only `https://en.wikipedia.org/...`.
- **State outlines**: from Natural Earth 1:10m admin-1 (public domain). Simplify (Douglas-Peucker, 3 decimals, drop tiny islands) and store in `public/data/boundaries.json` as `{ regions: { id: { name, country, bounds, geometry } }, events: { eventId: regionId } }`. **Every event needs a mapping**; `npm run check` reports coverage.
- Draw the outline as GeoJSON: a white glow underneath, a bold line in the category colour, a light fill, and a name label. Build tooltip content as a **DOM node** (`textContent`), never as an HTML string.

### Phase 11: Voice (read aloud)

`lib/speech.ts` and `lib/narration.ts`:
- **Pick the best installed voice** per language by scoring names: "Natural/Neural" (Edge), "Online", "Google", Apple "Premium/Enhanced" score high; novelty and robotic voices are blocked. Prefer `en-IN` for English and `hi-IN` for Hindi. Let the child choose a voice in settings.
- **What is spoken**: the year ("The year 1930." / "साल 1930।"), then the title, then the story, with short pauses (300 ms, 550 ms).
- **Clean the text**: expand Dr./Mr., spell acronyms (I S R O), "14-15" -> "14 to 15", and in Hindi say years as words (1930 -> "उन्नीस सौ तीस", using a list of Hindi number words 1-99, because Hindi numbers are irregular).
- **Even pace**: measure each voice's real words-per-second and adjust the rate to a target (2.3 wps English, 2.5 Hindi).
- **Chrome bug**: online voices stop after ~15 s. Split text into passages of max ~180 characters and call `speechSynthesis.pause(); resume()` every 10 s while speaking.
- **No Hindi voice on the device**: read in English and tell the child, instead of staying silent.
- Only one speech at a time: `stopSpeaking()` before starting a new one; wait ~80 ms after `cancel()` (Chrome).

### Phase 12: Cinematic Tour

`components/UI/StoryMode.tsx`:
- Starting takes a **snapshot** of the events on the map (`startTour(events)`), sorted by year. Start it **inside the click** (browsers require a user gesture for speech and audio); also call `unlockAudio()` there.
- For each stop: set `tourEventId` (camera flies there), play a soft chime (WebAudio, two sine notes), start speaking after 700 ms, and move on only when **both** a minimum time (5.5 s) has passed **and** the voice has finished (safety cap 60 s), then a 1 s breath.
- Pause/Resume (resume replays the stop), Previous/Next, Voice on/off, voice settings, Exit, **Escape** exits. Hide the timeline bar during the tour.
- Visuals: tour card with a category-coloured edge, category and year badges, "Up next", a **journey bar** (one coloured segment per stop; tap to jump), and a photo/documentation panel. On the map, a **spotlight** dims everything outside the state, and the current marker is larger with a ripple and a permanent year/title callout.
- The spotlight is a polygon covering the world with holes for the region. Give it its **own SVG renderer with `padding: 4`**, otherwise it shrinks to a small box during camera flights.

### Phase 13: Kids features

- **Quiz** (3 questions per event):
  1. a **hand-written question** about something that happened in the event (from `data/quiz/`), with a "Did you know?" fact;
  2. "What happened?" (pick the right summary among other events' summaries);
  3. "Which happened first?" or "What kind of event was this?".
  Wrong answers are crossed out (the answer is never given away); a **right first answer earns a star**. Questions and answer order are deterministic per event (seeded hash) so they do not jump around.
- **Stars and progress** saved in `localStorage` (`geotimeline.progress.v1`), validated on read.
- **Surprise me!** opens a random event the child has not seen yet.
- **Welcome guide** on first visit, reopened by **Help**.

### Phase 14: Custom tours

- Drop-down under the top bar: Create, find, play, edit (rename, add, remove, reorder, sort by year), delete with confirmation.
- Stored in `localStorage` key `geotimeline.tours.v1` (max 50 tours, 60 stops, 40-character names); everything read back is validated.
- While a custom tour plays, the map shows only its stops joined by a dotted route line.

### Phase 15: Map polish (clusters and fan-out)

`lib/cluster.ts` and `lib/spread.ts`, recomputed on every `zoomend`, working in **screen pixels** (`map.project` / `map.unproject`):
- Events within ~46 px become **one numbered cluster dot**; its ring is a `conic-gradient` of the category colours inside. Tapping flies in until it splits.
- Events at the **same spot** (Delhi has ~20) cannot be split by zooming. From zoom 6, and always at the maximum zoom, they **fan out** (circle for up to 8, sunflower/golden-angle pattern for more) with thin lines and a dot at the real place.
- A final relaxation pass pushes apart anything still touching, using each marker's real radius.
- The **open event and the current tour stop are pinned**: never clustered, never moved.
- Smaller badges below zoom 4 (world view).

### Phase 16: Hardening, tests, CI and deploy

See sections 10-12.

---

## 7. Data and content rules

**Events**
- 20th century only (1900-1999). Each event needs every field in the data model.
- `id`: kebab-case plus year (`swadeshi-movement-1905`). Never change an id once published (quiz, progress and custom tours refer to it).
- `shortSummary` at most 120 characters. `kidStory` 2-3 short sentences, simple words, no gore; for sad events, be gentle and factual and end with what we learned.
- Countries: present-day name, with "(then ...)" when it changed: "Bangladesh (then British India)".
- `isMajor` sparingly (about 15% of events).
- Check `wikipediaTitle` exists: open `https://en.wikipedia.org/wiki/<title>`.
- Add a state outline mapping in `boundaries.json` for every new event.
- Curriculum: topics follow the NCERT modern history syllabus (Class 8 *Our Pasts III*, Class 9-10 *India and the Contemporary World*, Class 12 *Themes in Indian History III* and *Politics in India since Independence*).

**Hindi**
- Every event has `titleHi` and `kidStoryHi`; every quiz question has `qHi`, `aHi`, `wHi`, `whyHi`.
- Use simple everyday Hindi in Devanagari, end sentences with "।".
- Have a native speaker or teacher review all Hindi.

**Quiz questions** (`data/quiz/*.json`)
```json
{"id":"salt-march-1930",
 "q":"What did Gandhi make at the end of the Salt March?","a":"Salt from seawater",
 "w":["Sugar from sugarcane","A big boat"],
 "why":"He walked about 240 miles in 24 days from Sabarmati Ashram to Dandi.",
 "qHi":"...","aHi":"...","wHi":["...","..."],"whyHi":"..."}
```
- Ask about **something that happened in the event**, answerable from the kid story on the page.
- Two wrong answers: believable but clearly wrong; all three different.
- "Did you know?": one extra, **verified** fact. Double-check every number and date (we caught two mistakes ourselves).

**Workflow:** edit seed / quiz files -> `npm run db:seed` -> `npm run check` -> `npm test` -> restart the dev server.

---

## 8. Design system

Full details in `docs/DESIGN.md`. In short:
- **Paper and ink**: warm off-white panels (`#f5f1e8`, `#fbf9f4`), near-black text (`#1c1915`), hairline rules, one accent (oxblood `#8a2a1a`).
- **Category = colour + shape** (never colour alone): War brick square, Science teal circle, Politics ochre triangle, Culture plum diamond.
- **Type**: Newsreader (serif) for headlines, years and stories; Source Sans 3 for the interface; Noto Sans Devanagari for Hindi; tabular numerals for years.
- Tokens live in the `@theme` block of `app/globals.css` and become Tailwind classes (`bg-paper`, `text-ink-muted`, `border-rule`).
- Motion 150-250 ms ease-out; nothing loops except the gentle tour ripple, which turns off with reduced motion.
- No glassmorphism, neon glow or emoji icons.

---

## 9. Accessibility checklist

- [ ] All text passes WCAG 2.2 AA contrast: run `npm run check:contrast` after changing any colour.
- [ ] Visible 2 px focus ring on every control, including slider thumbs and markers.
- [ ] Touch targets at least 44 px on phones.
- [ ] Information is never carried by colour alone (shapes, words such as "Big event", "Seen").
- [ ] ARIA labels on icon buttons; `aria-pressed` on toggles; `aria-live` for quiz feedback and tour titles.
- [ ] `lang="hi"` on Hindi text so screen readers switch voice.
- [ ] Escape closes the drawer, the tour and dialogs.
- [ ] `prefers-reduced-motion` respected (CSS media query + `MotionConfig reducedMotion="user"`).

---

## 10. Security checklist

- [ ] `npm audit --audit-level=high` passes. Pin patched transitive packages with `overrides` when needed (we pin `postcss`, `minimatch`, `vite`).
- [ ] Security headers in `next.config.mjs` `headers()` (works on any host): Content-Security-Policy listing only the exact hosts used (tiles, `en.wikipedia.org`, `thumb.wikimedia.org`, `upload.wikimedia.org`), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, and HSTS in production. Allow `'unsafe-eval'` and websockets **only in development**.
- [ ] If you add a tile provider or image host, add it to the CSP **and** to `lib/safeUrls.ts`.
- [ ] Validate all third-party URLs before rendering.
- [ ] No `dangerouslySetInnerHTML` with data; Leaflet tooltips built from DOM nodes.
- [ ] Every `localStorage` read validated and wrapped in try/catch.
- [ ] API: validated parameters, parameterised SQL, read-only database, no internal errors shown to visitors.
- [ ] External links use `rel="noopener noreferrer"`.
- [ ] Error pages (`error.tsx`, `global-error.tsx`, `not-found.tsx`) with no stack traces.
- [ ] `.gitignore` covers `.env*`; no secrets in the repo.

---

## 11. Testing and quality

- **Unit tests (Vitest)** for pure logic: event validation, API parameters, URL checks, quiz generation and bank, speech text clean-up (Hindi years), clustering and fan-out. Keep logic in `lib/` as pure functions so it is easy to test.
- **Run before every commit:** `npm run lint`, `npx tsc --noEmit`, `npm test`, `npm run check`, `npm run check:contrast`, `npm run build`.
- **Manual checks in the browser** at 1440 px and 390 px wide: all four basemaps, drawer, quiz, tour (English and Hindi, sound on), custom tour create/edit/delete, zoom in and out (clusters), DevTools console free of CSP violations.
- **Voice must be tested by ear** on a real device: Edge (Natural voices), Chrome (Google हिन्दी), Android, iPhone.
- **Next step** (not done yet): Playwright browser tests in CI.

---

## 12. Deployment

**Recommended: Vercel (free Hobby plan).**
1. Push to GitHub (include `db/geotimeline.db` and `package-lock.json`).
2. Vercel -> Add New -> Project -> import -> Deploy. No environment variables are required.
3. Turn on Deployment Protection for preview deployments.

Any other Node host works: `npm ci && npm run build && npm run start`.

| Variable | Purpose |
|---|---|
| `GEOTIMELINE_DEBUG=1` | Show internal error text in API 500 responses (never in production) |

**Before a public launch with real traffic:** `tile.openstreetmap.org` is for light use only. Switch Street/Dark to a commercial or self-hosted tile provider, check its terms, and add its host to the CSP. For rate limiting, use the host's firewall (for example Vercel Firewall), not an in-app counter.

After deploying: check headers at securityheaders.com, open the console for CSP errors, and test the voice on a phone.

---

## 13. Pitfalls we hit (and the fixes)

| Problem | Cause | Fix |
|---|---|---|
| `window is not defined` | Leaflet imported on the server | `next/dynamic` with `ssr: false` inside a client component |
| Next.js used the wrong project root | A stray `package-lock.json` in a parent folder | `outputFileTracingRoot` in `next.config.mjs` |
| `npm install` crashes with `Cannot read properties of null (reading 'edgesOut')` | npm 10 bug resolving Vite 8's optional peer dependencies | Override `vite` to a 7.x version |
| Wikipedia photos disappeared after adding URL checks | Thumbnails now come from `thumb.wikimedia.org`, not only `upload.wikimedia.org` | Allow both hosts in the check and in the CSP |
| CARTO dark tiles show "API KEY REQUIRED" | CARTO now needs a key | Use OSM tiles with a CSS invert filter |
| Region name could inject HTML | Leaflet inserts string tooltip content as HTML | Pass a DOM node with `textContent` |
| Old events "disappeared" after adding new ones | New markers at the same coordinates covered them | Clustering + fan-out; check that dots add up to the list count |
| Fanned markers spread over other countries when zoomed out | Too many markers for the space | Clusters when zoomed out, smaller badges below zoom 4 |
| Delhi cluster never split | Points just far enough apart to look "splittable" at max zoom | Always fan out at the maximum zoom |
| Tour spotlight shrank to a small box during flights | Leaflet clips paths to the view plus 10% | Own `L.svg({ padding: 4 })` renderer for the spotlight |
| Stories cut off half-way in Chrome | Chrome stops online voices after ~15 s | Short passages + pause/resume keep-alive |
| Hindi "डॉ." not expanded | JavaScript `\b` does not work with Devanagari | Use `(^|\s)` instead of `\b` |
| Hindi years read badly | Voices read digits awkwardly | Convert 1900-1999 to Hindi words |
| No chime on the first stop | Browsers block audio without a user gesture | `unlockAudio()` inside the click that starts the tour |
| Merge script reordered fields of old events | Re-serialised every record | Only re-shape new records; diff should show additions only |
| Running `next build` broke the running dev server | Both use the `.next` folder | Build in a separate git worktree while dev is running |
| Build hung once | First download of Google Fonts on a slow connection | Retry; fonts are cached afterwards |
| A "fact" was wrong (indelible ink in 1951) | Writing from memory | Verify every date and number before adding it |

---

## 14. Commands cheat sheet

| Command | What it does |
|---|---|
| `npm ci` | Install exactly what the lockfile says |
| `npm run dev` | Development server at http://localhost:3000 |
| `npm run db:seed` | Validate data, rebuild the database, `events.json` and `quiz.json` |
| `npm run check` | Health check of data files and outlines |
| `npm test` | Unit tests |
| `npm run check:contrast` | WCAG contrast check |
| `npm run lint` / `npx tsc --noEmit` | Lint / type-check |
| `npm run build` then `npm run start` | Production build and server |
| `npm audit --audit-level=high` | Security audit |

---

## 15. Ideas for the future

- Playwright end-to-end tests in CI.
- Reward badges at 10, 25 and 50 stars; a printable "explorer certificate".
- Read quiz questions aloud for younger children.
- More regional languages (Bengali, Tamil, Marathi) using the same `titleHi`/`kidStoryHi` pattern.
- Teacher mode: pick a chapter, build a class tour, export a worksheet.
- Pre-recorded or neural TTS audio for identical voice quality on every device.
- A commercial tile provider for public launch.
