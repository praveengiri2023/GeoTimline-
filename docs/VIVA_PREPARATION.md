# GeoTimeline: Viva Preparation Cheat-Sheet

How to use this: say the **Short answer** out loud, then go into the **If they push** section only when asked. Each answer points to the file where you can show it on screen.

---

## Q1. Why did you use `next/dynamic` with `ssr: false`?

**Short answer:** Leaflet reads `window` and `document` the moment it is imported. Next.js renders components on the server first, where those objects don't exist, so a normal import crashes with `window is not defined`. `ssr: false` makes the map load only in the browser.

**If they push:**
- `ssr: false` is only allowed inside a Client Component, which is why `WorldMap.tsx` starts with `'use client'`.
- It also code-splits Leaflet out of the initial bundle, so the page shell loads first and a radar-style skeleton ("Initializing Satellite Map Layer...") shows while the map chunk downloads.
- Server-rendering a map has no benefit anyway: it needs a measured DOM container and the tiles are fetched by the browser.
- Alternative: a manual `useEffect` with `import('leaflet')`. `next/dynamic` is cleaner and gives a built-in loading fallback.

**Show:** `components/Map/WorldMap.tsx`

---

## Q2. How did you manage state between the time scrubber and the map markers without lag?

**Short answer:** One Zustand store is the single source of truth. The filtered list is computed once with `useMemo`, and the marker components are memoized with stable props, so when the year changes only the markers that enter or leave the map touch the DOM.

**If they push:**
1. **Selector subscriptions.** Each component subscribes only to the fields it uses, so changing the year doesn't re-render unrelated components.
2. **Derived data, not duplicated state.** `visibleEvents = useMemo(filter)` in `page.tsx` recomputes only when the year, region, category or dataset changes.
3. **Stable identities.** Markers use `key={event.id}`, so Leaflet keeps the existing marker objects. `EventMarker` is wrapped in `memo`, and its position, handlers and the `onSelectEvent` callback are memoized, so unchanged markers skip rendering entirely.
4. **Icon cache.** Only four `L.divIcon` objects exist (major/minor x idle/selected), shared by all markers. A stable icon identity means react-leaflet never calls `setIcon`, so no marker DOM is rebuilt during scrubbing.
5. **Auto-play** uses one `setInterval` that reads `useTimelineStore.getState()` on each tick, so it never closes over a stale year and is never recreated on every tick. It is cleared on pause and on unmount.

**Honest note:** with 15 events, any approach is fast. These patterns are about keeping the architecture correct as data grows (see Q3).

**Show:** `LeafletMapInner.tsx` (`getIcon`, `EventMarker`), `TimelineScrubber.tsx` (the interval effect).

---

## Q3. What happens with 10,000 events? How would you scale this?

**Short answer:** The filter itself is cheap, even at 10,000 items. The real bottleneck is that every marker is a DOM node, and 10,000 of them (plus pulsing rings) would be slow. I'd move to clustering and canvas rendering, and move filtering to the server.

**If they push:**

| Problem | Fix |
|---|---|
| 10,000 DOM markers | Cluster markers by zoom level (supercluster or `leaflet.markercluster`), and render with canvas (`preferCanvas` plus `L.circleMarker`) instead of DOM icons. Pulsing beacons only for the top-tier events. |
| Shipping all data to the browser | The `/api/events` route already accepts `year`, `region`, `category` and `q`; add a bounding-box parameter so the client only loads what is in view, and paginate. |
| Slow queries | SQLite already has indexes on `year`, `region` and `category`. At this scale move to PostgreSQL + PostGIS for a spatial index and concurrent writes. |
| Slider firing hundreds of updates | Debounce or `useDeferredValue` on the year, and pre-bucket events by year so lookup is O(1) per year instead of an O(n) scan. |
| Heavy filtering blocking the UI | Move filtering into a Web Worker. |
| Repeated requests | Cache responses at the edge (CDN) and with HTTP cache headers. |
| Extreme scale (100k+) | Switch to vector tiles or a WebGL layer (deck.gl or MapLibre GL). |

Clustering libraries would be new dependencies, which is why they are not in the current build.

**Show:** `/api/events` and the filter in `app/page.tsx`, and say: "the API already filters in SQL; today the client loads everything once because 106 rows is tiny, and at scale this `useMemo` is where a per-viewport query would replace it."

---

## Q4. Why Leaflet instead of Mapbox or Google Maps?

**Short answer:** Leaflet is open source, needs no API key or billing account, and is lightweight. For a 2D marker map with a dark basemap, it does everything the project needs, and the app can be deployed and demoed at zero cost with no external accounts.

**If they push:**
- **Cost and access:** Google Maps needs a billing-enabled project and key. Mapbox GL needs an account token and has usage-based pricing. A student project shouldn't depend on a credit card or quota.
- **Size:** Leaflet's core is about 42 KB of JS.
- **Fit:** Mapbox and Google shine at WebGL vector maps, 3D terrain, routing and Street View. None of that is required here.
- **Customization:** `L.divIcon` lets me build markers from plain HTML/CSS, which is what makes the pulsing beacons possible.
- **Honest trade-off:** Leaflet uses raster tiles and DOM markers, so it is weaker for very large datasets or 3D. If requirements grew, I'd move to MapLibre GL, the open-source fork of Mapbox GL, without changing the app's state architecture.
- **Basemap:** the map offers Dark, Street and Satellite. All are free and need no key: OpenStreetMap tiles (the dark one is recolored with a CSS filter) and Esri World Imagery. I originally used CARTO's dark tiles, but they now require an API key, so I switched; the tile source is one constant in `LeafletMapInner.tsx`.

