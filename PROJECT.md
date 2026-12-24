# Debrecen Radar

A standalone Cosmo Hacks app for citywide DKV buses, trams and trolleybuses. React + Vite + MapLibre frontend; a small Express backend parses GTFS, computes feasible journeys with fresh trip updates and a timetable fallback, and caches vehicle positions. No database or paid API is needed for core functionality.

## Run locally

Requires Node.js 22.12+ (tested with 24.7) and npm. From this folder:

```sh
npm ci
cp .env.example .env
npm run feed:refresh
npm run dev
```

Open http://127.0.0.1:5173. Express runs at http://127.0.0.1:3001. Both bind to loopback. `npm run dev` starts both workspaces. Map tiles and optional web fonts require internet. If the feed download fails, the backend starts an explicitly labeled **original synthetic CC0 demo** automatically. To use demo mode deliberately, set `DEMO_MODE=true` in the root `.env`. Demo times are illustrative; no simulated live vehicles are presented as real.

For an already downloaded ZIP:

```sh
cd backend
node scripts/refresh-feed.js /absolute/path/to/feed.zip
```

Restart the backend after refreshing the timetable. The download is validated before its parsed cache replaces the old file atomically. The cache is local and ignored by Git; it is not a distributable fixture.

```sh
npm test            # routing, calendar, walking, overnight, no-result, parser & freshness cases
npm run feed:check # current vehicle freshness and static trip matching
npm run build      # frontend production bundle
npm start          # serves bundle and API on 127.0.0.1:3001
```

## Folder layout

```
frontend/
  src/main.jsx       React planner, results and MapLibre map
  src/styles.css     responsive transit UI
  vite.config.js     local /api proxy
backend/
  server/gtfs.js     GTFS ZIP/CSV parsing and service calendars
  server/router.js   bounded multi-round timetable search
  server/live.js     protobuf decoding and shared 20-second cache
  server/ai.js       optional Workers AI constraint translator
  server/demo.js     original CC0 synthetic fixture
  server/index.js    Express API and static frontend serving
  scripts/           feed refresh and diagnostics
  test/              Node test suite
  data/              ignored local timetable cache
```

## Working vertical slice

- Select any imported DKV stop, a supported landmark, or a map point for either end. The location button requests browser consent and uses the position as the origin; it is not stored. Locations outside the Debrecen area are rejected.
- Routes use Europe/Budapest service dates and local timetable seconds, including previous-day trips with 24+ hour times. Weekly calendars and date exceptions are supported. Boarding/alighting restrictions are honored; transfers have a one-minute minimum buffer.
- Required line, actual transfer stop, total approximate walking budget, transfer count, extra time (0–10 minutes) and less-walking ranking are independently editable.
- Each option contains the actual scheduled trip legs, departure/arrival, walking/waiting/riding breakdown and transfer count. Selecting a result draws it on the map. Changed controls invalidate the displayed route until another search.
- Distinct alternatives are deduplicated by line sequence; gratuitous transfers are removed when a simpler option arrives at least as early with no more walking. A single option is valid when other routes do not meet the preferences.
- The extra-time comparison uses the earliest arrival found in a relaxed baseline with up to 2 km walking and three transfers. This search is bounded, not a proof of globally fastest routing.
- Live dots show reported positions. Select a dot to inspect line, vehicle timestamp, age and trip matching. Positions older than 120 seconds, absent timestamps, or timestamps more than 30 seconds in the future are stale. A failed fetch retains the last positions and their original timestamps. The header status and vehicle ages are recomputed while the page is open. Vehicle positions never generate predicted arrivals.
- Ordinary controls and routing do not call AI. No live feed means scheduled routing continues. An expired timetable returns a clear no-service result rather than inventing a schedule.

## Routing boundaries

The four-hour search supports at most three transfers and 0–2 km total walking. Endpoint candidates are limited to the nearest 16 stops within the total walking budget; transfer footpaths connect stops no more than 250 m apart in straight-line distance. The router retains up to six alternatives per constraint-state/stop/round (two for its relaxed baseline). These bounds make it a hackathon engine, not an exhaustive production journey planner.

