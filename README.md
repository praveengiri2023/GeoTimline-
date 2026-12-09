# GeoTimeline

An interactive, kid-friendly map of the 20th century with a **special focus on India**. Drag a timeline from 1900 to 1999 and watch 162 landmark events appear on a real world map, 100 of them India-related, from the Partition of Bengal and Jallianwala Bagh to the Salt March, Independence, the Constitution, ISRO, the 1983 World Cup, Bhopal, the 1991 reforms and Kargil. Click a marker or a list entry for the full story, search and filter events, switch between dark, street and satellite maps, or press **Cinematic Tour** for an automated walkthrough of five defining moments.

Built with Next.js (App Router), TypeScript, Tailwind CSS, Leaflet, Framer Motion, Zustand and SQLite.

## Key Features

- **Design:** a paper-and-ink look, styled like a printed history atlas: warm off-white panels with hairline rules, Newsreader serif headlines, Source Sans 3 for the interface and Noto Sans Devanagari for Hindi. Every category has a colour *and* a shape, so colour is never the only signal. All text passes WCAG 2.2 AA contrast (`npm run check:contrast`). Design decisions and tokens: [`docs/DESIGN.md`](docs/DESIGN.md).
- **Branding:** the GeoTimeline logo (headphones around a landmark pin, with a gold orbit and hourglass) appears in the top bar, on the welcome card and as the browser-tab icon. The top bar is one slim row of grouped controls; the number of events is printed on the Events list ("34 events") and on the Cinematic Tour button ("34 stops").
- **Real world map** with four free, key-free basemaps: Colourful (Esri topographic), Street (OpenStreetMap), Satellite (Esri imagery) and Dark (OpenStreetMap recolored). Smooth camera transitions.
- **State outline highlight:** clicking any event (marker, list, arrows or tour) flies the camera to the state, province or district where it happened and draws its dashed, coloured outline with a name label. Outlines come from Natural Earth (public domain) and are present-day boundaries, simplified, for orientation only.
- **Built for kids:** clear shaped markers (■ war, ● science, ▲ politics, ◆ culture), a short "Story time" for every event written in simple words, a **Read aloud** button, a welcome guide, earlier/later event buttons, and one-tap year windows such as "Freedom struggle".
- **Learn by playing:** every event has a **Quick quiz** of three questions, in English or Hindi, with big answer buttons. The first is a **hand-written question about something that happened in the event** (for example *What did Gandhi make at the end of the Salt March?* or *How did the villagers save their trees in the Chipko movement?*), followed by a **Did you know?** fact. Then come *What happened?* (pick the right summary) and *Which happened first?* or *What kind of event was this?*. Each right first answer earns a star. A wrong answer is crossed out so the child can try again, without giving the answer away; a right answer on the first try earns a **star**. The star count is shown in the top bar. The Events list shows **"You explored 5 of 34"** with a progress bar, marks opened events as **Seen**, and celebrates when every event on the map has been explored. **Surprise me!** opens a random event the child has not seen yet, and **Help** reopens the welcome guide. Progress is saved in the browser (`geotimeline.progress.v1`).
- **Simple controls:** the top bar shows only Tours, India focus and the event types; the size filter (Big / Small events) and Part of the world sit under **More**.
- **Year range filter:** a two-handle slider sets both a lower and an upper year limit (default 1900 to 1947). Play grows the window forward one year every 800 ms.
- **Cinematic Tour of everything on the map:** it visits every event currently shown, in order of year, with or without filters (try India focus + Major for a short tour, or no filters at all for all 162). A soft chime marks each new stop, then the voice reads **the year, the title and the story** in **English or Hindi**, with short natural pauses (Hindi years are said as words, e.g. *उन्नीस सौ तीस*; if the device has no Hindi voice the story is read in English and the tour says so). On the map the current stop is **spotlighted**: everything outside its state is gently dimmed, the state gets a bold outline in the category colour with a coloured name chip, and the marker grows, ripples and carries a callout with the year and title. The tour card is colour-coded by category and has a **journey bar** (one coloured segment per stop; tap one to jump there). A **Pause / Resume** button stops the voice and the timer at any moment (the camera stays on the current event; **Resume** replays that stop from its beginning), previous/next buttons let you skip (also while paused), and a Voice on/off and a settings button (language, voice, speed) sit in the tour panel. A **photo and documentation panel** (Wikipedia photo, story, date, place and the full description) appears in the right-hand corner during the tour.
- **Major / Minor filter:** show only major events, only minor events, or both, in the top bar (also `?importance=major|minor` in the API).
- **Custom tours:** press **Tours** in the top bar (it opens a small drop-down under the bar, so nothing floats over the map), then **Create tour**. In the pop-up you name the tour, pick events one by one (search, or India-only), reorder them with the arrow buttons or **Sort by year**, and press **Create tour**. Saved tours are listed in the drop-down, where you can **find** one by name, **play** it, **edit** it (rename, add, remove, reorder) or **delete** it (with a confirmation). While a custom tour plays, the map shows only its stops joined by a dotted route line, with the same voice, Hindi option and photo and documentation panel as the normal tour. Tours are saved in the browser (localStorage), so they stay on that device and browser; there is no account.
- **Clear map while you read:** the timeline bar is small by default (Quick years expands it, Smaller shrinks it) and is hidden during the tour; the map is never dimmed; the events list folds to its title bar when an event opens; and the camera frames the highlighted state in the space left free by the top bar, the drawer and the timeline bar. On phones the bottom sheet shrinks to a strip with "Show map".
- **India focus (on by default):** the map opens on India and shows only India-related events (freedom struggle, wars, science, politics, culture and Indians abroad). One click on the **India focus** button switches to world history and flies the camera to the whole globe.
- **SQLite database** with 162 curated events from 1900 to 1999 (the 20th century only), 100 of them India-related. 29 were added to follow the NCERT modern-history syllabus (Class 8 *Our Pasts III*, Class 9-10 *India and the Contemporary World*, Class 12 *Themes in Indian History III* and *Politics in India since Independence*): Swadeshi, Home Rule, Lucknow Pact, Kheda, Rowlatt, Khilafat, Bardoli, Gandhi-Irwin Pact, the 1935 Act, Cripps and Cabinet Missions, the Constituent Assembly, the Five-Year Plans, linguistic states, Panchsheel, Bandung, the Non-Aligned Movement, Chipko, the JP Movement, Narmada Bachao Andolan, Panchayati Raj, Bretton Woods and more. Every event has a `kid_story`, a Hindi title and a Hindi story. About half of the India entries were added from Wikipedia's *Timeline of Indian history* (Champaran, Non-Cooperation, Chauri Chaura, the Poona Pact, the Lahore Resolution, Hyderabad, Sikkim, the Odisha cyclone and more).
- **Clusters when zoomed out:** nearby events merge into one numbered dot whose ring shows the mix of event types (red war, teal science, brown politics, purple culture). Tap a dot, or zoom in, and it splits into smaller groups and finally single markers. Events that happened at the same spot (Delhi has about 20) fan out around it once you are zoomed in close, with thin lines to a dot at the real place. The open event and the current tour stop are always drawn on their own, never hidden in a dot.
- **Interactive events:** markers (larger shapes for major events, smaller ones for minor events; the selected event gets an ink ring) show a hover tooltip and open the detail drawer on click. A searchable **Events list** panel does the same, so events are always reachable even when markers overlap.
- **Filters:** region, category (War, Science, Politics, Culture) and free-text search, with a live count.
- **Event detail drawer:** laid out like a magazine page: a kicker line (category, year, region), serif headline, one-sentence summary, the story with Read aloud, a captioned Wikipedia photo with credit and article link, and the facts in a ruled list. Right-hand panel on desktop, bottom sheet on phones.
- **Resilient data layer:** every record is validated; if the database API fails, the app falls back to a static JSON copy generated from the same seed.
- **Responsive and accessible:** 44 px touch targets on phones, a visible focus ring on every control, ARIA labels, Escape to close the drawer or exit the tour, and reduced motion when the device asks for it (no looping animations at any time).