**Show:** the `LayersControl` and the tile constants in `LeafletMapInner.tsx`.

---

## Q5. How is the marker pulsing animation implemented without blocking the main JS thread?

**Short answer:** It is pure CSS. A `@keyframes pulse-ring` animation changes only `transform` and `opacity`. No JavaScript runs per frame, and browsers can animate those two properties on the compositor (GPU) thread, so the pulse stays smooth even while JS is busy with a `flyTo`.

**If they push:**
- **How it is built:** each major marker is an `L.divIcon` made from an HTML string with two ring `<span>` elements and a core dot. The rings scale from 0.3 to 1 while fading out. The second ring uses `animation-delay: 1.2s`, so the pulses overlap into a continuous beacon.
- **Why transform and opacity:** animating `width`, `top` or `box-shadow` triggers layout or paint on every frame. Transform and opacity do not, so the animation doesn't force reflows.
- **No JS loop:** the alternative, a `setInterval` or `requestAnimationFrame` loop updating styles, would compete with React and Leaflet for the main thread.
- **Cheap by design:** only the 6 major events have rings (minor dots are static). Rings have `pointer-events: none` so they never intercept clicks. The glow on the core is a static `box-shadow`, not animated.
- **Positioning:** Leaflet moves the marker wrapper with its own transform, so all effects (hover scale, selected state, pulse) are applied to inner elements, never the wrapper.
- **Known improvement:** respecting `prefers-reduced-motion` for users who disable animation.

**Show:** `.beacon-major`, `.beacon-ring` and `@keyframes pulse-ring` in `app/globals.css`.

---

## Weak spots to know before they ask

- **Images need internet:** photos load live from the Wikipedia REST API using each event's `wikipediaTitle`. Offline, or if an article has no photo, the drawer shows a placeholder. Say: "I chose Wikipedia because it is free, needs no key, and each photo links back to its article for attribution."
- **SQLite on serverless:** the database is a read-only file bundled with the API route. That works because the app never writes at runtime (sql.js loads the file into memory); for writes or user-submitted events you would use a hosted database. If the API fails, the client falls back to a static JSON copy generated by the same seed script.
- **Why the filter is cumulative (`year <= selected`):** with 15 events over 95 years, an exact-year match would leave the map empty most years. The badge says "through 1945" to stay honest.
- **Moon landing marker:** placed at the launch site (Kennedy Space Center), since the landing site isn't on Earth.
- **No automated tests yet:** I verified the app with TypeScript, ESLint, a production build and a scripted browser run. Next steps would be unit tests for the validators and Playwright tests in CI.

## 60-second demo script

1. "This is GeoTimeline: the 20th century on an interactive map, focused on India." Open the page; it starts at 1947 with the India focus on.
2. Drag the slider from 1900 to 1969. "Events appear as their year passes. Cyan beacons are major events, amber dots minor."
3. Filter by Science, then switch off **India focus**. "Filters and the count badge update together, and the camera flies out to the world."
4. Click the Moon Landing beacon. "The camera flies there and the drawer opens with the full story." Close it.
5. Click **Cinematic Tour: India** and let it run for two landmarks (Jallianwala Bagh, Salt March). "This is the guided mode." Click **Exit Tour**.
6. Open DevTools at 375 px width. "On mobile the drawer becomes a bottom sheet and the controls are touch-sized."


---

## Bonus Q6. Why SQLite, and how is the database protected?

**Short answer:** The data is read-mostly and small, so a file-based SQL database gives real queries, constraints and indexes with zero setup and no paid service.

**If they push:**
- **Integrity in the database, not just the app:** `CHECK` constraints reject any year outside 1900-1999, invalid coordinates, unknown regions or categories, and summaries over 120 characters. I tested this by trying to insert a year-1850 row and the database refused it.
- **SQL injection:** the API only uses bound parameters (`?`), and it validates `year`, `region` and `category` before querying. A test request with `'; DROP TABLE events;--` returned normally and all rows were still present.
- **Read-only at runtime:** the API loads the file into memory and only runs `SELECT` statements, so a request can never change the stored data.
- **Why sql.js:** it is SQLite compiled to WebAssembly, so there is no native compilation step. My first choice, `better-sqlite3`, failed to install on a clean machine when the C++ build tools were missing, so I switched to remove that failure mode.
- **Why not MongoDB or Postgres:** nothing here needs a server, network round trips or concurrent writes. The trade-off is that SQLite does not suit many writers; for user-generated content I would switch to PostgreSQL.

**Show:** `scripts/seed.mjs` (schema and constraints) and `lib/db.ts` (parameterized query).


---

## Bonus Q7. How did you implement the India focus?

**Short answer:** Each event has an `india_related` flag in the database. A toggle in the Zustand store (on by default) feeds the same `useMemo` filter as the year, region and category, and the API also supports `?india=1`.

**If they push:**
- **What counts as India-related:** events in India, plus events abroad that directly involve India or Indians, for example the 1983 Cricket World Cup final at Lord's, the Komagata Maru incident in Vancouver, Ramanujan's years at Cambridge, and the Bangladesh Liberation War.
- **Undivided India:** places such as Lahore and Dhaka are included for events before 1947, because they were part of British India; their country labels say "then British India".
- **Camera:** the map opens on India and flies between the India view and the world view when the toggle changes (`MapController` in `LeafletMapInner.tsx`).
- **Honest limit:** the 47 events are a curated selection, not a complete history, and category labels are simplified into four groups (for example Bhopal is filed under Science as an industrial and technological disaster).

**Show:** the `india_related` column in `scripts/seed.mjs`, the filter in `app/page.tsx`, and the toggle in `TopBar.tsx`.