Walking is **approximate**: straight-line distance × 1.3, at 1.25 m/s. Paths, crossings, accessibility and barriers are not verified. GTFS provides no shapes or transfer definitions in the inspected snapshot. Map journey geometry connects consecutive stops and does not claim road/track accuracy. Full address-to-address walking, rail, accounts, fares, disruptions, replay are outside this slice. Fresh trip updates are applied as described below.

## Feed provenance and deployment gate

Discovery: [Transitous Hungary config](https://github.com/public-transport/transitous/blob/main/feeds/hu.json).

- Static: https://jbb.ghsq.de/gtfs/hu-dkv_debreceni_k%C3%B6zleked%C3%A9si_zrt..gtfs.zip
- Vehicle positions: https://jbb.ghsq.de/gtfs/hu/debrecen/vehicle-positions.pb
- Trip updates: https://jbb.ghsq.de/gtfs/hu/debrecen/trip-updates.pb

The local download checked on **2026-12-23** contained **678 stops, 96 route records, 11,752 trips and 245,807 stop times**, with `calendar_dates.txt`, no `calendar.txt`, no shapes, and no transfers. Its service date range was **2026-11-19 through 2026-12-31**. Extended route type **704** is included as bus service; only the DKV agency and local bus/tram/trolley types are imported.

The initial downloaded vehicle snapshot had 46 local positions, with 45 matching a static trip (33 bus, 11 tram, 2 trolleybus route matches). Subsequent live requests returned 50 positions in the browser, including fresh and stale positions. Counts change during the day; use `npm run feed:check` for current results. Cached requests can repeat a snapshot, so HTTP success is never treated as freshness.

**Public feed reuse terms remain unconfirmed.** The inspected feed has no `feed_info.txt`, and the DKV entries in Transitous do not declare a licence. Availability in a community feed list does not establish redistribution permission. Keep the real feed cache local for development. Before public deployment, confirm static/RT reuse and request-rate terms with the publisher/operator, refresh and check service dates, verify timestamps and matching, and record required attribution. The original synthetic demo is provided to permit a public demonstration while those rights are unresolved; use `DEMO_MODE=true` and do not bundle the real cache.

The basemap uses the public OpenStreetMap raster tile service with attribution. Follow its [tile usage policy](https://operations.osmfoundation.org/policies/tiles/): no bulk downloading, prefetching or offline tile caching. For larger public traffic, use a compliant tile host. The code has no paid-service dependency, but public services have limits.

## Optional natural-language preferences

Set root `.env` values only when ready:

```
CLOUDFLARE_ACCOUNT_ID=...
CLOUDFLARE_API_TOKEN=...
CLOUDFLARE_AI_MODEL=@cf/meta/llama-3.1-8b-instruct-fast
```

Never put credentials in the frontend or prefix secrets with `VITE_`. The server posts to Workers AI; the browser only calls `/api/interpret`. The model can suggest a small allowlisted constraint object. The server validates bounds and exact timetable line/stop references, and the UI presents the suggestions as editable controls. Riders must press **Find my trips** after review. Unsupported or malformed output is rejected. No chatbot, model-generated timetable or model-generated route is used.

Without credentials the preference field is visibly unavailable and all ordinary planning works. The adapter is implemented but has **not been tested against a live authenticated Workers AI account**. Confirm model availability, account limits and cost before enabling it. Natural-language preference text is shared with Cloudflare only when this feature is used. AI has a small local throttle; public deployment would additionally need appropriate abuse controls and a budget cap.

## Verification

`npm test` covers distinct feasible alternatives, duration accounting, required lines, actual transfer stops, direct-only, extra-time bounds, no routes, calendar exceptions, invalid requests, walking budgets, pickup restrictions, previous-day overnight trips, extended bus parsing and live freshness/matching. Manual browser checks covered the real map, route drawing, desktop/mobile layouts, no-result state and resetting preferences. `npm run build` produces the frontend bundle. MapLibre is a substantial dependency; lazy loading is deferred.

No Supabase project is needed for this slice. No code in the prior hackathon or Meridian repositories is changed.

## Interaction and search update

The navigation has a persistent EN/HU switch and a ticking Debrecen clock. The UI uses Roboto. The Use my location button requests browser geolocation; an accepted, local position becomes the origin. Permission denial, unsupported browsers, unavailable positions and timeouts show distinct feedback; manual search remains available. A late location response does not overwrite a manually selected origin. Coordinates are not saved to local storage. Only the language preference is persisted.

The new keyboard-accessible comboboxes search accent-insensitive DKV stop names immediately, then fetch place/address suggestions after 700 ms of idle typing. General place search uses a server-side Photon proxy with a shared 1.2-second request spacing, bounded pending queue and 200-query memory cache. It uses a fixed Debrecen bias and bounding box; it does not send the rider's current coordinates to the geocoder. Known cities other than Debrecen are excluded. Search text is sent to Photon; OSM attribution is displayed beside results. No paid Google API or credentials are required. Results are OSM-based and will differ in coverage and ranking from Google.

The public Photon demo permits only **very occasional searches**, has no availability guarantee, and may throttle requests: see the [Photon project policy](https://github.com/komoot/photon#demo-server). This default is for occasional local hackathon use. Configure `PHOTON_URL` to a suitable hosted/self-hosted Photon service before inviting public traffic. Public Nominatim is not used for autocomplete. Place search failure leaves local stop search functional. Routing from arbitrary places still uses explicitly approximate walking connections to transit stops, not full pedestrian street routing.

Vehicle cards open from their selected map point, follow it as the map or vehicle moves, and shrink back on close. Placement chooses the nearest fitting side while penalizing overlap with the displayed trip polyline; it is best effort when little free map space exists. Observed position changes animate over eight seconds. Repeated snapshots do not invent motion; stale reports and large jumps are not interpolated. Reduced-motion preferences disable animations.

Destinations use the matched trip headsign or final stop. If a trip ID is missing from static data, inference requires a matching route, explicit direction, compatible stop and service day, and unanimous destination across the candidate trips. Such destinations are labeled as inferred. Ambiguous cases show the route description without a fabricated destination or a “Destination unavailable” placeholder. Public feed headings are checked against the matched forward route segment where the vehicle is close enough to that route.

Each trip option is a keyboard-accessible map selector with totals, walking/waiting/riding breakdown and leg details in the selected card. Selecting it displays its route without a trip modal.

Trip cards select their route directly. Expansion actions and the aggregate live-position count panel have been removed. The empty trip state uses a sad face and plain-language “preferences” rather than “constraints.” The new dartboard/Hungary logo and favicon are geographic SVGs; see `frontend/branding/README.md` for sources, projection and regeneration instructions.

## Live map and journey timing

Vehicles use enlarged 3D fleet models with per-vehicle position ages in their details. White outlined dots are DKV stops. Hover a stop for its name or click it for serving lines and **Start here / Go here** actions. The map legend can hide stops. The line, maximum-transfers and transfer-stop controls support typing, dropdown selection and keyboard navigation. Routine live-feed updates and stale snapshots do not produce banners or notifications.

Routing now consumes the DKV **GTFS-RT trip-updates** endpoint through a shared 20-second backend cache. Only full snapshots with a header no older than 120 seconds (and not more than 30 seconds in the future) are applied. An individual update must also be fresh, match a known static trip and explicit service date, and identify compatible stop sequences/IDs. The router applies delays or absolute event times, propagates usable delays, resets at NO_DATA, excludes canceled trips and disables boarding/alighting at skipped stops. Added/unscheduled services and differential snapshots are not supported. Invalid timing forecasts fall back to the timetable; skipped-stop restrictions remain enforced. Original scheduled times are retained alongside forecasts. Vehicle GPS movement alone is not used to invent ETA predictions.

The routing search runs on the updated timetable, so missed transfers, viable options, durations and arrival times can change. Trip cards state **Live arrival estimates** when their legs have usable updates and **Scheduled times** otherwise. This label is important: an animation or a fresh vehicle location is not proof of an accurate arrival forecast. Updated DKV data can still be partial or inaccurate.

Existing results refresh quietly every 20 seconds. **Leave now** advances the query using the actual local date and seconds, removing departures that have already passed. Choosing a time manually disables Leave now and preserves that requested time while refreshing available forecasts. Changed preferences still require a new explicit search. Refreshes preserve the selected trip when available, update an open trip dialog, mark a vanished option unavailable, and avoid re-centering the map when journey geometry is unchanged.

The tests additionally cover delay-adjusted totals, missed connections, cancellations, skipped stops, stale/future/mismatched forecasts, NO_DATA and absolute timestamps, overnight service-date matching, differential feeds and second-accurate departures.

## Direction correction

3D vehicle orientations prioritize displacement between increasing vehicle timestamps (at least 8 metres, no more than 180 seconds apart, with a plausible speed bound). Repeated/out-of-order reports and small GPS jitter retain the established direction. During animated movement, the visible movement vector is checked against the forward route segment. Reverse GPS drift within 80 metres of the route cannot flip the arrow against that segment. Heading history resets when the trip changes. This fixes a zero-degree report making an eastbound vehicle point north.

Until movement evidence exists, the fallback uses a usable reported heading or an ordered local stop segment. The DKV feed frequently provides zero for heading, so route context takes precedence over that ambiguous zero. Current stop sequence/status is used when present; unmatched trips use compatible route, service day, direction and stop information. The card identifies movement-derived, vehicle-reported, route-estimated or uncertain direction. These fallbacks are estimates, not a guarantee of exact physical orientation at every instant, especially on curved roads between sparse reports. The same heading drives each 3D model.

## Selected vehicle route

Clicking a vehicle now opens its card and draws the full ordered trip route. Gray dashes show the completed portion; the vehicle mode color shows the portion ahead. Route stops and endpoints are marked. The card includes a completed/ahead legend and the number of stops remaining. The map fits the full route once when selecting a different vehicle or trip; ordinary position updates adjust progress without repeatedly changing the viewport. Closing the card clears that vehicle overlay and restores the normal visibility of any rider-planned trip.

Unmatched route variants use stop-to-stop connections because the static feed has no shapes. That fallback is explicitly approximate, with progress split at the vehicle’s projection onto an ordered route segment. A separate dotted connector links an off-segment GPS point to that projection without bending the route backward through a previous stop. Heading and progress share this route matcher. Stop sequence/ID/status provide a topology hint rather than overriding geographic evidence; schedule times disambiguate repeated stops when needed. Stale positions retain their timestamp/status. Unknown trip IDs only receive an inferred full route when compatible candidates agree on the same ordered stop pattern; other unmatched vehicles do not get a fabricated route overlay.

The tests cover partial route splits, stops already reached, false stopped flags, approaching the first stop, terminus completion, repeated stops on loops, nearest-segment fallback and completed/ahead map features.

## Map views and mapped routes

The map opens in 3D at a 50-degree pitch. The header provides a 2D/3D toggle. Both views keep the same fleet models, without circular arrow markers; only camera pitch and building visibility change. Selecting a vehicle leaves the camera alone. OpenFreeMap supplies approximate building heights at neighborhood zoom. The original raster basemap remains under the building layer. No AI, API key, database or extra paid service is involved.

The bundled `backend/geometry/osm-routes.json` supplies mapped road/track paths for compatible trip patterns. Its OSM/ODbL source and refresh instructions are in `backend/geometry/README.md`. Run `npm run geometry:refresh` after refreshing the timetable, and restart the backend to load it. Live movement and rider journey lines use the same path geometry. Unmatched variants remain explicitly approximate.

Movement between compatible timestamped reports follows the intervening path vertices rather than cutting across bends. Reports within 30 m of their matched path may be displayed on that path; distant points, changed trips, implausible speeds and stale motion do not get forced into that animation. No movement beyond a received endpoint is forecast. Route progress splits along the mapped line; GPS offsets use a separate connector. Tests cover direction/order matching, loops, turns, off-route observations, trip changes, pitched/rotated arrow projection and the bundled geometry invariants.

Browser validation covers the default 3D view, city-scale model visibility, model-footprint picking, filters, and vehicle details without camera changes. Actual-device mobile frame-rate benchmarking remains outstanding.


## Live-map startup and recovery

Cold-start vehicle requests share one upstream fetch and wait for it together. The server warms the cache at startup, serves an existing snapshot immediately during slow refreshes, retries initial failures with a short backoff, and restores a saved protobuf snapshot only when its feed timestamp is at most 15 minutes old. Saved data retains its actual timestamps and per-vehicle stale state; it is never retimestamped as live. The ignored `backend/data/vehicles-snapshot.pb` cache is written at most once per minute and can be removed without affecting scheduled routing. A transient empty provider response retains a fleet for at most five minutes before accepting a genuinely empty result.

Frontend polling is single-flight, has a request timeout, retries initial failures/empty responses automatically and resumes when the browser comes online or returns to the foreground. Vehicle layers initialize on map style readiness rather than waiting for raster tiles. Ordinary recovery adds no feed-count banners or update notifications. An upstream outage can still prevent new real positions; the app recovers without requiring a manual page refresh when data returns.

### 3D fleet
The map loads Three.js and original procedural fleet models: silver
Conecto-inspired buses, blue/white Trollino-inspired trolleybuses with twin poles,
and yellow CAF-inspired five-section trams. DKV vehicle pages informed the visual
references; no external photographs, textures or model assets are bundled.
The feed does not supply reliable exact vehicle-model assignments, so these are
representative fleet symbols. Models render at every supported zoom, with a
city-scale size floor of 38 px for buses/trolleybuses and 54 px for trams. From zoom
13 to 18 this floor grows smoothly to 95 px and 135 px respectively. At very close
zoom the physical model can grow larger still. The same scale rule applies in
2D and 3D. A white outer halo and thin mode-colored silhouette separate the
vehicles from a quieter basemap; stop dots recede at city zoom. Symbols render above buildings
and retain internal 3D depth so city-scale vehicles remain visible.
Models share one MapLibre WebGL context and use instanced meshes batched by material.
No keys, database, or paid model/tile services are required. Zoom up to 20.

Vehicle animation belongs to timestamped reports and persists across metadata
refreshes, selection changes and filter updates. New reports start at the currently
drawn position. Age-only updates cannot restart or snap an active transition.
The selected route refreshes at most five times per second while models keep
animating each frame. Popup route projections are cached between camera changes.
No movement beyond a received endpoint is forecast.

### Rollback and private repositories
The pre-3D-only version is committed as **Save optional 3D fleet** and tagged
`optional-3d-checkpoint` locally and in both private repositories:
- https://github.com/emmanuelkyeremeh/debrecen-radar-frontend
- https://github.com/emmanuelkyeremeh/debrecen-radar-backend

Use `git switch -c review-optional-3d optional-3d-checkpoint` to inspect that version
without discarding current changes. The active combined workspace retains all
source together; the two repositories preserve their respective component and
shared geometry, with small frontend modules mirrored for backend regression tests.

### Vehicle legibility research
Ordnance Survey's symbology guidance recommends sufficient figure-ground contrast
and readable symbol sizes: https://docs.os.uk/more-than-maps/geographic-data-visualisation/guide-to-cartography/symbology .
Three.js offers OutlinePass (https://threejs.org/docs/pages/OutlinePass.html).
This app instead uses instanced back-face silhouettes with constant CSS-pixel
width, avoiding full-screen postprocessing on MapLibre's shared canvas. Only body
silhouettes are outlined so internal window and articulation details stay clean.

## Planning controls and responsive layout
Location is requested directly from the Use my location button. Fresh browser
coordinates are used only after permission; denial, timeout, unsupported browsers
and device unavailability have distinct feedback. Browsers cannot be forced to
re-prompt a previously denied permission. Reset everything clears endpoints,
results, preferences, departure settings, location feedback, selections and filters;
it restores the initial camera and 3D view, preserving the selected interface language.
Late location, routing and preference responses cannot restore a reset selection.
Trip cards select their journey on the map, without a trip modal.

Phones use Plan / Map / Trips panels with touch-sized controls. Tablets use two
columns; desktops keep the three-column workspace. Map resize observation preserves
the same live renderer across panel changes. Route framing waits for a visible map.
Browser checks covered 320, 390, 820 and 1440 px, denied-location feedback, reset,
and mobile search → results → map selection. Physical-device performance remains
a separate check. Fleet reference and modelling skill notes are in
frontend/branding/FLEET-MODELS.md.