## Architecture

```mermaid
flowchart TD
    SEED["db/events.seed.json<br/>source of truth"] -->|"npm run db:seed"| DB[("db/geotimeline.db<br/>SQLite, CHECK constraints")]
    SEED -->|"npm run db:seed"| STATIC["public/data/events.json<br/>static fallback"]

    DB --> DBLIB["lib/db.ts<br/>read-only, parameterized queries"]
    DBLIB --> API["GET /api/events<br/>year, region, category, q"]

    API -->|"fetch"| LOAD["lib/data.ts getEvents()<br/>validate, dedupe, sort"]
    STATIC -.->|"fallback"| LOAD
    LOAD --> PAGE["app/page.tsx<br/>visibleEvents = useMemo(filter)"]

    STORE[("Zustand store<br/>year, region, category, search,<br/>selectedEvent, isPlaying, tour")]
    PAGE <-->|"selectors"| STORE

    PAGE --> MAP["WorldMap (next/dynamic, ssr: false)"]
    MAP --> INNER["LeafletMapInner<br/>3 basemaps + EventMarker (memo)"]

    TOP["TopBar filters"] <--> STORE
    LIST["EventList + search"] <--> STORE
    SCRUB["TimelineScrubber"] <--> STORE
    TOUR["StoryMode"] <--> STORE
    DRAWER["EventDrawer<br/>Wikipedia photo + link"] <--> STORE

    INNER -->|"marker click"| PAGE
    LIST -->|"row click"| PAGE
```

