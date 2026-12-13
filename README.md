# Glide Map Card

A live, animated **3D family map** for Home Assistant dashboards. People's markers glide along real roads between location updates, turn into a car, bike or walker depending on speed, and the camera follows whoever is on the move — Uber-style.

Works with **any tracker that reports a location**: Home Assistant Companion App, `person.*` entities, OwnTracks, Life360, Traccar, GPSLogger… No Life360 account needed.

| Overview | Following a car | Visual editor |
|---|---|---|
| ![Overview](images/overview.png) | ![Driving](images/driving.png) | ![Editor](images/editor.png) |

<sub>Previews rendered with test map data; your card shows real OpenStreetMap streets and buildings.</sub>

## Features

- **3D map** (MapLibre GL): tilted camera, extruded buildings, sky, Apple-Maps-style dark palette; 3D / 2D button.
- **Smooth gliding** between updates instead of jumping — along **real roads** (OpenStreetMap routing), turning at corners.
- **Car / bike / walker** icons chosen by speed. Once a trip is confirmed as a car, it stays a car for the whole journey (traffic jams don't turn it into a walker).
- **Travelling together** — people moving close together share one icon with all their initials.
- **Follow camera** — zooms in on whoever is moving (heading-up in 3D), zooms out to show everyone every few minutes, and returns to everyone when all have stopped. **Follow / Show all** button.
- **GPS-drift filter** — small jumps while someone is parked are ignored, so the icon doesn't flicker.
- **Trails** for the last few hours, matched to real roads while the trip happens (one-way streets handled), with a setting for how long they stay and a button to clear them.
- **People list** under the map: status (Home / Away / zone / speed / Walking), road or landmark name, battery and charging, last update. **Tap an avatar to follow that person** on the map; tap a name for details.
- **Highlight** — party hat and a label (e.g. "Happy Birthday!") when a per-person entity is on.
- **Visual editor** for everything.

## Installation

### HACS (recommended)
1. HACS → ⋮ → **Custom repositories** → add `https://github.com/gera-devp/glide-map-card` as type **Dashboard**.
2. Install **Glide Map Card** and reload the browser.

### Manual
1. Copy `dist/glide-map-card.js` to `/config/www/glide-map-card.js`.
2. Settings → Dashboards → ⋮ → **Resources** → add `/local/glide-map-card.js` as a **JavaScript module**.
3. Hard-refresh the browser.

## Configuration

Add the card from the card picker (**Glide Map Card**) and set everything in the visual editor, or use YAML:

```yaml
type: custom:glide-map-card
title: Family
people:
  - entity: person.alex
    battery_entity: sensor.alex_phone_battery_level
  - entity: device_tracker.priya_phone
    name: Priya
    color: '#f472b6'
    battery_entity: sensor.priya_phone_battery_level
    charging_entity: sensor.priya_phone_battery_state
    highlight_entity: input_boolean.priya_birthday
  - entity: device_tracker.jordan_phone
    vehicle: bike            # always show a bike when Jordan is fast
```

### People

| Option | Description |
|---|---|
| `entity` | **Required.** `device_tracker.*` or `person.*` with latitude/longitude. |
| `name` | Display name (default: the entity's name). |
| `initials` | Up to 3 letters (default: from the name). |
| `color` | Hex colour (default: from a palette). |
| `battery_entity` | Battery level sensor. Falls back to a `battery_level` / `battery` attribute on the tracker. |
| `charging_entity` | Sensor whose state is `charging` / `full` / `on` while charging. Falls back to a `battery_charging` attribute. |
| `vehicle` | `car` or `bike` — force this icon when the person is fast. |
| `highlight_entity` | When this entity is `on` (input_boolean, binary_sensor, calendar…), show a party hat and `highlight_text`. |
| `speed_attribute` / `speed_unit` | Per-person override of the global options below. |

### Card options (all optional)

| Option | Default | Description |
|---|---|---|
| `title` | `Family` | People-list title. |
| `show_list` | `true` | People list under the map. |
| `list_columns` | `2` | Columns in the list. |
| `theme_mode` | `dark` | `dark` or `light` map. |
| `basemap` | `vector` | `vector` (OpenFreeMap, free, no key), `esri`, or `carto` (needs `carto_api_key`). |
| `palette` | `apple` | Recolour of the dark vector map: `apple` or `original`. |
| `aspect_ratio` | `16:10` | Map shape. |
| `zone` | `zone.home` | Zone drawn as the home circle. |
| `three_d` | `true` | Start in 3D (each browser then remembers the 3D / 2D button). |
| `buildings_3d` | `true` | Extruded buildings. Turn off on slow devices. |
| `pitch` / `overview_pitch` | `60` / `40` | Tilt while following / when showing everyone. |
| `follow` | `true` | Follow whoever is moving. |
| `follow_heading` | `true` | In 3D, turn the map to the direction of travel when following one vehicle. |
| `follow_zoom` | `16` | Zoom while following (walkers +1). |
| `default_zoom` / `max_fit_zoom` | `14` / `16` | Zoom for one person / closest zoom when showing everyone. |
| `overview_every_s` / `overview_hold_s` | `240` / `10` | While following, show everyone every N s for M s. |
| `refit_idle_s` | `30` | After you touch the map, the camera waits this long. |
| `request_updates` | `true` | Following someone (tap their avatar) asks their tracker for live updates — with Life360, ~5-second updates for about a minute, like opening them in the Life360 app. |
| `request_every_s` | `50` | Repeat that request this often while they're moving. Stops 5 minutes after they've stopped, or when you stop following. |
| `walk_max_kmh` / `bike_max_kmh` | `7` / `25` | Speed bands for walker / bike / car. |
| `stop_after_s` | `90` | No movement this long → stopped. |
| `still_radius_m` | `75` | When stopped, ignore GPS drift within this radius. |
| `driving_grace_s` | `180` | Max time a tracker's `driving` attribute (e.g. Life360) can keep a trip going after the last real move. |
| `stale_fix_s` | `600` | A location older than this (Life360 `last_seen`, otherwise the state's time) never starts a trip. |
| `max_gap_s` | `900` | The first update after this long without updates is shown as a jump, not a live drive. |
| `max_accuracy_m` | `250` | While stopped, ignore fixes less accurate than this (cell-tower / Wi-Fi guesses). |
| `speed_attribute` | *(empty)* | Tracker attribute holding speed. Empty = calculated from positions. |
| `speed_unit` | `kmh` | Unit of that attribute: `kmh`, `ms`, `mph`. |
| `together_m` / `apart_m` | `150` / `350` | Share one icon within this distance, split again beyond the second. |
| `vehicle_scale` | `0.8` | Car / bike icon size. |
| `max_anim_s` | `12` | The marker catches up with each new location within this many seconds. |
| `hours_to_show` | `2` | Keep trails for this many hours; older parts disappear even if nobody moves (0 = no trails). |
| `trail_clear_after_stop_min` | `0` | Clear a person's trail this many minutes after they stop, so finished trips go away (0 = keep). |
| `show_clear_button` | `true` | A bin button on the map clears all trails. Cleared trails don't come back after a refresh (stored in that browser). |
| `snap_to_roads` | `true` | Glide and draw trails along real roads (OSRM routing). |
| `trail_smoothing` | `0` | Rounding passes for closely spaced GPS points (off by default: rounding cuts corners). Road-matched parts stay exact. |
| `resnap_every_s` | `20` | While someone is moving, re-match the newest part of their trail to roads this often (and once more when they stop), so live trails match what a refresh would show. |
| `gap_m` | `200` | A stretch longer than this that couldn't be matched to a road is drawn as a faint dashed line instead of a guessed curve. |
| `debug` | `false` | Small overlay per person: how often updates arrive, how old the last one is, and road-matching results. |
| `geocoder` | `nominatim` | Road / landmark names in the list, or `none`. |
| `highlight_text` | `Happy Birthday!` | Label for highlighted people. |
| `vector_style`, `tile_url`, `router_url`, `geocoder_url`, `maplibre_js`, `maplibre_css` | | Point the card at your own (self-hosted) services. |

### Tracker tips

- **Companion App (Android)**: its `speed` attribute is in metres per second — set `speed_attribute: speed` and `speed_unit: ms`, or leave both empty to calculate speed from positions. For smoother live tracking, enable *High accuracy mode* in the app (costs phone battery).
- **Life360**: its `driving` attribute is used automatically. To use its speed, set `speed_attribute: speed` and the matching `speed_unit` (check the attribute's unit in Developer Tools).
- **iPhone Companion App** only reports on larger location changes, so markers update less often.

## Live updates with Life360

Life360 phones normally report every 30 seconds to a few minutes, so any map built on Life360 lags behind. When you open someone in the Life360 app, their phone switches to ~5-second updates for about a minute — that's why the app looks live. The [Life360 integration](https://github.com/pnbruckner/ha-life360) can send the same request (`homeassistant.update_entity` on a member's tracker, in versions that have a per-member "update location" button).

[`examples/life360_live.yaml`](examples/life360_live.yaml) is a Home Assistant package that does this **only while someone is travelling**: it starts when Life360 says they're driving (or they're above 12 km/h), asks every 30 seconds, and stops 3 minutes after they've stopped, a minute after they get home, or after 3 hours. Phones aren't asked while parked or at home. Replace the example trackers with yours and follow the install notes at the top of the file.

With updates every few seconds, trails are accurate on their own and the card skips road routing for them.

## Privacy & external services

The card runs in your browser. To draw the map it loads:

- **MapLibre GL** from unpkg.com, and map tiles from **OpenFreeMap** (or Esri / CARTO if chosen).
- If `snap_to_roads` is on, **positions are sent to the public OSRM routing server** (routing.openstreetmap.de) to find the road between two updates (max 1 request/second).
- If `geocoder: nominatim`, **positions are sent to OpenStreetMap Nominatim** to look up road names (max 1 request/second, cached).

To keep locations private, set `snap_to_roads: false` and `geocoder: none`, or point `router_url` / `geocoder_url` at your own OSRM / Nominatim instances. The 3D / 2D and Follow / Show-all choices are stored in the browser's local storage only.

## Performance

The map uses WebGL and runs on low-power kiosks such as an Intel N100 mini PC. If panning stutters, set `buildings_3d: false`. Location updates themselves add negligible load to Home Assistant.

## Credits

[MapLibre GL JS](https://maplibre.org/) (BSD-3), map data © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors, tiles by [OpenFreeMap](https://openfreemap.org/), routing by [FOSSGIS OSRM](https://routing.openstreetmap.de/), geocoding by [Nominatim](https://nominatim.org/). Please respect their usage policies.

## License

MIT