**Data flow in one sentence:** the seed script builds the SQLite database, the API serves it, `page.tsx` loads it once and derives the visible events with `useMemo`, and every interaction (slider, filters, search, list, marker) goes through one Zustand store so the map, list and drawer always agree.

## Database

SQLite (file `db/geotimeline.db`) accessed with `sql.js`, which is SQLite compiled to WebAssembly. That means **no native compilation**: it installs on Windows, macOS and Linux with nothing but Node, and runs on serverless hosting. The schema enforces the rules at the database level:

| Column | Type | Constraint |
|---|---|---|
| `id` | TEXT | Primary key |
| `year` | INTEGER | `CHECK (year BETWEEN 1900 AND 1999)`, so only the 20th century can be stored |
| `lat` / `lng` | REAL | `CHECK` -90..90 / -180..180 |
| `region` | TEXT | `CHECK` in Europe, Asia, Americas, Africa, Oceania, Middle East |
| `category` | TEXT | `CHECK` in war, science, politics, culture |
| `is_major` | INTEGER | `CHECK` in (0, 1) |
| `india_related` | INTEGER | `CHECK` in (0, 1), indexed; marks events in or connected to India |
| `short_summary` | TEXT | `CHECK (length <= 120)` |
| `kid_story` | TEXT | `CHECK (length > 0)`: simple story shown to children and read aloud |
| `title_hi`, `kid_story_hi` | TEXT | `CHECK (length > 0)`: Hindi title and story for the Hindi audio |
| `title`, `date_string`, `country`, `full_description`, `wikipedia_title` | TEXT | `NOT NULL` |

Indexes exist on `year`, `region` and `category`. The API loads the file into memory and only ever runs `SELECT` queries.

### Add or edit events

1. Edit `db/events.seed.json` (follow an existing entry; `wikipediaTitle` is the English Wikipedia article name, and set `indiaRelated` to `true` for India-related events).
2. Add a quiz question for the event in `data/quiz/` (any of the files): `id`, the question `q`, the right answer `a`, two wrong answers `w`, a short *Did you know?* fact `why`, and the same four in Hindi (`qHi`, `aHi`, `wHi`, `whyHi`). Base the question on the event's kid story, so the child can find the answer on the page.
3. Run `npm run db:seed`. It validates every record and every quiz question, rebuilds the database and regenerates `public/data/events.json` and `public/data/quiz.json`.
4. Restart the dev server.

### REST API

`GET /api/events` returns `{ "count": n, "events": [...] }`. All parameters are optional:

| Parameter | Example | Meaning |
|---|---|---|
| `year` | `?year=1945` | Events up to and including that year (1900-1999, otherwise HTTP 400) |
| `from`, `to` | `?from=1947&to=1960` | Events inside a year range (1900-1999, `from` must not exceed `to`) |
| `india` | `?india=1` | Only India-related events |
| `importance` | `?importance=major` | `major`, `minor` or `all` (anything else gives HTTP 400) |
| `region` | `?region=Asia` | One region (invalid value gives HTTP 400) |
| `category` | `?category=science` | One category (invalid value gives HTTP 400) |
| `q` | `?q=berlin` | Text search over title, country and summary |

Queries use bound parameters, so user input is never concatenated into SQL.

## Tech Stack and Engineering Rationale

| Layer | Choice | Why |
|---|---|---|
| Framework | Next.js (App Router) + TypeScript | File-based routing and API routes in one project, one-command Vercel deployment, strict typing for the event schema. |
| Database | SQLite (`sql.js`, WebAssembly) | Zero-setup, file-based, free, real SQL with constraints and indexes, and no native build step. A read-only dataset of this size needs no database server. |
| Styling | Tailwind CSS v4 | Design tokens in one `@theme` block (`app/globals.css`) generate the colour, type and radius classes, so every panel uses the same paper-and-ink system. |
| Map | Leaflet + react-leaflet | See below. |
| Tiles | OpenStreetMap, Esri World Imagery | See below. |
| State | Zustand | See below. |
| Motion | Framer Motion | Short ease-out drawer and panel transitions with exit animations; `reducedMotion="user"` respects the OS setting. |
| Icons | lucide-react | Tree-shakeable SVG icons. |

**Why Leaflet over Google Maps or Mapbox?**
Leaflet is open source and needs no API key, billing account or token, so the project deploys and demos with zero accounts and zero cost. Its core is about 42 KB of JS. The map is a 2D marker map, which is Leaflet's strength. Google Maps needs a billing-enabled project and Mapbox GL needs an account token with usage-based pricing; their WebGL features (3D terrain, vector styling) are not needed here. If a 3D globe were required, MapLibre GL would be the next step.

**Why Zustand over Redux?**
The state is a handful of small values shared by sibling components (filters, year, search, selection, playback, tour). Zustand needs no provider, reducers or action types and weighs around 1 KB. Selectors prevent unrelated re-renders, and `useTimelineStore.getState()` lets the auto-play interval read fresh state without stale closures.

**Why these tiles?**
The previously popular CARTO dark tiles now require an API key (the map shows an "API KEY REQUIRED" watermark without one). OpenStreetMap's standard tiles and Esri's World Imagery are free to use with attribution and need no key. The "Dark" basemap applies a CSS filter to the OpenStreetMap tiles, so the glowing markers stay the visual focus. OpenStreetMap's tile servers are for light use; for heavy production traffic use a commercial tile provider.

## Project Structure

```
app/
  api/events/route.ts       REST API over the SQLite database
  error.tsx                 Error boundary ("Try again"), plus global-error.tsx and not-found.tsx
  globals.css               Design tokens (@theme), Leaflet, marker, tooltip and slider styles
  layout.tsx
  page.tsx                  Dashboard assembly and reactive filtering
components/
  Map/
    LeafletMapInner.tsx     Map, basemaps, markers, camera controller
    WorldMap.tsx            next/dynamic wrapper (ssr: false) + loading skeleton
  UI/
    TopBar.tsx              Logo, tours, India focus, Major/Minor, region and category filters
    EventList.tsx           Searchable, clickable list of events on the map
    TimelineScrubber.tsx    Play/pause, year readout, slider, quick jumps
    EventDrawer.tsx         Side drawer / mobile bottom sheet, Wikipedia photo
    StoryMode.tsx           Cinematic auto-tour
    CategoryMark.tsx        Category shape (square, circle, triangle, diamond)
    QuizCard.tsx            Quick quiz under each story; earns stars
    CustomTours.tsx         Tours drop-down and the tour builder pop-up
data/
  quiz/                     Hand-written quiz questions, one per event (English and Hindi)
db/
  events.seed.json          Source data (162 events, 1900-1999, English and Hindi texts)
  geotimeline.db            Generated SQLite database
lib/
  db.ts                     Read-only SQLite access (server only)
  data.ts                   getEvents(): API + validation + static fallback
  eventParams.ts            Validation of the /api/events query string
  safeUrls.ts               Checks for Wikipedia photo and article URLs
  categoryStyles.ts         Category colours, shapes and icons
  customTours.ts            Custom-tour type and browser storage
  quiz.ts                   One quiz question per event (year or place), stable per event
  progress.ts               Explored events and quiz stars, saved in the browser
tests/                      Vitest unit tests (npm test)
.github/                    CI workflow and Dependabot
scripts/
  seed.mjs                  Builds the database and the static fallback
store/
  useTimelineStore.ts       Global Zustand store
types/
  event.ts                  Category, Region, HistoricalEvent
public/data/
  events.json               Generated static fallback
  quiz.json                 Generated quiz bank (loaded when a quiz opens)
  boundaries.json           Simplified state/province outlines (Natural Earth) for the highlight
docs/
  DESIGN.md                 Design system: tokens, type, components, motion, accessibility
```

## Local Setup

Requirements: Node.js 20 LTS or newer, and npm. Use `npm ci` (not `npm install`) in scripts and CI so the committed lockfile is used exactly.

```bash
git clone https://github.com/<your-username>/geotimeline.git
cd geotimeline
npm install
npm run dev
```

Open <http://localhost:3000>. The database file is included; run `npm run db:seed` only if you edit `db/events.seed.json` or the file is missing.

| Command | Purpose |
|---|---|
| `npm run dev` | Start the development server |
| `npm run db:seed` | Rebuild the SQLite database and static fallback from the seed file |
| `npm run check` | Health check: reports outdated or missing data files and tells you the fix |
| `npm run check:contrast` | WCAG AA contrast check of the design tokens |
| `npm run lint` | Run ESLint |
| `npm test` | Unit tests (Vitest): event validation, API parameters, Wikipedia URL checks, quiz, speech |
| `npx tsc --noEmit` | Type-check without emitting files |
| `npm run build` | Create the production build |
| `npm run start` | Serve the production build locally |


## Deployment

**Recommended host: Vercel** (the free Hobby plan is enough). It runs the Next.js API route as a serverless function and needs no configuration.

1. Push the repository to GitHub (include `db/geotimeline.db` and `package-lock.json`).
2. In Vercel choose **Add New, Project**, import the repository and click **Deploy**.
3. Turn on **Deployment Protection** for preview deployments (Settings, Deployment Protection, Vercel Authentication), so only your team can open unfinished branches.

`next.config.mjs` marks `sql.js` as an external package and includes the database file and the WebAssembly binary in the API route's bundle. The app never writes to the database at runtime, which is what makes a bundled file safe on serverless hosting. If the API ever fails in production, the app automatically falls back to the static JSON copy.

Any other Node.js host works too (`npm ci && npm run build && npm run start`), because the security headers are set in `next.config.mjs`, not in host-specific files.

### Environment variables

None are required.

| Variable | Default | Purpose |
|---|---|---|
| `GEOTIMELINE_DEBUG` | unset | Set to `1` to include the internal error message in `/api/events` 500 responses. Leave it unset in production. |

Do not commit secrets: `.gitignore` excludes every `.env*` file.

### Security

- **Headers** (every route, from `next.config.mjs`): Content-Security-Policy, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, a Permissions-Policy that turns off camera, microphone, location, payment and USB, and HSTS in production. The CSP allows only the exact third-party hosts the app uses: the Esri and OpenStreetMap tile servers, `en.wikipedia.org` for the summaries, and `thumb.wikimedia.org` / `upload.wikimedia.org` for photos. If you add a tile provider, add its host there.
- **Third-party URLs**: photo and article links from the Wikipedia API are checked (`lib/safeUrls.ts`) before they are rendered: only https Wikimedia images and `https://en.wikipedia.org/` pages are accepted.
- **API**: validated parameters, parameterised SQL, a read-only database, and no internal error text unless `GEOTIMELINE_DEBUG=1`.
- **Rate limiting**: not built in. The API is read-only and cached at the edge (`s-maxage=3600`), so abuse mostly hits the cache. If you need a limit, use the host's firewall (for example Vercel Firewall rate-limit rules) rather than an in-app counter, which does not work across serverless instances.
- **CI**: `.github/workflows/ci.yml` runs `npm ci`, lint, type-check, `npm run check`, tests, build and `npm audit --audit-level=high` on every push and pull request. Dependabot (`.github/dependabot.yml`) opens weekly update pull requests for npm packages and GitHub Actions.
- **Dependency overrides** in `package.json` pin patched versions of `postcss` (used inside Next.js), `minimatch` (used by typescript-eslint) and `vite` (used by Vitest). Remove an override once the parent package ships the fix itself.

### Map tiles in production

`tile.openstreetmap.org` is a donated service for light use only; its [tile usage policy](https://operations.osmfoundation.org/policies/tiles/) does not allow heavy production traffic. Esri's tiles also have their own terms. **Before a public launch with real traffic, switch the Street and Dark basemaps (and, if needed, the Colourful and Satellite ones) to a commercial or self-hosted tile provider**, check that provider's terms and attribution rules, and add its host to the CSP in `next.config.mjs`.

## Cinematic Tour

`StoryMode` takes a snapshot of the events on the map when you press the button and visits them one by one in order of year (filters are not changed; if you change a filter during the tour and the current stop disappears, the tour ends). Each stop flies the camera to the state outline and speaks the title and the description in the chosen language (`lib/speech.ts`). The tour moves on only when a minimum time has passed and the voice has finished. Exit with the button, the Escape key, or by clicking any marker or list entry.

**Voice quality and flow:** the app picks the best voice installed on the device for the chosen language automatically (Microsoft "Natural" voices in Edge, Google voices in Chrome and Apple Premium voices sound the most natural; Indian English is preferred). The title and the description are spoken as two phrases with one short, fixed pause between them; the description is spoken in whole passages rather than sentence by sentence, which removes random long gaps. The app also measures how fast each voice really talks and adjusts the rate so every voice has the same calm pace, and it rewrites initials and acronyms so they are read clearly. Hindi needs a Hindi voice on the device (Edge, Android and iPhone include one; on Windows add one under Settings, Time and language, Speech). Only one voice speaks at a time.

## Known Limitations

- 162 curated events: a representative sample, not a complete history. "India-related" includes events abroad that involve India or Indians (for example the 1983 World Cup final at Lord's, the Komagata Maru incident, and Ramanujan's years at Cambridge). Events from before independence that are now in Pakistan or Bangladesh (such as Lahore and Dhaka) are included because they belong to the history of undivided India.
- The Apollo 11 marker is at Kennedy Space Center (launch site) and the WWII marker is the approximate USS Missouri anchorage in Tokyo Bay.
- Outlines show **present-day** state or province boundaries (simplified Natural Earth data). Borders at the time may have differed, disputed regions follow the dataset's depiction, and the map is not an official political map.
- Custom tours, stars and explored events are stored in the visitor's browser only: they are not shared between devices or browsers, and clearing the browser data deletes them.
- Voice uses the visitor's browser voices: the best ones (Edge "Natural", Google, Apple Premium) sound near-professional, basic system voices sound more robotic. A studio-quality voice that sounds identical everywhere would need pre-recorded audio or a paid text-to-speech service.
- Event photos come from Wikipedia at runtime and need an internet connection; a placeholder is shown otherwise. Wikipedia images carry their own licenses, which is why every drawer links to the article.
- Basemap tiles need an internet connection.

## License

Released under the [MIT License](LICENSE). Map tiles, Wikipedia content and the
Natural Earth boundary data keep their own licenses: see Credits below.

## Credits

- Map data (c) OpenStreetMap contributors. Satellite imagery (c) Esri and its data providers.
- Photos and article links via Wikipedia (Wikimedia Commons).
- Icons by Lucide.
