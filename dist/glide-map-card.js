/*
 * Glide Map Card — a live, animated 3D family map for Home Assistant.
 * https://github.com/gera-devp/glide-map-card
 *
 * Works with any tracker that reports latitude / longitude: Companion App device_trackers,
 * person.* entities, OwnTracks, Life360, Traccar, GPSLogger …
 *
 *  - MapLibre GL map: 3D tilt, extruded buildings, sky, Apple-Maps-style dark palette.
 *  - Markers glide along real roads between location updates; car / bike / walker by speed;
 *    people travelling together share one icon.
 *  - Follow camera with periodic overview, Follow / Show-all and 3D / 2D buttons.
 *  - Trails, road / landmark names, battery, and a people list (tap an avatar to follow).
 *  - Visual editor.
 *
 * MIT licence.
 */

const VERSION = '1.2.1';
const ELEMENT = 'glide-map-card';
const EDITOR = 'glide-map-card-editor';
const PALETTE = ['#818cf8', '#f472b6', '#fb923c', '#34d399', '#60a5fa', '#facc15', '#a78bfa', '#f87171'];

const DEFAULTS = {
  title: 'Family',
  show_list: true,           // people list under the map
  list_columns: 2,
  three_d: true,             // start in 3D (each browser remembers the 3D / 2D button afterwards)
  highlight_text: 'Happy Birthday!',
  speed_attribute: '',       // tracker attribute with speed ('' = work it out from the positions)
  speed_unit: 'kmh',         // unit of that attribute: kmh | ms | mph
  hours_to_show: 2,
  default_zoom: 14,          // used when only one person has a position
  max_fit_zoom: 16,
  aspect_ratio: '16:10',
  theme_mode: 'dark',        // dark | light
  basemap: 'vector',         // vector | esri | carto
  palette: 'apple',          // apple | original
  vector_style: '',          // default: OpenFreeMap dark (or liberty in light mode)
  carto_api_key: '',
  tile_url: '',              // optional raster XYZ url, overrides basemap
  pitch: 60,                 // 3D tilt while following (0 = flat)
  overview_pitch: 40,        // 3D tilt when showing everyone
  buildings_3d: true,
  follow_heading: true,      // 3D + following one vehicle → map turns to the direction of travel
  geocoder: 'nominatim',     // road / landmark names in the people list: nominatim | none
  geocoder_url: 'https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=18&addressdetails=1&namedetails=1&accept-language=en',
  trail_smoothing: 0,        // rounding passes for closely spaced GPS points (0 = off: rounding cuts corners)
  resnap_every_s: 20,        // while moving, re-match the newest part of the trail to roads this often
  trail_clear_after_stop_min: 0,   // clear a person's trail this many minutes after they stop (0 = keep)
  show_clear_button: true,   // map button that clears all trails (they stay cleared after a refresh)
  gap_m: 200,                // a stretch longer than this that couldn't be matched to a road is drawn dashed
  dense_gap_s: 20,           // updates this close in time…
  dense_dist_m: 250,         // …and distance are joined directly (accurate already, no routing needed)
  route_wait_ms: 1500,       // hold a glide up to this long so it can start on the road
  request_updates: true,     // following someone asks their tracker for live updates (like opening them in Life360)
  request_every_s: 50,       // …repeated this often while followed and moving
  request_idle_max_s: 300,   // …and for at most this long once they've stopped
  debug: false,              // small overlay with update rate, fix age and routing results
  snap_to_roads: true,       // route each gap between fixes along real roads (OSRM) for marker + trail
  router_url: 'https://routing.openstreetmap.de/routed-{profile}/route/v1/driving/',   // {profile}: car | foot
  vehicle_scale: 0.8,        // size of the car / bike icon (1 = original drawing)
  together_m: 150,           // people moving within this distance share one icon…
  apart_m: 350,              // …until they are this far apart again
  cluster_m: 40,
  zone: 'zone.home',
  walk_max_kmh: 7,
  bike_max_kmh: 25,
  stop_after_s: 90,
  still_radius_m: 75,        // while stopped, fixes inside this radius are GPS drift → ignored
  stale_fix_s: 600,          // a location older than this (Life360 last_seen / state time) never starts a trip
  max_gap_s: 900,            // after this long without updates, a jump is shown as a move, not a live drive
  max_accuracy_m: 250,       // while stopped, fixes less accurate than this are ignored
  driving_grace_s: 180,      // a tracker's `driving` attribute (e.g. Life360) extends a trip at most this long
  follow: true,
  follow_zoom: 16,
  overview_every_s: 240,
  overview_hold_s: 10,
  min_anim_s: 2,
  max_anim_s: 12,            // the marker catches up with each new location within this many seconds
  refit_idle_s: 30,
  maplibre_js: 'https://unpkg.com/maplibre-gl@5.24.0/dist/maplibre-gl.js',
  maplibre_css: 'https://unpkg.com/maplibre-gl@5.24.0/dist/maplibre-gl.css',
};

/* Apple-Maps-dark-ish palette applied over any OpenMapTiles vector style */
const APPLE_DARK = {
  background: '#1f2228',
  water: '#16304f', waterLine: '#1d3c62', waterLabel: '#7fa6d6',
  green: '#1b3a2a', greenOpacity: 0.85,
  urban: '#23262d',
  building: '#2c3039', buildingLine: '#363b46',
  motorway: '#c7944a', motorwayCasing: '#4d3a20',
  major: '#5f6573', minor: '#454a55', service: '#363a43', casing: '#191b20',
  rail: '#3d424d', boundary: '#55596a',
  label: '#d6d9df', labelMinor: '#9aa0ab', halo: '#15171c', poi: '#8f95a1',
};
const BUILDINGS = {
  dark: { low: '#2b2f38', high: '#454c5c', opacity: 0.92 },
  light: { low: '#dedad2', high: '#c2bdb3', opacity: 0.85 },
};
const SKY = {
  dark: { 'sky-color': '#0b1322', 'horizon-color': '#1d2738', 'fog-color': '#1f2228',
    'sky-horizon-blend': 0.6, 'horizon-fog-blend': 0.7, 'fog-ground-blend': 0.75, 'atmosphere-blend': 0 },
  light: { 'sky-color': '#a9cdf0', 'horizon-color': '#e6eef7', 'fog-color': '#eef1f4',
    'sky-horizon-blend': 0.6, 'horizon-fog-blend': 0.7, 'fog-ground-blend': 0.75, 'atmosphere-blend': 0 },
};

/* ── Geometry ─────────────────────────────────────────────────────────── */
const toRad = (d) => (d * Math.PI) / 180;
const toDeg = (r) => (r * 180) / Math.PI;
const lerp = (a, b, k) => a + (b - a) * k;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function distM(a, b) {
  const dLat = toRad(b[0] - a[0]);
  const dLng = toRad(b[1] - a[1]);
  const x = Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a[0])) * Math.cos(toRad(b[0])) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(x));
}

function bearing(a, b) {
  const p1 = toRad(a[0]), p2 = toRad(b[0]), dl = toRad(b[1] - a[1]);
  const y = Math.sin(dl) * Math.cos(p2);
  const x = Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl);
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

const ll2 = (p) => [p[1], p[0]];          // [lat,lng] → MapLibre [lng,lat]

function circlePolygon(center, radiusM, n = 72) {
  const out = [];
  const dLat = radiusM / 111320;
  const dLng = radiusM / (111320 * Math.cos(toRad(center[0])));
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * 2 * Math.PI;
    out.push([center[1] + dLng * Math.cos(a), center[0] + dLat * Math.sin(a)]);
  }
  return out;
}

/* ── Icons (vehicles drawn top-down, nose pointing north) ─────────────── */
const ICONS = {
  car: (c) =>
    '<svg viewBox="0 0 24 40" width="22" height="37" xmlns="http://www.w3.org/2000/svg">' +
    '<rect x="3" y="2" width="18" height="36" rx="7" fill="' + c + '" stroke="rgba(0,0,0,.55)" stroke-width="1.2"/>' +
    '<path d="M6.2 12.5Q12 9 17.8 12.5L16.8 17.2Q12 15.8 7.2 17.2Z" fill="#0b0b12" opacity=".8"/>' +
    '<path d="M7.2 29.2Q12 30.6 16.8 29.2L17.6 33Q12 35 6.4 33Z" fill="#0b0b12" opacity=".65"/>' +
    '<rect x="7" y="18.5" width="10" height="9.5" rx="2.2" fill="#fff" opacity=".22"/>' +
    '<circle cx="7.2" cy="4.4" r="1.4" fill="#fff6c8"/><circle cx="16.8" cy="4.4" r="1.4" fill="#fff6c8"/>' +
    '<rect x="5.6" y="36" width="3" height="1.4" rx=".7" fill="#ff5a5a"/>' +
    '<rect x="15.4" y="36" width="3" height="1.4" rx=".7" fill="#ff5a5a"/>' +
    '</svg>',
  bike: (c) =>
    '<svg viewBox="0 0 16 36" width="16" height="36" xmlns="http://www.w3.org/2000/svg">' +
    '<rect x="6.4" y="0.8" width="3.2" height="8" rx="1.6" fill="#15151d"/>' +
    '<rect x="6.4" y="27.2" width="3.2" height="8" rx="1.6" fill="#15151d"/>' +
    '<rect x="4.6" y="6" width="6.8" height="23" rx="3.4" fill="' + c + '" stroke="rgba(0,0,0,.5)" stroke-width="1"/>' +
    '<path d="M1.6 9.5H14.4" stroke="#d6dae3" stroke-width="1.8" stroke-linecap="round"/>' +
    '<circle cx="8" cy="17.5" r="4.3" fill="#f4f5f8" stroke="' + c + '" stroke-width="1.6"/>' +
    '<path d="M5.6 15.8Q8 14 10.4 15.8" stroke="#1b1b24" stroke-width="1.3" fill="none" stroke-linecap="round"/>' +
    '<circle cx="8" cy="3.2" r="1.1" fill="#fff6c8"/>' +
    '</svg>',
  walk:
    '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#fff" stroke-width="2.2" ' +
    'stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg">' +
    '<circle cx="13" cy="4" r="2" fill="#fff" stroke="none"/>' +
    '<path d="M12.2 7.6 10.6 13.6l3 3 1 5"/><path d="M10.6 13.6 8.2 21.4"/>' +
    '<path d="M11.6 9.2 8.2 11.4 7.2 14"/><path d="M12 9.2l3.4 2.4 2.6.6"/>' +
    '</svg>',
  hat: (id) =>
    '<svg class="flm-hat" viewBox="0 0 40 48" xmlns="http://www.w3.org/2000/svg">' +
    '<defs><linearGradient id="' + id + '" x1="0" x2="1"><stop offset="0" stop-color="#ff6b8b"/>' +
    '<stop offset="1" stop-color="#b388ff"/></linearGradient></defs>' +
    '<path d="M20 6 L36 44 Q20 48 4 44 Z" fill="url(#' + id + ')"/>' +
    '<path d="M12 25 L28 25 M8 35 L32 35" stroke="#ffd166" stroke-width="3" stroke-linecap="round"/>' +
    '<circle cx="20" cy="6" r="5" fill="#ffd166"/></svg>',
  follow:
    '<svg viewBox="0 0 24 24" width="16" height="16" xmlns="http://www.w3.org/2000/svg">' +
    '<path d="M12 2.5 19.5 20.5 12 16.6 4.5 20.5Z" fill="currentColor"/></svg>',
  erase:
    '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" ' +
    'stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg">' +
    '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/></svg>',
  fit:
    '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" ' +
    'stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg">' +
    '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/><circle cx="12" cy="12" r="2.2" fill="currentColor" stroke="none"/></svg>',
  home:
    '<svg viewBox="0 0 24 24" width="16" height="16" xmlns="http://www.w3.org/2000/svg">' +
    '<path d="M3 11.5 12 4l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" ' +
    'fill="rgba(74,222,128,0.85)"/></svg>',
};

/* ── Styles (live inside the card's shadow root) ──────────────────────── */
const CSS = `
:host{display:block}
ha-card{position:relative;overflow:hidden;border-radius:var(--ha-card-border-radius,24px);
  background:var(--glide-card-background,rgba(10,10,16,.92));border:1px solid rgba(255,255,255,.10);
  box-shadow:0 12px 40px rgba(0,0,0,.6),0 0 0 .5px rgba(255,255,255,.05)}
.flm-empty{padding:28px 20px;color:rgba(255,255,255,.7);font:500 13px/1.5 -apple-system,'SF Pro Text',sans-serif;text-align:center}
.flm-box{position:relative;width:100%;height:0}
.flm-map{position:absolute!important;inset:0;background:#1f2228;font-family:-apple-system,'SF Pro Text',sans-serif}
.flm-err{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;z-index:10;
  color:rgba(255,255,255,.6);font:500 12px -apple-system,sans-serif;padding:16px;text-align:center}
.flm-debug{position:absolute;left:10px;bottom:calc(var(--flm-overlap,56px) + 8px);z-index:1000;max-width:calc(100% - 20px);
  padding:5px 8px;border-radius:8px;background:rgba(0,0,0,.72);color:#cfe3ff;white-space:pre;overflow:hidden;
  font:500 9px/1.45 ui-monospace,Menlo,Consolas,monospace;pointer-events:none}
.flm-note{position:absolute;top:10px;right:10px;z-index:1000;max-width:70%;padding:3px 8px;border-radius:8px;
  background:rgba(239,68,68,.85);color:#fff;font:600 9px/1.4 -apple-system,sans-serif;pointer-events:none}

/* Controls — dark pills, no blur (blur is expensive over a WebGL canvas) */
.flm-ctl{position:absolute;top:12px;left:12px;z-index:5;display:flex;flex-direction:column;gap:8px}
.flm-grp{border-radius:12px;overflow:hidden;background:rgba(15,15,24,.88);box-shadow:0 4px 16px rgba(0,0,0,.5)}
.flm-grp button{display:flex;align-items:center;justify-content:center;width:30px;height:30px;padding:0;margin:0;
  background:none;border:none;border-bottom:1px solid rgba(255,255,255,.08);color:rgba(255,255,255,.75);
  font:300 18px/1 -apple-system,sans-serif;cursor:pointer;-webkit-tap-highlight-color:transparent}
.flm-grp button:last-child{border-bottom:none}
.flm-grp button:hover{background:rgba(30,30,48,.98);color:#fff}
.flm-grp button.on{color:#60a5fa}
.flm-grp button.txt{font:800 10px/1 -apple-system,'SF Pro Display',sans-serif;letter-spacing:.3px}
.maplibregl-ctrl-attrib{background:rgba(10,10,16,.65)!important;font-size:8px!important}
.maplibregl-ctrl-attrib a,.maplibregl-ctrl-attrib-inner{color:rgba(255,255,255,.38)!important}
.maplibregl-ctrl-attrib-button{filter:invert(1);opacity:.4}

.flm-focus{position:absolute;top:12px;left:50%;transform:translateX(-50%);z-index:6;display:none;
  align-items:center;gap:6px;padding:4px 6px 4px 10px;border-radius:999px;cursor:pointer;white-space:nowrap;
  background:rgba(15,15,24,.9);border:1px solid var(--c,#fff);box-shadow:0 4px 16px rgba(0,0,0,.5);
  color:rgba(255,255,255,.8);font:600 10px/1.4 -apple-system,'SF Pro Text',sans-serif}
.flm-focus b{color:var(--c,#fff);font-weight:800}
.flm-focus .dot{width:6px;height:6px;border-radius:50%;background:var(--c,#fff);animation:flm-blink 1.6s ease-in-out infinite}
.flm-focus .x{margin-left:2px;width:16px;height:16px;border-radius:50%;display:flex;align-items:center;justify-content:center;
  background:rgba(255,255,255,.1);font-size:9px}

/* Markers */
.flm-mk,.flm-vmk,.flm-home{width:0;height:0}
.flm-vmk,.flm-home{pointer-events:none}
.flm-home div{margin:-8px 0 0 -8px;line-height:0;opacity:.9}
.flm-wrap{position:relative;width:0;height:0;transition:translate .45s cubic-bezier(.2,.8,.2,1)}
.flm-wrap>*{position:absolute;left:0;top:0}
.flm-wrap.focused .flm-avatar{box-shadow:0 0 0 3px rgba(255,255,255,.85),0 4px 14px rgba(0,0,0,.6)}

.flm-avatar{width:36px;height:36px;margin:-18px 0 0 -18px;border-radius:50%;box-sizing:border-box;
  background:#14141c;border:2.5px solid var(--c);display:flex;align-items:center;justify-content:center;
  box-shadow:0 4px 12px rgba(0,0,0,.55);z-index:4;cursor:pointer;
  transition:transform .45s cubic-bezier(.2,.8,.2,1),border-color .3s}
.flm-avatar span{font:800 11px/1 -apple-system,'SF Pro Display',sans-serif;color:var(--c);letter-spacing:-.3px}
.flm-wrap.home .flm-avatar{border-color:#4ade80}
.flm-wrap.car .flm-avatar,.flm-wrap.bike .flm-avatar{transform:translate(15px,-30px) scale(.55)}
.flm-wrap.walk .flm-avatar{transform:translate(15px,-17px) scale(.55)}

/* Vehicle: its own marker, lying flat on the map and rotated with the road */
.flm-vehicle{position:absolute;left:0;top:0;line-height:0;opacity:0;
  transform:translate(-50%,-50%) scale(.4);filter:drop-shadow(0 4px 4px rgba(0,0,0,.65));
  transition:opacity .35s,transform .45s cubic-bezier(.2,.8,.2,1)}
.flm-vmk.car .flm-vehicle,.flm-vmk.bike .flm-vehicle{opacity:1;transform:translate(-50%,-50%) scale(var(--flm-vs,.8))}
.flm-mk.merged,.flm-vmk.merged{visibility:hidden;pointer-events:none}

/* Travelling together: extra initials next to the leader's badge */
.flm-crew{display:none;top:-40px;left:23px;pointer-events:none;z-index:5}
.flm-wrap.walk .flm-crew{top:-27px}
.flm-wrap.moving .flm-crew{display:flex}
.flm-crew i{width:20px;height:20px;margin-left:-3px;border-radius:50%;box-sizing:border-box;flex-shrink:0;
  background:#14141c;border:1.5px solid var(--cc);display:flex;align-items:center;justify-content:center;
  box-shadow:0 2px 6px rgba(0,0,0,.5);font:800 6.5px/1 -apple-system,'SF Pro Display',sans-serif;
  font-style:normal;color:var(--cc);letter-spacing:-.2px}

.flm-walker{width:30px;height:30px;margin:-15px 0 0 -15px;border-radius:50%;background:var(--c);
  display:flex;align-items:center;justify-content:center;z-index:3;opacity:0;transform:scale(.4);
  box-shadow:0 4px 12px rgba(0,0,0,.5);transition:opacity .35s,transform .45s cubic-bezier(.2,.8,.2,1)}
.flm-wrap.walk .flm-walker{opacity:1;transform:scale(1)}
.flm-flip{line-height:0;transition:transform .3s}
.flm-flip.west{transform:scaleX(-1)}
.flm-wrap.walk .flm-flip svg{animation:flm-bob .7s ease-in-out infinite}

.flm-ping{width:44px;height:44px;margin:-22px 0 0 -22px;border-radius:50%;box-sizing:border-box;
  border:2px solid var(--c);opacity:0;z-index:1;pointer-events:none}
.flm-wrap.moving .flm-ping{animation:flm-ping 1.8s ease-out infinite}

.flm-chip{top:24px;transform:translateX(-50%);padding:1px 6px;border-radius:999px;white-space:nowrap;
  background:rgba(10,10,16,.88);border:1px solid rgba(255,255,255,.12);color:#fff;
  font:700 8.5px/1.5 -apple-system,'SF Pro Text',sans-serif;font-variant-numeric:tabular-nums;
  opacity:0;transition:opacity .3s;pointer-events:none;z-index:5}
.flm-wrap.moving .flm-chip{opacity:1}

.flm-hat{position:absolute;top:-17px;left:50%;width:22px;height:26px;display:none;z-index:2;
  pointer-events:none;transform-origin:50% 100%;animation:flm-hat 1.8s ease-in-out infinite}
.flm-wrap.bday .flm-hat{display:block}
.flm-wrap.bday .flm-avatar{animation:flm-glow 2s ease-in-out infinite}
.flm-pill{top:-46px;display:none;padding:2px 8px;border-radius:999px;white-space:nowrap;z-index:6;
  background:linear-gradient(90deg,#ff6b8b,#b388ff);color:#fff;pointer-events:none;
  font:700 10px/1.4 -apple-system,'SF Pro Display',sans-serif;letter-spacing:.2px;
  box-shadow:0 4px 12px rgba(0,0,0,.45);animation:flm-pill 2.4s ease-in-out infinite}
.flm-wrap.bday .flm-pill{display:block}
.flm-wrap.bday.moving .flm-pill{top:-62px}

@keyframes flm-blink{0%,100%{opacity:1}50%{opacity:.3}}
@keyframes flm-ping{0%{transform:scale(.7);opacity:.7}100%{transform:scale(1.9);opacity:0}}
@keyframes flm-bob{0%,100%{transform:translateY(0)}50%{transform:translateY(-1.5px)}}
@keyframes flm-hat{0%,100%{transform:translateX(-30%) rotate(14deg)}50%{transform:translateX(-30%) translateY(-3px) rotate(24deg)}}
@keyframes flm-pill{0%,100%{transform:translateX(-50%) translateY(0)}50%{transform:translateX(-50%) translateY(-3px)}}
@keyframes flm-glow{0%,100%{box-shadow:0 0 6px rgba(255,209,102,.55)}50%{box-shadow:0 0 16px rgba(255,107,139,.95)}}
/* People list (overlaps the bottom of the map with a fade) */
.gl-list{position:relative;z-index:6;margin-top:calc(-1 * var(--flm-overlap,56px));padding:28px 12px 12px;
  background:linear-gradient(to bottom,transparent 0%,rgba(10,10,16,.95) 35%,rgba(10,10,16,1) 65%);
  font-family:-apple-system,'SF Pro Text',sans-serif}
.gl-head{display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;padding:0 2px;gap:6px}
.gl-title{display:flex;align-items:center;gap:7px;font:700 10px -apple-system,'SF Pro Display',sans-serif;
  letter-spacing:.12em;text-transform:uppercase;color:rgba(255,255,255,.88);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.gl-dot{width:7px;height:7px;border-radius:50%;background:#4ade80;box-shadow:0 0 7px #4ade80;flex-shrink:0;animation:flm-blink 2s ease-in-out infinite}
.gl-chips{display:flex;gap:5px;flex-shrink:0}
.gl-chip{font-size:8.5px;padding:2px 9px;border-radius:20px;font-weight:600;white-space:nowrap;
  background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.10);color:rgba(255,255,255,.55)}
.gl-chip.ok{background:rgba(74,222,128,.10);border-color:rgba(74,222,128,.28);color:#4ade80}
.gl-chip.move{background:rgba(251,146,60,.12);border-color:rgba(251,146,60,.35);color:#fb923c}
.gl-grid{display:grid;gap:6px;align-items:stretch}
.gl-row{display:flex;align-items:center;gap:9px;padding:9px 10px;min-width:0;box-sizing:border-box;cursor:pointer;
  background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.07);border-radius:14px;
  -webkit-tap-highlight-color:transparent}
.gl-row.home{background:rgba(74,222,128,.06);border-color:rgba(74,222,128,.20)}
.gl-row.moving{background:rgba(251,146,60,.07);border-color:rgba(251,146,60,.28)}
.gl-row.bday{background:linear-gradient(135deg,rgba(255,107,139,.13),rgba(179,136,255,.10));border-color:rgba(255,107,139,.45);
  animation:gl-bdglow 2.4s ease-in-out infinite}
.gl-av{position:relative;flex-shrink:0;border-radius:50%;transition:box-shadow .25s,transform .15s}
.gl-av:active{transform:scale(.92)}
.gl-av.focused{box-shadow:0 0 0 2px #0a0a10,0 0 0 4px #60a5fa,0 0 14px rgba(96,165,250,.6)}
.gl-ring{width:36px;height:36px;border-radius:50%;box-sizing:border-box;display:flex;align-items:center;justify-content:center;
  background:color-mix(in srgb,var(--c) 10%,transparent);border:2.5px solid var(--c)}
.gl-row.home .gl-ring{border-color:#4ade80}
.gl-row.moving .gl-ring{border-color:#fb923c;animation:gl-pulse 1.8s ease-in-out infinite}
.gl-ring span{font:800 10.5px -apple-system,'SF Pro Display',sans-serif;color:var(--c);letter-spacing:-.3px}
.gl-ping{position:absolute;inset:-5px;border-radius:50%;border:2px solid rgba(251,146,60,.55);animation:gl-ping 1.7s ease-out infinite;pointer-events:none}
.gl-hat{position:absolute;top:-15px;left:50%;width:20px;height:24px;z-index:3;pointer-events:none;transform-origin:50% 100%;
  animation:flm-hat 1.8s ease-in-out infinite}
.gl-info{flex:1;min-width:0;overflow:hidden}
.gl-l1,.gl-l2,.gl-l3{display:flex;align-items:center;min-width:0}
.gl-l1{justify-content:space-between;align-items:baseline;margin-bottom:2px}
.gl-l2{justify-content:space-between;margin-bottom:2px}
.gl-l3{gap:3px;height:12px;color:rgba(255,255,255,.4)}
.gl-name{font:700 12px -apple-system,'SF Pro Display',sans-serif;color:#fff;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.gl-ago{font-size:7.5px;color:rgba(255,255,255,.28);font-variant-numeric:tabular-nums;flex-shrink:0;margin-left:4px}
.gl-pill{font-size:7.5px;font-weight:800;padding:1px 6px;border-radius:999px;color:#fff;flex-shrink:0;margin-left:4px;white-space:nowrap;
  background:linear-gradient(90deg,#ff6b8b,#b388ff,#ff6b8b);background-size:200% 100%;animation:gl-shimmer 4s linear infinite}
.gl-status{font-size:9px;font-weight:600;color:rgba(255,255,255,.45);overflow:hidden;white-space:nowrap;text-overflow:ellipsis;min-width:0;text-transform:capitalize}
.gl-row.home .gl-status{color:#4ade80}
.gl-row.moving .gl-status{color:#fb923c;text-transform:none}
.gl-bat{display:flex;align-items:center;gap:3px;flex-shrink:0;margin-left:4px;font-size:8px;font-weight:700}
.gl-l3 svg{flex-shrink:0}
.gl-l3 span{font-size:8.5px;font-weight:500;color:rgba(255,255,255,.5);overflow:hidden;white-space:nowrap;text-overflow:ellipsis;min-width:0}
@keyframes gl-pulse{0%,100%{box-shadow:0 0 0 0 rgba(251,146,60,.55)}50%{box-shadow:0 0 0 5px rgba(251,146,60,0)}}
@keyframes gl-ping{0%{transform:scale(1);opacity:.65}100%{transform:scale(2.4);opacity:0}}
@keyframes gl-bdglow{0%,100%{box-shadow:0 0 0 0 rgba(255,107,139,0)}50%{box-shadow:0 0 14px 0 rgba(255,107,139,.35)}}
@keyframes gl-shimmer{from{background-position:0% 50%}to{background-position:200% 50%}}
`;

/* ── Loaders ───────────────────────────────────────────────────────────── */
const scriptPromises = {};
function loadScript(url, ready) {
  if (ready()) return Promise.resolve();
  if (!scriptPromises[url]) {
    scriptPromises[url] = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = url;
      s.onload = () => resolve();
      s.onerror = () => { delete scriptPromises[url]; reject(new Error('load failed: ' + url)); };
      document.head.appendChild(s);
    });
  }
  return scriptPromises[url];
}
function hasWebGL() {
  try { const cv = document.createElement('canvas'); return !!(cv.getContext('webgl2') || cv.getContext('webgl')); }
  catch (e) { return false; }
}
function cssLoaded(link) {
  return new Promise((resolve) => {
    if (link.sheet) return resolve();
    link.addEventListener('load', resolve, { once: true });
    link.addEventListener('error', resolve, { once: true });
    setTimeout(resolve, 4000);
  });
}
const lsGet = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* storage blocked */ } };
const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const initialsOf = (name) => {
  const w = String(name || '?').trim().split(/[\s._-]+/).filter(Boolean);
  return (w.length > 1 ? w[0][0] + w[1][0] : String(w[0] || '?').slice(0, 2)).toUpperCase();
};
const TRUTHY = ['on', 'true', 'yes', 'active', 'home'];
const hasLocation = (st) => !!(st && st.attributes && st.attributes.latitude != null && st.attributes.longitude != null);

/* ── The card ─────────────────────────────────────────────────────────── */
class GlideMapCard extends HTMLElement {
  static getConfigElement() { return document.createElement(EDITOR); }

  static getStubConfig(hass) {
    const ids = Object.keys((hass && hass.states) || {});
    const pick = (dom) => ids.filter((id) => id.startsWith(dom + '.') && hasLocation(hass.states[id]));
    const people = (pick('person').length ? pick('person') : pick('device_tracker')).slice(0, 4).map((entity) => ({ entity }));
    return { people };
  }

  setConfig(config) {
    if (!config || typeof config !== 'object') throw new Error('glide-map-card: invalid configuration');
    if (config.people != null && !Array.isArray(config.people)) throw new Error('glide-map-card: "people" must be a list');
    const people = (config.people || []).filter((p) => p && p.entity).map((p, i) => ({
      color: PALETTE[i % PALETTE.length],
      ...p,
    }));
    this._config = { ...DEFAULTS, ...config, people };
    this._config.overlap = this._config.show_list ? 56 : 0;
    if (this._map || this._building || this.shadowRoot) this._teardown();   // re-config (editor) → rebuild
    if (this._hass) this._build();
  }

  set hass(hass) {
    this._hass = hass;
    if (this._map && !this._building) { this._onHass(); return; }
    if (!this._building && !this._failed && this._config && !this._built) this._build();
  }

  getCardSize() { return this._config && this._config.show_list ? 9 : 6; }
  getGridOptions() { return { columns: 12, min_columns: 6, rows: this._config && this._config.show_list ? 8 : 5, min_rows: 4 }; }

  connectedCallback() { if (this._map) this._startTimers(); }
  disconnectedCallback() { this._stopTimers(); }

  // Display name / initials, falling back to the entity's friendly name
  _resolvePeople() {
    const st = (this._hass && this._hass.states) || {};
    for (const p of this._config.people) {
      const s0 = st[p.entity];
      p._name = p.name || (s0 && s0.attributes.friendly_name) || p.entity.split('.')[1] || p.entity;
      p._initials = String(p.initials || initialsOf(p._name)).slice(0, 3).toUpperCase();
    }
  }

  /* ── Build ─────────────────────────────────────────────────────────── */
  async _build() {
    this._building = true;
    this._built = true;
    const token = this._buildId = (this._buildId || 0) + 1;
    const stale = () => token !== this._buildId;
    const c = this._config;
    const root = this.shadowRoot || this.attachShadow({ mode: 'open' });
    const [w, h] = String(c.aspect_ratio).split(/[:x/]/).map(Number);
    const pct = w && h ? (h / w) * 100 : 62.5;
    this.style.setProperty('--flm-overlap', c.overlap + 'px');
    this.style.setProperty('--flm-vs', String(c.vehicle_scale));
    if (!c.people.length) {
      root.innerHTML = '<style>' + CSS + '</style><ha-card><div class="flm-empty">Glide Map Card<br>' +
        'Add the people (device_tracker or person entities) to show, in the card editor.</div></ha-card>';
      this._building = false;
      return;
    }
    this._resolvePeople();

    root.innerHTML =
      '<link rel="stylesheet" href="' + c.maplibre_css + '">' +
      '<style>' + CSS + '</style>' +
      '<ha-card><div class="flm-box" style="padding-bottom:' + pct + '%">' +
      '<div class="flm-map"></div>' +
      '<div class="flm-ctl">' +
        '<div class="flm-grp"><button data-a="in" title="Zoom in">+</button><button data-a="out" title="Zoom out">−</button></div>' +
        '<div class="flm-grp"><button data-a="3d" class="txt"></button><button data-a="view"></button></div>' +
        (c.hours_to_show && c.show_clear_button ? '<div class="flm-grp"><button data-a="clear" title="Clear trails">' + ICONS.erase + '</button></div>' : '') +
      '</div>' +
      '<div class="flm-focus"><span class="dot"></span>Following <b></b><span class="x">✕</span></div>' +
      '</div>' + (c.show_list ? '<div class="gl-list"></div>' : '') + '</ha-card>';
    const el = root.querySelector('.flm-map');

    const fail = (msg) => {
      if (stale()) return;
      el.innerHTML = '<div class="flm-err">' + msg + '</div>';
      this._failed = true;
      this._building = false;
    };
    if (!hasWebGL()) return fail('This browser has no WebGL, which the 3D map needs.');
    try {
      await Promise.all([loadScript(c.maplibre_js, () => !!window.maplibregl), cssLoaded(root.querySelector('link'))]);
    } catch (e) {
      return fail('Couldn’t load the map library from ' + c.maplibre_js);
    }
    if (stale()) return;

    await this._waitForSize(el);
    if (stale()) return;

    const saved3d = lsGet('glide-3d');
    this._is3d = saved3d == null ? !!c.three_d : saved3d !== '0';
    this._loadView();
    this._clearedAt = +lsGet('glide-trails-cleared') || 0;          // a manual clear also stops old history reloading
    const z = this._hass.states[c.zone];
    const firstAt = c.people.map((p) => this._hass.states[p.entity]).find(hasLocation);
    const start = firstAt ? [+firstAt.attributes.longitude, +firstAt.attributes.latitude]
      : hasLocation(z) ? [+z.attributes.longitude, +z.attributes.latitude] : [0, 20];

    const map = new window.maplibregl.Map({
      container: el,
      style: this._styleSpec(),
      center: start,
      zoom: c.default_zoom,
      pitch: this._is3d ? c.overview_pitch : 0,
      maxPitch: 75,
      attributionControl: false,
      fadeDuration: 150,
      canvasContextAttributes: { antialias: true },
    });
    this._map = map;
    map.addControl(new window.maplibregl.AttributionControl({ compact: true }), 'bottom-right');

    // Vector style unreachable → fall back to keyless Esri raster tiles
    let loaded = false;
    map.on('error', (e) => {
      const msg = String((e && e.error && (e.error.message || e.error.status)) || '');
      console.warn('glide-map-card: map error', e && e.error);
      if (!loaded && !this._fellBack && this._usingVector) {
        this._fellBack = true;
        this._usingVector = false;
        this._showNote('Vector map failed (' + msg.slice(0, 60) + ') — using Esri');
        map.setStyle(this._rasterStyle('esri'));
      }
    });
    map.on('style.load', () => { loaded = true; this._decorate(); });
    await new Promise((res) => {
      if (map.isStyleLoaded()) return res();
      map.once('style.load', () => res());
      setTimeout(res, 20000);
    });
    if (stale()) return;

    // One track per person: person marker (screen-facing) + vehicle marker (flat on the map)
    this._tracks = c.people.map((p) => {
      const mk = document.createElement('div');
      mk.className = 'flm-mk';
      mk.innerHTML = this._markerHtml(p);
      mk.addEventListener('click', (e) => { e.stopPropagation(); this._moreInfo(p.entity); });
      const vmk = document.createElement('div');
      vmk.className = 'flm-vmk';
      vmk.innerHTML = '<div class="flm-vehicle"></div>';
      mk.title = p._name;
      return {
        p, mkEl: mk, vmkEl: vmk, marker: null, vmarker: null, el: null, onMap: false,
        state: undefined, key: '',
        pts: [], cur: null, from: null, to: null, t0: 0, dur: 0, anim: false,
        heading: 0, headingCur: 0, gapEma: null, lastFixAt: 0, lastMoveAt: 0, lastFastAt: 0,
        calcSpd: 0, mode: 'idle', zOff: -1,
      };
    });

    this._wireControls(root);
    const list = root.querySelector('.gl-list');
    if (list) {
      list.addEventListener('click', (e) => {
        const av = e.target.closest('[data-focus]');
        if (av) { e.stopPropagation(); this.focus(av.getAttribute('data-focus')); return; }
        const row = e.target.closest('[data-more]');
        if (row) this._moreInfo(row.getAttribute('data-more'));
      });
    }

    // The user moved the map themselves → pause the auto-camera for a while
    const touched = (e) => { if (e && e.originalEvent) this._userAt = Date.now(); };
    ['dragstart', 'zoomstart', 'rotatestart', 'pitchstart'].forEach((ev) => map.on(ev, touched));
    // Camera moved / turned / tilted → keep vehicles pointing along their road on screen
    map.on('move', () => { for (const t of this._tracks) if (t.mode !== 'idle') this._orient(t); });

    this._ro = new ResizeObserver(() => {
      if (!el.clientWidth || !el.clientHeight) return;
      map.resize();
      if (!this._fitted) { this._fitted = true; this._fitAll(false); }
    });
    this._ro.observe(el);

    await this._seedHistory();
    if (stale()) return;
    this._building = false;
    this._syncUi();
    this._onHass();
    this._startTimers();
  }

  _waitForSize(el) {
    return new Promise((resolve) => {
      if (el.clientWidth && el.clientHeight) return resolve();
      const ro = new ResizeObserver(() => {
        if (el.clientWidth && el.clientHeight) { ro.disconnect(); resolve(); }
      });
      ro.observe(el);
      setTimeout(() => { ro.disconnect(); resolve(); }, 15000);
    });
  }

  _showNote(msg) {
    const card = this.shadowRoot && this.shadowRoot.querySelector('ha-card');
    if (!card) return;
    let n = card.querySelector('.flm-note');
    if (!n) { n = document.createElement('div'); n.className = 'flm-note'; card.appendChild(n); }
    n.textContent = msg;
  }

  /* ── Basemap ────────────────────────────────────────────────────────── */
  _styleSpec() {
    const c = this._config;
    const light = c.theme_mode === 'light';
    this._usingVector = false;
    if (c.tile_url) return this._rasterStyle('custom');
    if (c.basemap === 'esri') return this._rasterStyle('esri');
    if (c.basemap === 'carto' && c.carto_api_key) return this._rasterStyle('carto');
    this._usingVector = true;
    return c.vector_style || ('https://tiles.openfreemap.org/styles/' + (light ? 'liberty' : 'dark'));
  }

  _rasterStyle(kind) {
    const c = this._config;
    const light = c.theme_mode === 'light';
    let sources;
    if (kind === 'custom') {
      sources = { base: { type: 'raster', tiles: [c.tile_url.replace('{s}', 'a')], tileSize: 256, attribution: c.tile_attribution || '' } };
    } else if (kind === 'carto') {
      const st = light ? 'light_all' : 'dark_all';
      sources = { base: { type: 'raster', tileSize: 256, attribution: '© OpenStreetMap © CARTO',
        tiles: ['https://basemaps.cartocdn.com/rastertiles/' + st + '/{z}/{x}/{y}@2x.png?key=' + encodeURIComponent(c.carto_api_key)] } };
    } else {
      const v = light ? 'Light' : 'Dark';
      const esri = 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_' + v + '_Gray_';
      sources = {
        base: { type: 'raster', tileSize: 256, maxzoom: 16, attribution: 'Tiles © Esri', tiles: [esri + 'Base/MapServer/tile/{z}/{y}/{x}'] },
        ref: { type: 'raster', tileSize: 256, maxzoom: 16, tiles: [esri + 'Reference/MapServer/tile/{z}/{y}/{x}'] },
      };
    }
    const layers = [{ id: 'bg', type: 'background', paint: { 'background-color': light ? '#e9e9e9' : '#1f2228' } }];
    Object.keys(sources).forEach((k) => layers.push({ id: 'r-' + k, type: 'raster', source: k }));
    return { version: 8, sources, layers };
  }

  // After every style load: palette, 3D buildings, sky, home zone, trails
  _decorate() {
    const map = this._map, c = this._config;
    if (!map) return;
    const light = c.theme_mode === 'light';
    if (this._usingVector && !light && c.palette === 'apple') {
      try { this._applyPalette(map, APPLE_DARK); } catch (e) { console.warn('glide-map-card: palette', e); }
    }
    if (this._usingVector && c.buildings_3d) {
      try { this._add3dBuildings(map, light ? BUILDINGS.light : BUILDINGS.dark); } catch (e) { console.warn('glide-map-card: 3D buildings', e); }
    }
    try { map.setSky(light ? SKY.light : SKY.dark); } catch (e) { /* older MapLibre */ }
    try { map.setLight({ anchor: 'viewport', color: '#ffffff', intensity: light ? 0.3 : 0.4, position: [1.2, 210, 35] }); } catch (e) { /* n/a */ }

    // Home zone ring
    const z = this._hass && this._hass.states[c.zone];
    if (z && z.attributes.latitude != null && !map.getSource('flm-home')) {
      const zc = [+z.attributes.latitude, +z.attributes.longitude];
      map.addSource('flm-home', { type: 'geojson', data: { type: 'Feature', properties: {},
        geometry: { type: 'Polygon', coordinates: [circlePolygon(zc, z.attributes.radius || 100)] } } });
      map.addLayer({ id: 'flm-home-fill', type: 'fill', source: 'flm-home', paint: { 'fill-color': '#4ade80', 'fill-opacity': 0.07 } });
      map.addLayer({ id: 'flm-home-line', type: 'line', source: 'flm-home',
        paint: { 'line-color': 'rgba(74,222,128,0.5)', 'line-width': 1.5, 'line-dasharray': [3, 2.5] } });
      if (!this._homeMarker) {
        const he = document.createElement('div');
        he.className = 'flm-home';
        he.innerHTML = '<div>' + ICONS.home + '</div>';
        this._homeMarker = new window.maplibregl.Marker({ element: he, pitchAlignment: 'viewport', rotationAlignment: 'viewport' })
          .setLngLat(ll2(zc)).addTo(map);
      }
    }

    // Trails (one source, one feature per person)
    if (!map.getSource('flm-trails')) {
      map.addSource('flm-trails', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
      const lay = { 'line-cap': 'round', 'line-join': 'round' };
      const solid = ['!=', ['get', 'gap'], true];
      map.addLayer({ id: 'flm-trail-glow', type: 'line', source: 'flm-trails', layout: lay, filter: solid,
        paint: { 'line-color': ['get', 'color'], 'line-width': 9, 'line-opacity': 0.14, 'line-blur': 3 } });
      map.addLayer({ id: 'flm-trail', type: 'line', source: 'flm-trails', layout: lay, filter: solid,
        paint: { 'line-color': ['get', 'color'], 'line-width': 3, 'line-opacity': 0.85 } });
      map.addLayer({ id: 'flm-trail-gap', type: 'line', source: 'flm-trails', layout: { 'line-cap': 'butt' },
        filter: ['==', ['get', 'gap'], true],
        paint: { 'line-color': ['get', 'color'], 'line-width': 2.5, 'line-opacity': 0.45, 'line-dasharray': [1.2, 1.6] } });
      this._trailDirty = true;
      this._kick();
    }
  }

  _add3dBuildings(map, B) {
    const style = map.getStyle();
    const ext = style.layers.filter((l) => l.type === 'fill-extrusion');
    const hExpr = ['coalesce', ['get', 'render_height'], ['get', 'height'], 6];
    const color = ['interpolate', ['linear'], hExpr, 0, B.low, 60, B.high];
    if (ext.length) {
      ext.forEach((l) => {
        map.setPaintProperty(l.id, 'fill-extrusion-color', color);
        map.setPaintProperty(l.id, 'fill-extrusion-opacity', B.opacity);
      });
      return;
    }
    const flat = style.layers.find((l) => l['source-layer'] === 'building');
    const src = flat ? flat.source : Object.keys(style.sources).find((k) => style.sources[k].type === 'vector');
    if (!src || map.getLayer('flm-3d-buildings')) return;
    const firstSymbol = (style.layers.find((l) => l.type === 'symbol') || {}).id;
    map.addLayer({
      id: 'flm-3d-buildings', type: 'fill-extrusion', source: src, 'source-layer': 'building', minzoom: 14,
      paint: {
        'fill-extrusion-color': color,
        'fill-extrusion-height': ['interpolate', ['linear'], ['zoom'], 14, 0, 15.5, hExpr],
        'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0],
        'fill-extrusion-opacity': B.opacity,
        'fill-extrusion-vertical-gradient': true,
      },
    }, firstSymbol);
  }

  // Recolour an OpenMapTiles-schema style layer by layer
  _applyPalette(gl, P) {
    const set = (id, prop, val) => { try { gl.setPaintProperty(id, prop, val); } catch (e) { /* prop n/a */ } };
    const lay = (id, prop, val) => { try { gl.setLayoutProperty(id, prop, val); } catch (e) { /* n/a */ } };
    for (const l of gl.getStyle().layers) {
      const id = l.id, sl = l['source-layer'] || '', key = (id + ' ' + sl).toLowerCase();
      if (l.type === 'background') { set(id, 'background-color', P.background); continue; }

      if (l.type === 'fill' || l.type === 'fill-extrusion') {
        const prop = l.type === 'fill' ? 'fill-color' : 'fill-extrusion-color';
        if (sl === 'water' || /water|ocean|lake|river/.test(id)) set(id, prop, P.water);
        else if (sl === 'building' || /building/.test(id)) {
          set(id, prop, P.building);
          if (l.type === 'fill') set(id, 'fill-outline-color', P.buildingLine);
        } else if (sl === 'park' || /park|wood|forest|grass|garden|scrub|nature|golf|pitch|cemetery|meadow/.test(key)) {
          set(id, prop, P.green);
          if (l.type === 'fill') set(id, 'fill-opacity', P.greenOpacity);
        } else if (sl === 'landuse' || sl === 'landcover' || sl === 'aeroway') set(id, prop, P.urban);
        continue;
      }

      if (l.type === 'line') {
        if (sl === 'waterway' || /water|river|stream|canal/.test(id)) set(id, 'line-color', P.waterLine);
        else if (sl === 'boundary' || /boundary|admin/.test(id)) set(id, 'line-color', P.boundary);
        else if (/rail|transit/.test(id)) set(id, 'line-color', P.rail);
        else if (sl === 'transportation' || /road|highway|street|bridge|tunnel|path|motorway|trunk/.test(id)) {
          const casing = /casing|outline/.test(id);
          if (/motorway|trunk/.test(id)) set(id, 'line-color', casing ? P.motorwayCasing : P.motorway);
          else if (casing) set(id, 'line-color', P.casing);
          else if (/primary|secondary/.test(id)) set(id, 'line-color', P.major);
          else if (/service|track|path|pedestrian|footway|cycleway|steps/.test(id)) set(id, 'line-color', P.service);
          else set(id, 'line-color', P.minor);
        } else if (sl === 'building') set(id, 'line-color', P.buildingLine);
        continue;
      }

      if (l.type === 'symbol') {
        if (sl === 'housenumber') { lay(id, 'visibility', 'none'); continue; }
        const minor = sl === 'transportation_name' || sl === 'poi';
        const col = sl === 'water_name' || /water/.test(id) ? P.waterLabel
          : sl === 'poi' ? P.poi : minor ? P.labelMinor : P.label;
        set(id, 'text-color', col);
        set(id, 'text-halo-color', P.halo);
        set(id, 'text-halo-width', 1.2);
      }
    }
  }

  _teardown() {
    this._buildId = (this._buildId || 0) + 1;   // abandon any build still in flight
    this._building = false;
    this._stopTimers();
    if (this._ro) this._ro.disconnect();
    if (this._map) { try { this._map.remove(); } catch (e) { /* already gone */ } }
    this._map = null; this._tracks = []; this._cam = null; this._fitted = false; this._failed = false; this._built = false;
    this._listHtml = ''; this._seen = null;
    this._homeMarker = null; this._fellBack = false;
  }

  _markerHtml(p) {
    const id = 'flmhat-' + String(p.entity).replace(/[^a-z0-9]/gi, '');
    return '<div class="flm-wrap" style="--c:' + p.color + '">' +
      '<div class="flm-ping"></div>' +
      '<div class="flm-walker"><div class="flm-flip">' + ICONS.walk + '</div></div>' +
      '<div class="flm-avatar"><span>' + esc(p._initials) + '</span>' + ICONS.hat(id) + '</div>' +
      '<div class="flm-crew"></div>' +
      '<div class="flm-chip"></div>' +
      '<div class="flm-pill">' + esc(this._config.highlight_text) + '</div>' +
      '</div>';
  }

  _ensureOnMap(t) {
    if (t.onMap) return;
    const ML = window.maplibregl;
    // Upright (screen-facing) markers: no 3D skew. The vehicle is turned to the road's
    // direction as it appears on screen, recomputed whenever the car or camera moves.
    const opts = { rotationAlignment: 'viewport', pitchAlignment: 'viewport', subpixelPositioning: true };
    t.vmarker = new ML.Marker({ element: t.vmkEl, ...opts }).setLngLat([0, 0]).addTo(this._map);
    t.marker = new ML.Marker({ element: t.mkEl, ...opts }).setLngLat([0, 0]).addTo(this._map);
    t.el = {
      wrap: t.mkEl.querySelector('.flm-wrap'),
      veh: t.vmkEl.querySelector('.flm-vehicle'),
      flip: t.mkEl.querySelector('.flm-flip'),
      chip: t.mkEl.querySelector('.flm-chip'),
      crew: t.mkEl.querySelector('.flm-crew'),
    };
    t.onMap = true;
  }

  // On-screen angle (deg, clockwise from up) of travelling along t.headingCur from t.cur
  _screenAngle(t) {
    const m = this._map, h = toRad(t.headingCur), d = 30;
    const lat = t.cur[0], lng = t.cur[1];
    const ahead = [lng + (Math.sin(h) * d) / (111320 * Math.cos(toRad(lat))), lat + (Math.cos(h) * d) / 111320];
    const p0 = m.project([lng, lat]), p1 = m.project(ahead);
    const dx = p1.x - p0.x, dy = p1.y - p0.y;
    if (Math.abs(dx) + Math.abs(dy) < 0.01) return t.headingCur - m.getBearing();
    return toDeg(Math.atan2(dx, -dy));
  }

  _orient(t) {
    if (!t.cur || !t.el) return;
    const a = this._screenAngle(t);
    if (t.mode === 'car' || t.mode === 'bike') t.vmarker.setRotation(a);
    t.el.flip.classList.toggle('west', ((a % 360) + 360) % 360 > 180);
  }

  _place(t, pos) {
    const lnglat = ll2(pos);
    t.marker.setLngLat(lnglat);
    t.vmarker.setLngLat(lnglat);
  }

  /* ── Trails from HA history ─────────────────────────────────────────── */
  async _seedHistory() {
    const c = this._config;
    if (!c.hours_to_show) return;
    try {
      const res = await this._hass.callWS({
        type: 'history/history_during_period',
        start_time: new Date(Math.max(Date.now() - c.hours_to_show * 3600e3, this._clearedAt || 0)).toISOString(),
        entity_ids: c.people.map((p) => p.entity),
        minimal_response: false,
        no_attributes: false,
        significant_changes_only: false,
      });
      for (const t of this._tracks) {
        for (const r of res[t.p.entity] || []) {
          const a = r.a;
          if (!a || a.latitude == null || a.longitude == null) continue;
          const pt = [+a.latitude, +a.longitude, (r.lu || r.lc || 0) * 1000, 0];
          const last = t.pts[t.pts.length - 1];
          if (last && pt[2] - last[2] > c.max_gap_s * 1000 && distM(last, pt) > c.still_radius_m) t.pts.push(null, pt);
          else if (!last || distM(last, pt) > 15) t.pts.push(pt);
        }
        if (c.snap_to_roads && t.pts.length >= 2) this._routeHistory(t, t.pts.length);
      }
    } catch (e) {
      console.warn('glide-map-card: history seed failed', e);
    }
  }

  /* ── State handling ─────────────────────────────────────────────────── */
  _pos(s) {
    const a = s && s.attributes;
    if (!a || a.latitude == null || a.longitude == null) return null;
    return [+a.latitude, +a.longitude];
  }

  _onHass() {
    if (!this._map || this._building) return;
    const h = this._hass, c = this._config, now = Date.now();
    let changed = false, fixed = false;
    this._seen = this._seen || {};
    for (const p of c.people) {
      for (const id of [p.battery_entity, p.charging_entity, p.highlight_entity]) {
        if (id && h.states[id] !== this._seen[id]) { this._seen[id] = h.states[id]; changed = true; }
      }
    }

    for (const t of this._tracks) {
      const s = h.states[t.p.entity];
      if (s === t.state) continue;          // hass fires for every entity — skip unchanged
      changed = true;
      t.state = s;
      const pos = this._pos(s);
      if (!pos) continue;
      const key = pos[0].toFixed(6) + ',' + pos[1].toFixed(6);
      if (key !== t.key) { t.key = key; this._fix(t, s, pos, now); fixed = true; }
    }

    if (changed) this._refreshAll(now);
    if (fixed) { this._kick(); this._camera(now, true); }
  }

  // When the phone actually took this location (Life360 `last_seen`), else when HA stored it.
  _fixTime(s, now) {
    const a = (s && s.attributes) || {};
    const raw = a.last_seen || a.last_located || (s && s.last_updated);
    const ts = raw ? Date.parse(raw) : NaN;
    return Number.isFinite(ts) ? Math.min(ts, now - (this._skew || 0)) : now - (this._skew || 0);
  }

  // If this browser's clock runs ahead of Home Assistant's, fresh locations would look old.
  // Estimate that offset from the newest update HA has sent (checked once a minute).
  _updateSkew(now) {
    if (this._skewAt && now - this._skewAt < 60000) return;
    this._skewAt = now;
    let newest = 0;
    const S = this._hass.states;
    for (const id in S) { const ts = Date.parse(S[id].last_updated); if (ts > newest) newest = ts; }
    this._skew = newest ? Math.max(0, now - newest - 5000) : 0;
  }

  _fix(t, s, pos, now) {
    const c = this._config;
    this._ensureOnMap(t);
    this._updateSkew(now);
    const fixTs = this._fixTime(s, now);
    const age = now - (this._skew || 0) - fixTs;

    // First fix: place without animation, take heading from the history trail
    if (!t.cur) {
      t.cur = pos.slice(); t.from = pos; t.to = pos; t.lastFixAt = now; t.lastFixTs = fixTs;
      const last = t.pts[t.pts.length - 1];
      if (!last || distM(last, pos) > 15) t.pts.push([pos[0], pos[1], fixTs]);
      // Start "already moving" only when the newest location is fresh AND the last real move
      // (more than the stay-put radius) happened just before it. History that lags behind the
      // current state, trips from hours ago, or a stuck 'driving' flag never start in motion.
      const n = t.pts.length;
      if (n >= 2 && t.pts[n - 2] && t.pts[n - 1]) {
        const a = t.pts[n - 2], b = t.pts[n - 1];
        if (distM(a, b) > 15) t.heading = t.headingCur = bearing(a, b);
        const fresh = age < c.stop_after_s * 1000;
        const recentMove = distM(a, b) > c.still_radius_m && b[2] - a[2] < c.stop_after_s * 2000;
        if (fresh && recentMove) t.lastMoveAt = now - age;
      }
      if (!t.lastMoveAt) t.anchor = pos.slice();
      this._place(t, pos);
      this._drawTrail(t);
      return;
    }

    const acc = +s.attributes.gps_accuracy || 0;

    // Out of order: an older location re-sent after a newer one (Life360 does this) → ignore
    if (t.lastFixTs && fixTs < t.lastFixTs - 1000) return;
    const fixGap = t.lastFixTs ? (fixTs - t.lastFixTs) / 1000 : 0;
    t.lastFixTs = Math.max(t.lastFixTs || 0, fixTs);

    // Stopped, and this fix is too inaccurate to prove anything (cell-tower / Wi-Fi guess) → ignore
    if (t.anchor && acc > c.max_accuracy_m) { t.lastFixAt = now; return; }

    // An old location, or the first one after a long silence: move the marker there, but don't
    // treat it as a live drive (no vehicle, no follow camera, no straight trail across town).
    if (distM(t.to || t.cur, pos) > c.still_radius_m && (age > c.stale_fix_s * 1000 || fixGap > c.max_gap_s)) {
      t.anchor = pos.slice(); t.cand = pos.slice(); t.lastMoveAt = 0; t.tripVehicle = null; t.fastSince = null;
      t.realGlide = false; t.committed = false;
      t.from = t.cur.slice(); t.to = pos; t.t0 = now; t.lastFixAt = now;
      t.dur = distM(t.cur, pos) > 30000 ? 0 : 1500; t.anim = t.dur > 0;
      this._setPath(t, [t.from, pos], false);
      t.fixId = (t.fixId || 0) + 1;
      if (t.pts.length && t.pts[t.pts.length - 1] !== null) t.pts.push(null);   // break the trail here
      t.pts.push([pos[0], pos[1], fixTs, 0]);
      t.teleport = true;
      if (!t.anim) { t.cur = pos.slice(); this._place(t, pos); }
      this._drawTrail(t);
      return;
    }

    // Stopped somewhere: anything inside the bubble is GPS drift — keep the marker still,
    // no heading, no trail, no speed, no status change. Life360's 'driving' flag often stays
    // on for many minutes after arrival, so it does NOT override the bubble.
    if (t.anchor) {
      const bubble = Math.max(c.still_radius_m, Math.min(acc, 250));
      if (distM(t.anchor, pos) < bubble) { t.lastFixAt = now; return; }
    }
    if (t.anchor) {                                // really left the bubble
      t.cand = t.anchor;                           // so this first fix counts as movement
      t.anchor = null;
      t.to = t.cur.slice();                        // measure the first leg from where we sat
    }

    const gapS = Math.max(0.001, (now - t.lastFixAt) / 1000);
    const dist = distM(t.to, pos);
    const real = dist > Math.max(20, acc * 0.5);   // ignore GPS jitter

    const g = Math.min(gapS, c.max_anim_s * 2);
    t.gapEma = t.gapEma == null ? g : t.gapEma * 0.6 + g * 0.4;
    const fg = fixGap > 0 ? Math.min(fixGap, 600) : gapS;
    t.fixGapEma = t.fixGapEma == null ? fg : t.fixGapEma * 0.7 + fg * 0.3;
    const d0 = (t.diag = t.diag || { fixes: 0, ok: 0, fail: 0, direct: 0 });
    d0.fixes++;

    let dur;
    if (dist > 30000) dur = 0;                     // huge jump (phone was offline) → snap
    else if (!real) dur = 1200;                    // small correction
    else dur = clamp(t.gapEma, c.min_anim_s, c.max_anim_s) * 1000;

    // A trip only continues while fixes keep leaving a still_radius circle around the last
    // "settled" point. GPS bouncing around a parking spot never leaves it, so the trip ends
    // after stop_after_s even if Life360 keeps reporting driving/speed.
    const bubble = Math.max(c.still_radius_m, Math.min(acc, 250));
    if (!t.cand || distM(t.cand, pos) > bubble) { t.cand = pos.slice(); t.lastMoveAt = now; }

    if (real) {
      const fromPt = distM(t.cur, pos) > 10 ? t.cur : t.to;
      t.heading = bearing(fromPt, pos);
      const spdGap = fixGap > 1 ? fixGap : gapS;
      t.calcSpd = Math.min((dist / spdGap) * 3.6, 180);
      if (!t.committed) this._commitTraversed(t, now);   // trail = where the marker has been (on the road)
      const cutoff = now - c.hours_to_show * 3600e3;
      while (t.pts.length && (!t.pts[0] || t.pts[0][2] < cutoff)) t.pts.shift();
    }

    t.teleport = false;
    t.waiting = false;
    t.realGlide = real;
    t.committed = false;
    t.from = t.cur.slice();
    t.to = pos;
    t.t0 = now;
    t.dur = dur;
    t.anim = dur > 0;
    this._setPath(t, [t.from, pos], false);
    t.fixId = (t.fixId || 0) + 1;
    if (!t.anim) { t.cur = pos.slice(); this._place(t, pos); this._drawTrail(t); }
    else if (real && c.snap_to_roads && dist >= 50 && dist <= 25000) {
      // Live-rate updates close together are already accurate: join them directly.
      const gapForDense = fixGap > 0 ? fixGap : gapS;
      if (gapForDense <= c.dense_gap_s && dist <= c.dense_dist_m) d0.direct++;
      else {
        t.t0 = now + c.route_wait_ms;          // wait briefly so the glide can start on the road
        t.waiting = true;
        this._requestRoute(t, t.fixId, t.from, pos, t.mode === 'walk' ? 'foot' : 'car');
      }
    }
    t.lastFixAt = now;
  }

  /* ── Road snapping: glide and trail follow the road network between fixes ── */
  _setPath(t, path, routed) {
    const cum = [0];
    for (let i = 1; i < path.length; i++) cum.push(cum[i - 1] + distM(path[i - 1], path[i]));
    t.path = path; t.cum = cum; t.plen = cum[cum.length - 1]; t.pathRouted = routed; t.pathK = 0; t.segIdx = 1;
  }

  // Position at fraction k of the current glide, by distance along the path (constant speed)
  _pathPos(t, k) {
    const d = k * t.plen, cum = t.cum;
    let i = 1;
    while (i < cum.length - 1 && cum[i] < d) i++;
    const a = t.path[i - 1], b = t.path[i], seg = cum[i] - cum[i - 1];
    const f = seg > 0 ? clamp((d - cum[i - 1]) / seg, 0, 1) : 1;
    t.segIdx = i;
    return [lerp(a[0], b[0], f), lerp(a[1], b[1], f)];
  }

  // Path vertices already passed in the current glide (excluding its start)
  _traversed(t) {
    if (!t.path || t.path.length < 3) return [];
    const d = (t.pathK || 0) * t.plen, out = [];
    for (let i = 1; i < t.path.length - 1 && t.cum[i] <= d; i++) out.push(t.path[i]);
    return out;
  }

  _commitTraversed(t, now) {
    const flag = t.pathRouted ? 1 : 0;
    if (!t.pts.length && t.from) t.pts.push([t.from[0], t.from[1], now, 0]);   // trail restarts where this leg began
    if (!flag) t.resnapDirty = true;
    for (const v of this._traversed(t)) t.pts.push([v[0], v[1], now, flag]);
    t.pts.push([t.cur[0], t.cur[1], now, flag]);
  }

  // One shared, polite queue for the public routing server (≤ 1 request / second)
  // Live requests jump ahead of history requests; HTTP 429 (too many requests) backs off.
  _routeFetch(url, live) {
    return new Promise((resolve, reject) => {
      const q = (GlideMapCard._routeQ = GlideMapCard._routeQ || []);
      if (q.length > 16) {
        const drop = q.findIndex((j) => !j.live);
        if (!live || drop < 0) return reject(new Error('route queue full'));
        q.splice(drop, 1)[0].reject(new Error('route queue full'));
      }
      const job = { url, resolve, reject, live: !!live };
      if (live) { const i = q.findIndex((j) => !j.live); if (i < 0) q.push(job); else q.splice(i, 0, job); } else q.push(job);
      const pump = () => {
        if (GlideMapCard._routeBusy || !q.length) return;
        GlideMapCard._routeBusy = true;
        const j0 = q.shift();
        let wait = 1000;
        fetch(j0.url).then((r) => {
          if (r.status === 429) wait = 10000;
          return r.ok ? r.json() : Promise.reject(new Error('HTTP ' + r.status));
        })
          .then((j) => (j && j.code === 'Ok' && j.routes && j.routes[0] ? j0.resolve(j.routes[0]) : j0.reject(new Error('no route'))))
          .catch(j0.reject)
          .finally(() => setTimeout(() => { GlideMapCard._routeBusy = false; pump(); }, wait));
      };
      pump();
    });
  }

  _routeUrl(points, profile) {
    return this._config.router_url.replace('{profile}', profile) +
      points.map((p) => p[1].toFixed(6) + ',' + p[0].toFixed(6)).join(';') +
      '?overview=full&geometries=geojson&alternatives=false';
  }

  // Trails older than hours_to_show (or than a manual clear) go; optionally a finished trip's trail
  // goes trail_clear_after_stop_min minutes after the person stops.
  _pruneTrail(t, now) {
    const c = this._config;
    const cutoff = Math.max(now - c.hours_to_show * 3600e3, this._clearedAt || 0);
    let changed = false;
    while (t.pts.length && (!t.pts[0] || t.pts[0][2] < cutoff)) { t.pts.shift(); changed = true; }
    if (c.trail_clear_after_stop_min > 0) {
      if (t.mode && t.mode !== 'idle') t.idleSince = null;
      else {
        if (!t.idleSince) {
          let last = null;
          for (let i = t.pts.length - 1; i >= 0 && !last; i--) last = t.pts[i];
          t.idleSince = last ? last[2] : now;
        }
        if (t.pts.length && !t.anim && now - t.idleSince > c.trail_clear_after_stop_min * 60000) { t.pts = []; changed = true; }
      }
    }
    if (changed) this._drawTrail(t);
  }

  clearTrails() {
    const now = Date.now();
    this._clearedAt = now;
    lsSet('glide-trails-cleared', String(now));
    for (const t of this._tracks || []) { t.pts = []; t.resnapDirty = false; t.resnapSoon = 0; t.idleSince = null; }
    this._trailDirty = true;
    this._kick();
    const b = this.shadowRoot && this.shadowRoot.querySelector('button[data-a="clear"]');
    if (b) { b.classList.add('on'); setTimeout(() => b.classList.remove('on'), 900); }
  }

  // While someone travels, re-match the newest unmatched part of their trail to roads in one
  // request — the same thing a dashboard refresh does with the history — so live trails don't
  // cut corners or keep guessed lines until the next refresh. Runs every resnap_every_s while
  // moving, and once more as soon as they stop.
  _maybeResnap(t, now) {
    const c = this._config;
    if (!c.snap_to_roads || t.resnapPending || !t.pts.length) return;
    const stopped = !t.mode || t.mode === 'idle';
    const due = now - (t.resnapAt || 0) >= c.resnap_every_s * 1000 || (t.resnapSoon && now >= t.resnapSoon);
    if (!(stopped ? t.resnapDirty : due)) return;
    let i = t.pts.length - 1;
    while (i >= 0 && t.pts[i] && !t.pts[i][3]) i--;
    let run = t.pts.slice(i >= 0 && t.pts[i] ? i : i + 1);      // keep the last matched point as anchor
    if (run.length < 2) { if (stopped) t.resnapDirty = false; return; }
    let len = 0;
    for (let k = 1; k < run.length; k++) len += distM(run[k - 1], run[k]);
    if (len < 150) { if (stopped) t.resnapDirty = false; return; }
    let way = [run[0]];
    for (let k = 1; k < run.length; k++) if (distM(way[way.length - 1], run[k]) >= 40 || k === run.length - 1) way.push(run[k]);
    if (way.length > 40) { way = way.slice(-40); run = run.slice(run.indexOf(way[0])); }
    if (way.length < 2) return;
    t.resnapPending = true;
    t.resnapAt = now;
    t.resnapSoon = 0;
    t.resnapDirty = false;
    const ids = run.slice();
    this._routeAny(way, t.mode === 'walk' ? 'foot' : 'car', false).then((route) => {
      const s0 = t.pts.indexOf(ids[0]);
      if (s0 < 0 || ids.some((p, k) => t.pts[s0 + k] !== p)) return;   // trail changed meanwhile
      const g = route.geometry.coordinates, ta = ids[0][2], tb = ids[ids.length - 1][2];
      const road = g.map((q, k) => [q[1], q[0], ta + ((tb - ta) * k) / Math.max(1, g.length - 1), 1]);
      t.pts.splice(s0, ids.length, ...road);
      const d = (t.diag = t.diag || { fixes: 0, ok: 0, fail: 0, direct: 0 });
      d.resnap = (d.resnap || 0) + 1;
      this._drawTrail(t);
    }).catch(() => {}).finally(() => { t.resnapPending = false; });
  }

  // Route through points; if the car route is a long detour (one-way streets), ask again with the
  // walking profile, which ignores one-way rules: right for drawing where someone has been.
  _routeAny(points, profile, live) {
    return this._routeFetch(this._routeUrl(points, profile), live).then((route) => {
      if (this._legsOk(route, points)) return route;
      if (profile !== 'car') throw new Error('detour');
      return this._routeFetch(this._routeUrl(points, 'foot'), live).then((r2) => {
        if (this._legsOk(r2, points)) return r2;
        throw new Error('detour');
      });
    });
  }

  // Reject routes that wander (GPS jump, wrong side of a divided road → huge U-turn loop)
  _legsOk(route, points) {
    const legs = route.legs || [];
    if (legs.length !== points.length - 1) return false;
    return legs.every((l, i) => l.distance <= 2.5 * distM(points[i], points[i + 1]) + 300);
  }

  _requestRoute(t, fixId, from, to, profile) {
    const d = (t.diag = t.diag || { fixes: 0, ok: 0, fail: 0, direct: 0 });
    const release = () => {                      // start a held glide now
      if (t.fixId === fixId && t.waiting) { t.waiting = false; t.t0 = Math.min(t.t0, Date.now()); this._kick(); }
    };
    this._routeAny([from, to], profile, true).then((route) => {
      if (t.fixId !== fixId || !t.anim) return;
      const k = t.dur ? (Date.now() - t.t0) / t.dur : 1;
      if (k > 0.5) { d.fail++; d.lastErr = 'late'; t.resnapSoon = Date.now() + 2000; release(); return; }
      const road = route.geometry.coordinates.map((c) => [c[1], c[0]]);
      // End on the road when the GPS point is just beside it (no little spur off the road)
      const end = distM(road[road.length - 1], to) <= 30 ? [] : [to];
      this._setPath(t, [from, ...road, ...end], true);
      d.ok++;
      release();
    }).catch((e) => {
      d.fail++; d.lastErr = String(e.message || e).slice(0, 24);
      t.resnapSoon = Date.now() + 4000;          // try again soon as part of the trail re-match
      release();
      if (!/queue full/.test(e.message)) console.debug('glide-map-card: route', e.message);
    });
  }

  // Re-draw the history trail along roads (moving parts only), a chunk of waypoints per request
  async _routeHistory(t, seedCount) {
    const startedAt = Date.now();
    const all = t.pts.slice(0, seedCount);
    const cut = all.lastIndexOf(null);                 // only route the part after the last break
    const head = cut >= 0 ? all.slice(0, cut + 1) : [];
    const raw = cut >= 0 ? all.slice(cut + 1) : all;
    if (raw.length < 2) return;
    const way = [raw[0]];
    for (let i = 1; i < raw.length; i++) {
      if (distM(way[way.length - 1], raw[i]) >= this._config.still_radius_m || i === raw.length - 1) way.push(raw[i]);
    }
    if (way.length < 2) return;
    const out = [way[0].slice(0, 3).concat(0)];
    for (let s0 = 0, n = 0; s0 < way.length - 1; s0 += 39, n++) {
      const chunk = way.slice(s0, s0 + 40);
      if (n >= 6) { chunk.slice(1).forEach((p) => out.push([p[0], p[1], p[2], 0])); continue; }   // cap the requests
      let ok = false;
      try {
        const route = await this._routeAny(chunk, 'car', false).catch(() => null);
        if (route) {
          const g = route.geometry.coordinates, ta = chunk[0][2], tb = chunk[chunk.length - 1][2];
          g.forEach((c, i) => out.push([c[1], c[0], ta + ((tb - ta) * i) / Math.max(1, g.length - 1), 1]));
          ok = true;
        }
      } catch (e) { /* keep straight */ }
      if (!ok) chunk.slice(1).forEach((p) => out.push([p[0], p[1], p[2], 0]));
      if (!this._map) return;
    }
    if ((this._clearedAt || 0) > startedAt) return;   // trails were cleared meanwhile
    t.pts = head.concat(out, t.pts.slice(seedCount));
    this._drawTrail(t);
  }

  _speed(t, now) {
    const a = (t.state && t.state.attributes) || {};
    if (t.anchor) return 0;
    const c = this._config;
    const attr = t.p.speed_attribute || c.speed_attribute;
    if (attr) {
      const v = parseFloat(a[attr]);
      const k = { kmh: 1, ms: 3.6, mph: 1.609344 }[t.p.speed_unit || c.speed_unit] || 1;
      if (Number.isFinite(v) && v >= 0) return v * k;   // 0 = the tracker says it is standing still
    }
    return now - t.lastMoveAt < c.stop_after_s * 1000 ? t.calcSpd : 0;
  }

  _mode(t, now, spd) {
    const c = this._config;
    const a = (t.state && t.state.attributes) || {};
    const driving = a.driving === true;
    if (t.anchor) return 'idle';

    // Moving = the marker actually changed place recently. Speed / 'driving' attributes alone
    // never start or extend a trip forever (both lag behind reality in Life360).
    const sinceMove = now - t.lastMoveAt;
    const window_ = (driving ? Math.max(c.stop_after_s, c.driving_grace_s) : c.stop_after_s) * 1000;
    let moving = t.anim || sinceMove < window_;
    if (t.state && t.state.state === 'home' && sinceMove > c.stop_after_s * 1000) moving = false;

    const fast = moving && (driving || spd > c.walk_max_kmh);
    if (fast) t.lastFastAt = now;
    if (!moving) {
      if (!t.anim && t.to) t.anchor = (t.cand || t.to).slice();   // drop a bubble where they settled
      t.tripVehicle = null;                                        // journey over
      t.fastSince = null;
      return 'idle';
    }

    // What the speed says right now
    let m = 'walk';
    if (fast) m = t.p.vehicle === 'car' || t.p.vehicle === 'bike' ? t.p.vehicle : spd > c.bike_max_kmh ? 'car' : 'bike';

    // Once a vehicle is confirmed (Life360 'driving', or vehicle speed for 20 s), it stays for the
    // whole journey — traffic crawls and signals never turn it back into a walker. A car is never
    // downgraded to a bike; a bike can still be upgraded to a car.
    t.fastSince = fast ? (t.fastSince || now) : null;
    const confirmed = fast && (driving || now - t.fastSince >= 20000);
    const rank = { walk: 0, bike: 1, car: 2 };
    if (confirmed && rank[m] > rank[t.tripVehicle || 'walk']) t.tripVehicle = m;
    if (t.tripVehicle && rank[t.tripVehicle] > rank[m]) m = t.tripVehicle;
    return m;
  }

  _refreshAll(now) {
    if (!this._tracks || !this._map) return;
    const c = this._config;

    // Modes first, so we know who is idle and can fan out co-located people
    for (const t of this._tracks) {
      if (t.el) t._spd = this._speed(t, now), t._mode = this._mode(t, now, t._spd);
    }
    this._offsets = this._fanOut();
    this._groupTravellers();

    for (const t of this._tracks) {
      if (!t.el) continue;
      const p = t.p;
      const spd = t._spd;
      const mode = t._mode;
      t.mode = mode;
      // What this marker shows: a group leader shows the group's vehicle, speed and crew
      const g = t.group;
      const merged = !!(g && g.leader !== t);
      const shown = g ? g.mode : mode;
      const shownSpd = g ? g.speed : spd;
      if (shown !== t.vehShown && (shown === 'car' || shown === 'bike')) {
        t.el.veh.innerHTML = ICONS[shown](p.color);
        t.vehShown = shown;
      }
      const crew = g && !merged ? g.members.filter((m) => m !== t) : [];
      const crewKey = crew.map((m) => m.p.entity).join(',');
      if (crewKey !== t.crewKey) {
        t.crewKey = crewKey;
        t.el.crew.innerHTML = crew.map((m) => '<i style="--cc:' + esc(m.p.color) + '">' + esc(m.p._initials) + '</i>').join('');
      }
      t.mkEl.classList.toggle('merged', merged);
      t.vmkEl.classList.toggle('merged', merged);

      const bday = this._highlighted(p);
      const home = t.state && t.state.state === 'home';

      t.el.wrap.className = 'flm-wrap ' + shown +
        (shown !== 'idle' ? ' moving' : '') + (home ? ' home' : '') + (bday ? ' bday' : '') +
        (this._cam && this._cam.focus === p.entity ? ' focused' : '');
      t.vmkEl.className = 'flm-vmk ' + shown + (merged ? ' merged' : '');
      if (merged) t.mkEl.classList.add('merged');
      t.el.chip.textContent = shown === 'walk' ? 'Walking' : this._fmtSpeed(shownSpd);
      this._orient(t);

      const off = this._offsets && this._offsets.get(t);
      t.el.wrap.style.translate = off ? off[0] + 'px ' + off[1] + 'px' : '';

      const z = bday ? 30 : mode !== 'idle' ? 20 : 10;
      if (z !== t.zOff) { t.zOff = z; t.mkEl.style.zIndex = z; t.vmkEl.style.zIndex = z - 5; }

      this._wantPlace(t, now);
      this._maybeResnap(t, now);
      this._pruneTrail(t, now);
    }
    this._renderList(now);
    this._camera(now, false);
    this._liveRequest(now, false);
    this._renderDebug(now);
  }

  _highlighted(p) {
    const h = p.highlight_entity && this._hass.states[p.highlight_entity];
    return !!h && TRUTHY.includes(String(h.state).toLowerCase());
  }

  _imperial() {
    const u = this._hass && this._hass.config && this._hass.config.unit_system;
    return !!(u && u.length === 'mi');
  }

  _fmtSpeed(kmh) {
    return this._imperial() ? Math.round(kmh / 1.609344) + ' mph' : Math.round(kmh) + ' km/h';
  }

  /* ── People list (replaces a separate tile card) ────────────────────── */
  _battery(p, st) {
    const S = this._hass.states;
    let lvl = NaN, charging = false;
    if (p.battery_entity && S[p.battery_entity]) lvl = parseFloat(S[p.battery_entity].state);
    const a = (st && st.attributes) || {};
    if (!Number.isFinite(lvl)) lvl = parseFloat(a.battery_level != null ? a.battery_level : a.battery);
    if (p.charging_entity && S[p.charging_entity]) charging = TRUTHY.concat(['charging', 'full']).includes(String(S[p.charging_entity].state).toLowerCase());
    else charging = a.battery_charging === true || a.charging === true;
    return { lvl: Number.isFinite(lvl) ? Math.round(lvl) : null, charging };
  }

  _ago(st, now) {
    const ts = st && (st.last_updated || st.last_changed);
    if (!ts) return '';
    const d = Math.max(0, Math.floor((now - new Date(ts).getTime()) / 1000));
    return d < 60 ? d + 's' : d < 3600 ? Math.floor(d / 60) + 'm' : d < 86400 ? Math.floor(d / 3600) + 'h' : Math.floor(d / 86400) + 'd';
  }

  _renderList(now) {
    const c = this._config;
    const list = c.show_list && this.shadowRoot && this.shadowRoot.querySelector('.gl-list');
    if (!list || !this._tracks) return;
    const S = this._hass.states;
    const focus = this._cam && this._cam.focus;
    let home = 0, onTheMove = 0, rows = '';
    for (const t of this._tracks) {
      const p = t.p, st = S[p.entity];
      const isHome = !!st && st.state === 'home';
      if (isHome) home++;
      const mode = t.mode || 'idle', moving = mode !== 'idle';
      if (moving) onTheMove++;
      const bday = this._highlighted(p);
      const zone = !st ? 'Unknown' : isHome ? 'Home'
        : st.state === 'not_home' ? 'Away' : st.state === 'unavailable' || st.state === 'unknown' ? 'No location'
        : st.state.replace(/_/g, ' ');
      const status = moving ? (mode === 'walk' ? 'Walking' : this._fmtSpeed(t._spd || 0)) : zone;
      const icon = isHome ? '\u2302' : moving ? '\u2197' : '\u25ce';
      const place = isHome ? '' : this._placeLabel(t) || (st && st.attributes.address ? String(st.attributes.address).split(',').slice(0, 2).join(',') : '');
      const bat = this._battery(p, st);
      const bCol = bat.charging ? '#4ade80' : bat.lvl > 50 ? '#4ade80' : bat.lvl > 20 ? '#f59e0b' : '#ef4444';
      const batHtml = bat.lvl == null ? '' :
        '<span class="gl-bat" style="color:' + bCol + '">' + (bat.charging ? '\u26a1' : '') +
        '<svg width="16" height="9" viewBox="0 0 16 9"><rect x=".5" y=".5" width="13" height="8" rx="1.5" fill="none" stroke="' + bCol + '"/>' +
        '<rect x="2" y="2" width="' + Math.round((bat.lvl / 100) * 9) + '" height="5" rx=".5" fill="' + bCol + '"/>' +
        '<path d="M14 3v3a1 1 0 0 0 0-3z" fill="' + bCol + '"/></svg>' + bat.lvl + '%</span>';
      rows +=
        '<div class="gl-row' + (isHome ? ' home' : moving ? ' moving' : '') + (bday ? ' bday' : '') + '" style="--c:' + esc(p.color) + '" data-more="' + esc(p.entity) + '">' +
          '<div class="gl-av' + (focus === p.entity ? ' focused' : '') + '" data-focus="' + esc(p.entity) + '" title="Follow ' + esc(p._name) + ' on the map">' +
            (moving ? '<i class="gl-ping"></i>' : '') + (bday ? ICONS.hat('glh-' + esc(p.entity).replace(/[^a-z0-9]/gi, '')).replace('flm-hat', 'gl-hat') : '') +
            '<div class="gl-ring"><span>' + esc(p._initials) + '</span></div>' +
          '</div>' +
          '<div class="gl-info">' +
            '<div class="gl-l1"><span class="gl-name">' + esc(p._name) + '</span>' +
              (bday ? '<span class="gl-pill">' + esc(c.highlight_text) + '</span>' : '<span class="gl-ago">' + this._ago(st, now) + '</span>') + '</div>' +
            '<div class="gl-l2"><span class="gl-status">' + icon + ' ' + esc(status) + '</span>' + batHtml + '</div>' +
            '<div class="gl-l3">' + (place ? '<svg width="8" height="9" viewBox="0 0 24 28"><path d="M12 1C6.5 1 2 5.3 2 10.7 2 18 12 27 12 27s10-9 10-16.3C22 5.3 17.5 1 12 1zm0 13.5a3.8 3.8 0 1 1 0-7.6 3.8 3.8 0 0 1 0 7.6z" fill="currentColor"/></svg>' : '') +
              '<span>' + esc(place) + '</span></div>' +
          '</div>' +
        '</div>';
    }
    const all = home === this._tracks.length;
    const html =
      '<div class="gl-head"><div class="gl-title"><i class="gl-dot"></i>' + esc(c.title) + '</div><div class="gl-chips">' +
        (onTheMove ? '<span class="gl-chip move">\u2197 ' + onTheMove + ' on the move</span>' : '') +
        '<span class="gl-chip' + (all ? ' ok' : '') + '">' + (all ? '\u2713 All home' : home + ' home \u00b7 ' + (this._tracks.length - home) + ' away') + '</span>' +
      '</div></div>' +
      '<div class="gl-grid" style="grid-template-columns:repeat(' + Math.max(1, Math.min(4, +c.list_columns || 2)) + ',minmax(0,1fr))">' + rows + '</div>';
    if (html !== this._listHtml) { this._listHtml = html; list.innerHTML = html; }
  }

  // People moving close together → one group, shown as a single icon (with hysteresis so the
  // group doesn't flicker apart at a signal). Leader = member in the "biggest" vehicle.
  _groupTravellers() {
    const c = this._config;
    const rank = { walk: 0, bike: 1, car: 2 };
    const movers = this._tracks.filter((t) => t.el && t.cur && t._mode && t._mode !== 'idle');
    const prev = new Map(this._tracks.map((t) => [t, t.group]));
    this._tracks.forEach((t) => { t.group = null; });
    const parent = new Map(movers.map((t) => [t, t]));
    const find = (x) => (parent.get(x) === x ? x : find(parent.get(x)));
    for (let i = 0; i < movers.length; i++) {
      for (let j = i + 1; j < movers.length; j++) {
        const a = movers[i], b = movers[j];
        const was = prev.get(a) && prev.get(a) === prev.get(b);
        if (distM(a.cur, b.cur) < (was ? c.apart_m : c.together_m)) parent.set(find(a), find(b));
      }
    }
    const groups = new Map();
    movers.forEach((t) => {
      const r = find(t);
      if (!groups.has(r)) groups.set(r, []);
      groups.get(r).push(t);
    });
    for (const members of groups.values()) {
      if (members.length < 2) continue;
      const mode = members.reduce((m, t) => (rank[t._mode] > rank[m] ? t._mode : m), 'walk');
      const old = prev.get(members[0]);
      let leader = old && members.includes(old.leader) && old.leader._mode === mode ? old.leader : null;
      if (!leader) leader = members.find((t) => t._mode === mode);
      const speed = members.reduce((s, t) => s + (t._spd || 0), 0) / members.length;
      const g = { members, leader, mode, speed };
      members.forEach((t) => { t.group = g; });
    }
  }

  // Idle people within cluster_m of each other → spread on a small ring (px)
  _fanOut() {
    const out = new Map();
    const idle = this._tracks.filter((t) => t.el && t.cur && !t.anim && t._mode === 'idle');
    const used = new Set();
    for (const a of idle) {
      if (used.has(a)) continue;
      const group = idle.filter((b) => !used.has(b) && distM(a.cur, b.cur) < this._config.cluster_m);
      group.forEach((g) => used.add(g));
      if (group.length < 2) continue;
      const r = group.length === 2 ? 17 : 22;
      group.forEach((g, i) => {
        const ang = (-90 + (360 / group.length) * i) * Math.PI / 180;
        out.set(g, [Math.round(Math.cos(ang) * r), Math.round(Math.sin(ang) * r)]);
      });
    }
    return out;
  }

  /* ── Road / landmark names (reverse geocoding, throttled & cached) ──── */
  _placeLabel(t) {
    const g = t.geo;
    if (!g) return '';
    if (t.mode && t.mode !== 'idle') return g.road ? 'on ' + g.road : (g.area || '');
    if (g.landmark) return g.landmark + (g.road ? ' \u00b7 ' + g.road : g.area ? ' \u00b7 ' + g.area : '');
    return [g.road, g.area].filter(Boolean).join(', ');
  }

  _wantPlace(t, now) {
    const c = this._config;
    if (c.geocoder === 'none' || !t.cur || !t.state) return;
    if (t.state.state === 'home') return;
    const moving = t.mode && t.mode !== 'idle';
    const at = t.anchor || t.to || t.cur;
    const minMove = moving ? 120 : 30, minGap = moving ? 12000 : 3000;
    if (t.geoAt && distM(t.geoAt, at) < minMove) return;
    if (now - (t.geoTs || 0) < minGap) return;
    if (t.geoPending) return;
    t.geoPending = true;
    t.geoTs = now;
    this._geoQueue = this._geoQueue || [];
    this._geoQueue.push({ t, at: at.slice() });
    this._pumpGeo();
  }

  _pumpGeo() {
    if (this._geoBusy || !this._geoQueue || !this._geoQueue.length) return;
    this._geoBusy = true;
    const { t, at } = this._geoQueue.shift();
    const done = () => { t.geoPending = false; setTimeout(() => { this._geoBusy = false; this._pumpGeo(); }, 1100); };
    const key = at[0].toFixed(4) + ',' + at[1].toFixed(4);
    GlideMapCard._geoCache = GlideMapCard._geoCache || new Map();
    const cached = GlideMapCard._geoCache.get(key);
    if (cached) { this._setGeo(t, at, cached); t.geoPending = false; this._geoBusy = false; this._pumpGeo(); return; }
    const url = this._config.geocoder_url + '&lat=' + at[0].toFixed(6) + '&lon=' + at[1].toFixed(6);
    fetch(url, { headers: { Accept: 'application/json' } })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('HTTP ' + r.status))))
      .then((j) => {
        const g = this._parseGeo(j);
        const cache = GlideMapCard._geoCache;
        cache.set(key, g);
        if (cache.size > 400) cache.delete(cache.keys().next().value);
        this._setGeo(t, at, g);
      })
      .catch((e) => { console.warn('glide-map-card: reverse geocode failed', e); t.geoTs = Date.now() + 60000; })
      .finally(done);
  }

  _parseGeo(j) {
    const a = (j && j.address) || {};
    const road = a.road || a.pedestrian || a.footway || a.residential || a.path || a.cycleway || '';
    const area = a.neighbourhood || a.suburb || a.quarter || a.city_district || a.hamlet || a.village || a.town || a.city || '';
    const nm = (j && ((j.namedetails && (j.namedetails['name:en'] || j.namedetails.name)) || j.name)) || '';
    const landmark = nm && nm !== road && j.category !== 'highway' && j.category !== 'place' ? nm : '';
    return { road, area, landmark };
  }

  _setGeo(t, at, g) {
    t.geo = g;
    t.geoAt = at;
    this._renderList(Date.now());
  }

  /* ── Animation loop (only runs while something is moving) ───────────── */
  _kick() {
    if (!this._raf && this._map) this._raf = requestAnimationFrame(this._tick);
  }

  _tick = () => {
    this._raf = null;
    if (!this._map) return;
    const now = Date.now();
    let more = false;

    for (const t of this._tracks) {
      if (!t.cur || !t.onMap) continue;
      if (t.anim) {
        const k = t.dur ? clamp((now - t.t0) / t.dur, 0, 1) : 1;
        if (t.path) {
          t.pathK = k;
          t.cur = this._pathPos(t, k);
          if (t.pathRouted) {
            const a = t.path[t.segIdx - 1], b = t.path[t.segIdx];
            if (distM(a, b) > 5) t.heading = bearing(a, b);   // turn with the road
          }
        } else t.cur = [lerp(t.from[0], t.to[0], k), lerp(t.from[1], t.to[1], k)];
        if (k >= 1) {
          t.anim = false; this._needRefresh = true;
          if (t.realGlide && !t.committed) { this._commitTraversed(t, now); t.committed = true; }
        } else more = true;
        this._place(t, t.cur);
        this._trailDirty = true;
      }
      const d = ((t.heading - t.headingCur + 540) % 360) - 180;
      if (Math.abs(d) > 0.5) { t.headingCur = (t.headingCur + d * 0.15 + 360) % 360; more = true; }
      else t.headingCur = t.heading;
      if (t.mode !== 'idle') this._orient(t);
    }
    if (this._trailDirty && now - (this._trailAt || 0) > 250) { this._drawTrails(); this._trailAt = now; }
    else if (this._trailDirty) more = true;
    if (this._needRefresh) { this._needRefresh = false; this._refreshAll(now); }
    if (this._cam && (this._cam.mode === 'follow' || this._cam.mode === 'focus')) {
      if (this._followFrame(now)) more = true;
    }
    if (more) this._raf = requestAnimationFrame(this._tick);
  };

  _drawTrail() { this._trailDirty = true; this._kick(); }

  _drawTrails() {
    const src = this._map && this._map.getSource('flm-trails');
    if (!src || !this._config.hours_to_show) { this._trailDirty = false; return; }
    const features = [];
    for (const t of this._tracks) {
      const flag = t.pathRouted ? 1 : 0;
      // Split the trail at breaks (null) left by jumps after a long silence
      const runs = [[]];
      t.pts.forEach((p) => { if (p) runs[runs.length - 1].push([p[1], p[0], p[3] ? 1 : 0]); else runs.push([]); });
      const tail = runs[runs.length - 1];
      if (t.anim && !t.teleport) this._traversed(t).forEach((v) => tail.push([v[1], v[0], flag]));
      if (t.cur && !(t.anim && t.teleport)) tail.push([t.cur[1], t.cur[0], t.anim ? flag : 0]);
      for (const run of runs) {
        for (const piece of this._trailPieces(run)) {
          const coords = piece.gap ? piece.pts.map((p) => [p[0], p[1]]) : this._smoothLine(piece.pts);
          if (coords.length >= 2) {
            features.push({ type: 'Feature', properties: { color: t.p.color, gap: piece.gap },
              geometry: { type: 'LineString', coordinates: coords } });
          }
        }
      }
    }
    src.setData({ type: 'FeatureCollection', features });
    this._trailDirty = false;
  }

  // Split a run into solid pieces (road-matched, or GPS points close together) and dashed
  // "gap" pieces: a long straight jump nobody knows the real path of. Never smooth a gap into
  // a curve: that is what drew trails through buildings.
  _trailPieces(run) {
    const out = [];
    if (run.length < 2) return out;
    let cur = [run[0]];
    for (let i = 1; i < run.length; i++) {
      const p = run[i - 1], q = run[i];
      const isGap = !q[2] && distM([p[1], p[0]], [q[1], q[0]]) > this._config.gap_m;
      if (isGap) {
        if (cur.length >= 2) out.push({ gap: false, pts: cur });
        out.push({ gap: true, pts: [p, q] });
        cur = [q];
      } else cur.push(q);
    }
    if (cur.length >= 2) out.push({ gap: false, pts: cur });
    return out;
  }

  // coords: [lng, lat, onRoad]. Drop GPS zig-zag (< 15 m) and round corners (Chaikin) on the
  // straight-line parts only; road-snapped segments keep their exact road geometry.
  _smoothLine(c) {
    const xy = (p) => [p[0], p[1]];
    if (c.length < 3) return c.map(xy);
    const pts = [c[0]];
    for (let i = 1; i < c.length - 1; i++) {
      const a = pts[pts.length - 1], b = c[i];
      if (b[2] || distM([a[1], a[0]], [b[1], b[0]]) >= 15) pts.push(b);
    }
    pts.push(c[c.length - 1]);
    let out = pts;
    for (let k = 0; k < (this._config.trail_smoothing || 0) && out.length >= 3; k++) {
      const nx = [out[0]];
      for (let i = 0; i < out.length - 1; i++) {
        const p = out[i], q = out[i + 1];
        if (q[2]) {                              // on the road: keep exact
          if (nx[nx.length - 1] !== p) nx.push(p);
          nx.push(q);
          continue;
        }
        nx.push([0.75 * p[0] + 0.25 * q[0], 0.75 * p[1] + 0.25 * q[1], 0]);
        nx.push([0.25 * p[0] + 0.75 * q[0], 0.25 * p[1] + 0.75 * q[1], 0]);
      }
      if (nx[nx.length - 1] !== out[out.length - 1]) nx.push(out[out.length - 1]);
      out = nx;
    }
    return out.map(xy);
  }

  /* ── Camera: follow movers, periodic overview, fit-all when everyone is still ── */
  _movers() {
    return this._tracks.filter((t) => t.cur && t.el && t.mode && t.mode !== 'idle');
  }

  _camBusy(now) { return now < ((this._cam && this._cam.busyUntil) || 0); }
  _userPaused(now) { return now - (this._userAt || 0) < this._config.refit_idle_s * 1000; }
  _pitchFollow() { return this._is3d ? this._config.pitch : 0; }
  _pitchAll() { return this._is3d ? this._config.overview_pitch : 0; }
  _offset() { return [0, -this._config.overlap / 2]; }

  // Centre of the visible (un-overlapped) part of the map, in container px
  _viewCentre() {
    const cv = this._map.getContainer();
    return { x: cv.clientWidth / 2, y: (cv.clientHeight - this._config.overlap) / 2 };
  }

  // Are all these [lat,lng] points comfortably inside the visible part of the map?
  _allVisible(pts, marginPx) {
    const cv = this._map.getContainer();
    const W = cv.clientWidth, H = cv.clientHeight - this._config.overlap;
    return pts.every((p) => {
      const q = this._map.project(ll2(p));
      return q.x > marginPx && q.x < W - marginPx && q.y > marginPx && q.y < H - marginPx;
    });
  }

  _maybeFit(force) {
    const map = this._map;
    if (!map || !map.getContainer().clientWidth) return;
    if (!force && this._userPaused(Date.now())) return;
    const pts = this._tracks.filter((t) => t.to).map((t) => t.to);
    if (!pts.length) return;
    if (force || !this._allVisible(pts, 30)) this._fitAll(!force);
  }

  _camera(now, onFix) {
    const c = this._config, map = this._map;
    if (!map || !this._fitted || !map.getContainer().clientWidth) return;
    this._cam = this._cam || { mode: 'all', busyUntil: 0, lastOverview: 0, until: 0, focus: null };
    const cam = this._cam;
    if (this._userPaused(now)) return;

    // Someone picked from the tile list → stay on them until cleared
    if (cam.focus) {
      const ft = this._tracks.find((t) => t.p.entity === cam.focus);
      if (ft && ft.cur) {
        if (cam.mode !== 'focus') {
          cam.mode = 'focus';
          this._flyToMovers([ft], ft.mode === 'idle' ? c.follow_zoom + 1 : undefined);
        }
        this._kick();
        return;
      }
      cam.focus = null;
    }

    const movers = c.follow && this._view === 'follow' ? this._movers() : [];
    if (!movers.length) {
      if (cam.mode !== 'all') { cam.mode = 'all'; this._fitAll(true); }
      else if (onFix) this._maybeFit(false);
      return;
    }
    if (cam.mode === 'all' || cam.mode === 'reset') {
      cam.mode = 'follow'; cam.lastOverview = now;
      this._flyToMovers(movers);
      return;
    }
    if (cam.mode === 'follow' && now - cam.lastOverview > c.overview_every_s * 1000) {
      cam.mode = 'overview'; cam.until = now + c.overview_hold_s * 1000;
      this._fitAll(true);
      clearTimeout(this._camTimer);
      this._camTimer = setTimeout(() => this._camera(Date.now(), false), c.overview_hold_s * 1000 + 50);
      return;
    }
    if (cam.mode === 'overview') {
      if (now < cam.until) return;
      cam.mode = 'follow'; cam.lastOverview = now;
      this._flyToMovers(movers);
      return;
    }
    // Following several people: re-frame if someone drifts out of view
    if (onFix && movers.length > 1 && !this._camBusy(now) && !this._allVisible(movers.map((t) => t.cur), 30)) {
      this._flyToMovers(movers);
    }
    this._kick();
  }

  _followZoom(movers) {
    const c = this._config;
    return movers.length === 1 && movers[0].mode === 'walk' ? c.follow_zoom + 1 : c.follow_zoom;
  }

  // Heading-up only for a single vehicle in 3D
  _followBearing(movers) {
    if (!this._is3d || !this._config.follow_heading || movers.length !== 1) return 0;
    const t = movers[0];
    return t.mode === 'car' || t.mode === 'bike' ? t.headingCur : this._map.getBearing();
  }

  _flyToMovers(movers, zoomOverride) {
    const map = this._map, c = this._config;
    const zoom = zoomOverride || this._followZoom(movers);
    this._cam.busyUntil = Date.now() + 1700;
    if (movers.length === 1) {
      map.flyTo({ center: ll2(movers[0].cur), zoom, pitch: this._pitchFollow(), bearing: this._followBearing(movers),
        offset: this._offset(), duration: 1500, essential: true });
    } else {
      const b = new window.maplibregl.LngLatBounds();
      movers.forEach((t) => b.extend(ll2(t.cur)));
      map.fitBounds(b, { padding: { top: 60, left: 60, right: 60, bottom: 60 + c.overlap },
        maxZoom: zoom, bearing: 0, pitch: this._pitchFollow(), duration: 1500, essential: true });
    }
    this._kick();
  }

  _fitAll(animate) {
    const c = this._config, map = this._map;
    const pts = this._tracks.filter((t) => t.to).map((t) => t.to);
    if (!pts.length) return;
    const dur = animate ? 1500 : 0;
    if (this._cam) this._cam.busyUntil = Date.now() + (animate ? 1700 : 0);
    if (pts.length === 1) {
      map.easeTo({ center: ll2(pts[0]), zoom: c.default_zoom, pitch: this._pitchAll(), bearing: 0,
        offset: this._offset(), duration: dur, essential: true });
      return;
    }
    const b = new window.maplibregl.LngLatBounds();
    pts.forEach((p) => b.extend(ll2(p)));
    map.fitBounds(b, { padding: { top: 50, left: 50, right: 50, bottom: 50 + c.overlap },
      maxZoom: c.max_fit_zoom, bearing: 0, pitch: this._pitchAll(), duration: dur, essential: true });
  }

  // Every frame while following: keep the mover(s) in the visible centre, turn heading-up
  // Returns true while it still needs frames
  _followFrame(now) {
    const map = this._map;
    if (this._userPaused(now)) return false;
    if (this._camBusy(now) || map.isMoving()) return true;
    const cam = this._cam;
    const movers = cam.mode === 'focus'
      ? this._tracks.filter((t) => t.p.entity === cam.focus && t.cur)
      : this._movers();
    if (!movers.length) return false;
    let lat = 0, lng = 0;
    movers.forEach((t) => { lat += t.cur[0]; lng += t.cur[1]; });
    const target = map.project([lng / movers.length, lat / movers.length]);
    const vc = this._viewCentre();
    const dx = target.x - vc.x, dy = target.y - vc.y;

    const b0 = map.getBearing();
    const bt = this._followBearing(movers);
    const db = ((bt - b0 + 540) % 360) - 180;
    const turn = Math.abs(db) > 0.3;
    if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5 && !turn) return false;

    const k = Math.abs(dx) + Math.abs(dy) > 40 ? 0.12 : 1;   // ease in big offsets, lock when close
    const cv = map.getContainer();
    const centre = map.unproject([cv.clientWidth / 2 + dx * k, cv.clientHeight / 2 + dy * k]);
    map.jumpTo({ center: centre, bearing: turn ? b0 + db * 0.05 : b0 });
    return true;
  }

  /* ── Controls: zoom, 3D / 2D, Follow ⇄ Show all; focus on one person ── */
  _wireControls(root) {
    const btn = (a) => root.querySelector('.flm-ctl button[data-a="' + a + '"]');
    this._btn3d = btn('3d');
    this._viewBtn = btn('view');
    const on = (b, fn) => b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); fn(); });
    on(btn('in'), () => { this._userAt = Date.now(); this._map.zoomIn(); });
    on(btn('out'), () => { this._userAt = Date.now(); this._map.zoomOut(); });
    on(this._btn3d, () => this._set3d(!this._is3d));
    on(this._viewBtn, () => this._setView(this._view === 'follow' ? 'fit' : 'follow'));
    const clr = btn('clear');
    if (clr) on(clr, () => this.clearTrails());
    const chip = root.querySelector('.flm-focus');
    chip.addEventListener('click', () => { if (this._cam && this._cam.focus) this.focus(this._cam.focus); });
  }

  _set3d(on) {
    this._is3d = on;
    lsSet('glide-3d', on ? '1' : '0');
    this._userAt = 0;
    this._syncUi();
    if (this._cam) {                     // re-frame with the new tilt (fly / fit as appropriate)
      this._cam.mode = 'reset';
      this._cam.busyUntil = 0;
      this._camera(Date.now(), false);
    } else {
      this._map.easeTo({ pitch: this._pitchAll(), bearing: 0, duration: 900 });
    }
    this._kick();
  }

  _loadView() {
    let v = null;
    try { v = localStorage.getItem('glide-view'); } catch (e) { /* storage blocked */ }
    this._view = v === 'fit' || v === 'follow' ? v : (this._config.follow ? 'follow' : 'fit');
  }

  _setView(v) {
    this._view = v;
    try { localStorage.setItem('glide-view', v); } catch (e) { /* storage blocked */ }
    this._userAt = 0;
    if (this._cam) { this._cam.focus = null; this._cam.mode = 'reset'; this._cam.busyUntil = 0; }
    this._syncUi();
    this._camera(Date.now(), false);
  }

  focus(entity) {
    if (!this._map) return;
    const cam = this._cam = this._cam || { mode: 'all', busyUntil: 0, lastOverview: 0, until: 0, focus: null };
    const same = cam.focus === entity;
    cam.focus = same ? null : entity;
    if (cam.focus) { this._focusAt = Date.now(); this._liveRequest(Date.now(), true); }
    cam.mode = 'reset';
    cam.busyUntil = 0;
    cam.lastOverview = Date.now();
    this._userAt = 0;
    this._syncUi();
    this._camera(Date.now(), false);
  }

  // Ask the followed person's tracker for a fresh location (Life360: ~5-second updates for about a
  // minute, the same as opening them in the app). Repeats while they move; stops a few minutes
  // after they've stopped, or when you stop following, so phones aren't kept awake.
  _liveRequest(now, first) {
    const c = this._config;
    const id = this._cam && this._cam.focus;
    if (!c.request_updates || !id || !this._hass || !this._hass.callService) return;
    const t = (this._tracks || []).find((x) => x.p.entity === id);
    if (!t) return;
    const moving = t.mode && t.mode !== 'idle';
    if (!first && !moving && now - (this._focusAt || 0) > c.request_idle_max_s * 1000) return;
    if (now - (t.reqAt || 0) < c.request_every_s * 1000) return;
    t.reqAt = now;
    try {
      const r = this._hass.callService('homeassistant', 'update_entity', { entity_id: id });
      if (r && r.catch) r.catch(() => {});
    } catch (e) { /* not allowed / offline */ }
  }

  _renderDebug(now) {
    const card = this.shadowRoot && this.shadowRoot.querySelector('ha-card');
    if (!this._config.debug || !card) return;
    let box = card.querySelector('.flm-debug');
    if (!box) { box = document.createElement('div'); box.className = 'flm-debug'; card.appendChild(box); }
    const skew = this._skew || 0;
    box.textContent = this._tracks.map((t) => {
      const d = t.diag || { fixes: 0, ok: 0, fail: 0, direct: 0 };
      const age = t.lastFixTs ? Math.round((now - skew - t.lastFixTs) / 1000) + 's' : '–';
      const every = t.fixGapEma ? Math.round(t.fixGapEma) + 's' : '–';
      const name = String(t.p.initials || t.p._initials || t.p.entity).slice(0, 3);
      return name + ' ' + (t.mode || 'idle').padEnd(4) + ' fix ' + age + ' ago · every ' + every +
        ' · road ' + d.ok + '✓ ' + d.fail + '✗ ' + d.direct + '↦' + (d.lastErr ? ' (' + d.lastErr + ')' : '') +
        (d.resnap ? ' · re-matched ' + d.resnap : '') +
        (t.reqAt && now - t.reqAt < 60000 ? ' · live' : '');
    }).join('\n');
  }

  _syncUi() {
    const focus = this._cam && this._cam.focus;
    if (this._viewBtn) {
      const follow = this._view === 'follow';
      this._viewBtn.innerHTML = follow ? ICONS.follow : ICONS.fit;
      this._viewBtn.title = follow ? 'Following movers — tap to always show everyone'
        : 'Showing everyone — tap to follow whoever is moving';
      this._viewBtn.classList.toggle('on', follow);
    }
    this.classList.toggle('d3', !!this._is3d);
    if (this._btn3d) {
      this._btn3d.textContent = this._is3d ? '3D' : '2D';
      this._btn3d.title = this._is3d ? '3D view — tap for flat map' : 'Flat map — tap for 3D view';
      this._btn3d.classList.toggle('on', this._is3d);
    }
    const chip = this.shadowRoot && this.shadowRoot.querySelector('.flm-focus');
    if (chip) {
      const t = focus && this._tracks.find((x) => x.p.entity === focus);
      chip.style.display = t ? 'flex' : 'none';
      if (t) {
        chip.style.setProperty('--c', t.p.color);
        chip.querySelector('b').textContent = t.p._name;
      }
    }
    for (const t of this._tracks || []) if (t.el) t.el.wrap.classList.toggle('focused', t.p.entity === focus);
    if (this._tracks && this._hass) this._renderList(Date.now());
  }

  /* ── Housekeeping ───────────────────────────────────────────────────── */
  _startTimers() {
    if (this._timer) return;
    // Lets markers drop back to the avatar after stop_after_s even with no new fixes
    this._timer = setInterval(() => this._refreshAll(Date.now()), 5000);
    this._kick();
  }

  _stopTimers() {
    if (this._timer) { clearInterval(this._timer); this._timer = null; }
    clearTimeout(this._camTimer);
    if (this._raf) { cancelAnimationFrame(this._raf); this._raf = null; }
  }

  _moreInfo(entityId) {
    this.dispatchEvent(new CustomEvent('hass-more-info', { bubbles: true, composed: true, detail: { entityId } }));
  }
}

/* ── Visual editor ───────────────────────────────────────────────────── */
// Plain form controls (no dependency on HA's internal form components), styled with HA theme
// variables. Entity fields autocomplete from the entities in Home Assistant.
const EDITOR_SECTIONS = [
  {
    title: 'Map', open: true, fields: [
      ['title', 'text', 'List title'],
      ['show_list', 'bool', 'Show the people list under the map'],
      ['list_columns', 'number', 'List columns', { min: 1, max: 4 }],
      ['theme_mode', 'select', 'Map theme', ['dark', 'light']],
      ['basemap', 'select', 'Base map', ['vector', 'esri', 'carto']],
      ['palette', 'select', 'Dark palette (vector map)', ['apple', 'original']],
      ['carto_api_key', 'text', 'CARTO API key (only for the carto base map)'],
      ['aspect_ratio', 'text', 'Map aspect ratio (e.g. 16:10)'],
      ['zone', 'entity', 'Home zone', 'zone'],
    ],
  },
  {
    title: '3D & camera', fields: [
      ['three_d', 'bool', 'Start in 3D'],
      ['buildings_3d', 'bool', '3D buildings'],
      ['pitch', 'number', 'Tilt while following (°)', { min: 0, max: 75 }],
      ['overview_pitch', 'number', 'Tilt when showing everyone (°)', { min: 0, max: 75 }],
      ['follow', 'bool', 'Follow whoever is moving'],
      ['follow_heading', 'bool', 'Turn the map with the direction of travel (3D)'],
      ['follow_zoom', 'number', 'Zoom while following', { min: 10, max: 19, step: 0.5 }],
      ['default_zoom', 'number', 'Zoom for a single person', { min: 3, max: 19, step: 0.5 }],
      ['max_fit_zoom', 'number', 'Closest zoom when showing everyone', { min: 3, max: 19, step: 0.5 }],
      ['overview_every_s', 'number', 'While following, show everyone every (s)', { min: 30 }],
      ['overview_hold_s', 'number', '…for (s)', { min: 3 }],
      ['refit_idle_s', 'number', 'Pause the camera after you touch the map (s)', { min: 0 }],
      ['request_updates', 'bool', 'Following someone asks their tracker for live updates (Life360)'],
      ['request_every_s', 'number', '…repeat while they move, every (s)', { min: 20 }],
    ],
  },
  {
    title: 'Movement', fields: [
      ['walk_max_kmh', 'number', 'Walking up to (km/h)', { min: 1 }],
      ['bike_max_kmh', 'number', 'Bike up to (km/h) — faster is a car', { min: 5 }],
      ['stop_after_s', 'number', 'Stopped after no movement for (s)', { min: 15 }],
      ['still_radius_m', 'number', 'Ignore GPS drift within (m) when stopped', { min: 10 }],
      ['driving_grace_s', 'number', 'Max extra time a "driving" attribute keeps a trip going (s)', { min: 0 }],
      ['stale_fix_s', 'number', 'Locations older than this never start a trip (s)', { min: 60 }],
      ['max_gap_s', 'number', 'After this long without updates, show a jump, not a drive (s)', { min: 60 }],
      ['max_accuracy_m', 'number', 'While stopped, ignore fixes less accurate than (m)', { min: 20 }],
      ['speed_attribute', 'text', 'Speed attribute on the tracker (empty = work it out)'],
      ['speed_unit', 'select', 'Unit of that attribute', ['kmh', 'ms', 'mph']],
      ['together_m', 'number', 'Share one icon when moving within (m)', { min: 20 }],
      ['apart_m', 'number', '…until this far apart (m)', { min: 50 }],
      ['vehicle_scale', 'number', 'Car / bike icon size', { min: 0.3, max: 2, step: 0.1 }],
      ['max_anim_s', 'number', 'Catch up with each new location within (s)', { min: 2, max: 60 }],
    ],
  },
  {
    title: 'Trails & places', fields: [
      ['hours_to_show', 'number', 'Keep trails for (hours, 0 = no trails)', { min: 0, max: 48 }],
      ['trail_clear_after_stop_min', 'number', 'Clear a trip\'s trail after stopping for (min, 0 = keep)', { min: 0 }],
      ['show_clear_button', 'bool', 'Show a "clear trails" button on the map'],
      ['snap_to_roads', 'bool', 'Follow real roads between updates (OpenStreetMap routing)'],
      ['trail_smoothing', 'number', 'Trail smoothing passes', { min: 0, max: 5 }],
      ['gap_m', 'number', 'Draw unmatched stretches longer than (m) dashed', { min: 50 }],
      ['resnap_every_s', 'number', 'While moving, re-match the live trail to roads every (s)', { min: 15 }],
      ['debug', 'bool', 'Show diagnostics (update rate, fix age, road matching)'],
      ['geocoder', 'select', 'Road / landmark names', ['nominatim', 'none']],
      ['highlight_text', 'text', 'Highlight label (shown when a person\'s highlight entity is on)'],
    ],
  },
  {
    title: 'Advanced', fields: [
      ['vector_style', 'text', 'Vector style URL (default OpenFreeMap)'],
      ['tile_url', 'text', 'Raster tile URL ({z}/{x}/{y}) — overrides the base map'],
      ['router_url', 'text', 'Routing (OSRM) URL — {profile} = car | foot'],
      ['geocoder_url', 'text', 'Reverse geocoder URL (Nominatim-compatible)'],
      ['maplibre_js', 'text', 'MapLibre GL JS URL'],
      ['maplibre_css', 'text', 'MapLibre GL CSS URL'],
    ],
  },
];

const PERSON_FIELDS = [
  ['entity', 'entity', 'Tracker (device_tracker or person)', 'tracker'],
  ['name', 'text', 'Name (default: entity name)'],
  ['initials', 'text', 'Initials'],
  ['color', 'color', 'Colour'],
  ['battery_entity', 'entity', 'Battery level sensor (optional)', 'sensor'],
  ['charging_entity', 'entity', 'Charging sensor (optional)', 'charging'],
  ['vehicle', 'select', 'Vehicle when fast', ['', 'car', 'bike']],
  ['highlight_entity', 'entity', 'Highlight when on (e.g. birthday)', 'any'],
];

const EDITOR_CSS = `
:host{display:block}
.ed{display:flex;flex-direction:column;gap:12px;font-family:var(--paper-font-body1_-_font-family,Roboto,sans-serif);color:var(--primary-text-color)}
details{border:1px solid var(--divider-color,#e0e0e0);border-radius:12px;background:var(--card-background-color,transparent)}
summary{cursor:pointer;padding:12px 14px;font-weight:500;font-size:15px;list-style:none;display:flex;justify-content:space-between;align-items:center}
summary::-webkit-details-marker{display:none}
summary::after{content:'\\25be';opacity:.6;transition:transform .2s}
details[open] summary::after{transform:rotate(180deg)}
.body{padding:4px 14px 14px;display:grid;grid-template-columns:1fr 1fr;gap:10px 12px}
.f{display:flex;flex-direction:column;gap:4px;min-width:0}
.f.wide{grid-column:1 / -1}
.f label{font-size:12px;color:var(--secondary-text-color)}
.f input[type=text],.f input[type=number],.f select{box-sizing:border-box;width:100%;padding:8px 10px;border-radius:8px;font-size:14px;
  border:1px solid var(--divider-color,#ccc);background:var(--secondary-background-color,#fafafa);color:var(--primary-text-color)}
.f input:focus,.f select:focus{outline:2px solid var(--primary-color,#03a9f4);outline-offset:-1px}
.b{flex-direction:row;align-items:center;gap:8px}
.b input{width:18px;height:18px;accent-color:var(--primary-color,#03a9f4)}
.b label{font-size:14px;color:var(--primary-text-color)}
.col{display:flex;gap:8px;align-items:center}
.col input[type=color]{width:38px;height:36px;padding:0;border:none;background:none;flex-shrink:0}
.people{display:flex;flex-direction:column;gap:10px;padding:4px 14px 14px}
.person{border:1px solid var(--divider-color,#e0e0e0);border-radius:10px;padding:0 12px;position:relative}
.person[open]{padding-bottom:12px}
summary.ph{display:flex;align-items:center;gap:8px;padding:9px 0;font-weight:400;font-size:14px}
summary.ph::after{content:none}
.sw{width:22px;height:22px;border-radius:50%;flex-shrink:0;display:flex;align-items:center;justify-content:center;font:700 9px sans-serif;color:#fff}
.pt{flex:1;font-weight:500;font-size:14px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.pb button,.add{cursor:pointer;border:1px solid var(--divider-color,#ccc);background:var(--secondary-background-color,#f5f5f5);
  color:var(--primary-text-color);border-radius:8px;padding:4px 9px;font-size:13px}
.pb{display:flex;gap:4px}
.pb button:disabled{opacity:.35;cursor:default}
.add{align-self:flex-start;padding:8px 14px;font-weight:500;color:var(--primary-color,#03a9f4)}
.pf{display:grid;grid-template-columns:1fr 1fr;gap:10px 12px}
.hint{font-size:12px;color:var(--secondary-text-color);padding:0 2px}
@media (max-width:520px){.body,.pf{grid-template-columns:1fr}}
`;

class GlideMapCardEditor extends HTMLElement {
  setConfig(config) {
    const json = JSON.stringify(config || {});
    if (json === this._lastJson) return;          // our own change echoed back → keep focus
    this._config = JSON.parse(json);
    if (!Array.isArray(this._config.people)) this._config.people = [];
    this._lastJson = json;
    this._render();
  }

  set hass(hass) {
    const first = !this._hass;
    this._hass = hass;
    const n = Object.keys(hass.states).length;
    if (first && this._rendered) this._render();          // names / initials from the entities
    else if (n !== this._entityCount) this._fillLists();
    this._entityCount = n;
  }

  // Home Assistant freezes every config the editor sends (and hands it back), so always change a
  // fresh copy — editing the frozen one fails silently and the second change never arrives.
  _mutable() {
    this._config = JSON.parse(JSON.stringify(this._config || {}));
    if (!Array.isArray(this._config.people)) this._config.people = [];
    return this._config;
  }

  _emit() {
    const cfg = { ...this._config };
    cfg.people = (cfg.people || []).map((p) => {
      const o = {};
      Object.keys(p).forEach((k) => { if (p[k] !== '' && p[k] != null) o[k] = p[k]; });
      return o;
    });
    Object.keys(cfg).forEach((k) => { if (cfg[k] === '' || cfg[k] == null) delete cfg[k]; });
    this._config = cfg;
    this._lastJson = JSON.stringify(cfg);
    this.dispatchEvent(new CustomEvent('config-changed', { detail: { config: cfg }, bubbles: true, composed: true }));
  }

  _fillLists() {
    if (!this.shadowRoot || !this._hass) return;
    const ids = Object.keys(this._hass.states).sort();
    const S = this._hass.states;
    const sets = {
      tracker: ids.filter((id) => /^(device_tracker|person)\./.test(id)),
      sensor: ids.filter((id) => id.startsWith('sensor.') && (/batter/i.test(id) || S[id].attributes.device_class === 'battery')),
      charging: ids.filter((id) => /^(sensor|binary_sensor)\./.test(id) && /charg|batter/i.test(id)),
      zone: ids.filter((id) => id.startsWith('zone.')),
      any: ids.filter((id) => /^(input_boolean|binary_sensor|calendar|switch|schedule)\./.test(id)),
    };
    Object.entries(sets).forEach(([k, list]) => {
      const dl = this.shadowRoot.getElementById('dl-' + k);
      if (dl) dl.innerHTML = list.map((id) => '<option value="' + esc(id) + '">' + esc(S[id].attributes.friendly_name || '') + '</option>').join('');
    });
  }

  _field(key, type, label, extra, value, prefix) {
    const id = prefix + key;
    const def = DEFAULTS[key];
    const ph = def != null && def !== '' && typeof def !== 'boolean' ? ' placeholder="' + esc(def) + '"' : '';
    const dk = ' data-key="' + esc(key) + '"' + (prefix ? ' data-person="' + prefix.split('-')[1] + '"' : '');
    if (type === 'bool') {
      const on = value == null ? !!def : !!value;
      return '<div class="f b wide"><input type="checkbox" id="' + id + '"' + dk + (on ? ' checked' : '') + '><label for="' + id + '">' + esc(label) + '</label></div>';
    }
    let input;
    if (type === 'select') {
      input = '<select id="' + id + '"' + dk + '>' + extra.map((o) =>
        '<option value="' + esc(o) + '"' + (String(value == null ? (def == null ? '' : def) : value) === o ? ' selected' : '') + '>' +
        esc(o === '' ? 'auto' : o) + (o === def ? ' (default)' : '') + '</option>').join('') + '</select>';
    } else if (type === 'number') {
      const o = extra || {};
      input = '<input type="number" id="' + id + '"' + dk + ph + (o.min != null ? ' min="' + o.min + '"' : '') +
        (o.max != null ? ' max="' + o.max + '"' : '') + ' step="' + (o.step || 1) + '" value="' + esc(value == null ? '' : value) + '">';
    } else if (type === 'color') {
      const v = value || '#818cf8';
      input = '<div class="col"><input type="color" id="' + id + '-pick"' + dk + ' data-sync="' + id + '" value="' + esc(v) + '">' +
        '<input type="text" id="' + id + '"' + dk + ' value="' + esc(v) + '"></div>';
    } else {
      input = '<input type="text" id="' + id + '"' + dk + (type === 'entity' ? ' list="dl-' + extra + '" autocomplete="off"' : '') + ph +
        ' value="' + esc(value == null ? '' : value) + '">';
    }
    const wide = type === 'entity' || (type === 'text' && /url|style|key/.test(key));
    return '<div class="f' + (wide ? ' wide' : '') + '"><label for="' + id + '">' + esc(label) + '</label>' + input + '</div>';
  }

  _render() {
    if (!this.shadowRoot) this.attachShadow({ mode: 'open' });
    const c = this._config;
    const people = c.people || [];
    const openNow = new Set([...(this.shadowRoot.querySelectorAll('details[open]') || [])].map((d) => d.dataset.sec));
    const isOpen = (key, dflt) => (this._rendered ? openNow.has(key) : dflt);

    const openPeople = this._rendered
      ? new Set([...this.shadowRoot.querySelectorAll('details.person[open]')].map((d) => d.dataset.entity))
      : new Set();
    if (this._openNew != null) { openPeople.add(people[this._openNew] ? people[this._openNew].entity || '' : ''); this._openNew = null; }
    let html = '<style>' + EDITOR_CSS + '</style><div class="ed">';
    html += '<details data-sec="people"' + (isOpen('people', true) ? ' open' : '') + '><summary>People (' + people.length + ')</summary><div class="people">';
    people.forEach((p, i) => {
      const color = p.color || PALETTE[i % PALETTE.length];
      const st = this._hass && this._hass.states[p.entity];
      const nm = p.name || (st && st.attributes.friendly_name) || p.entity || 'New person';
      html += '<details class="person" data-entity="' + esc(p.entity || '') + '"' + (openPeople.has(p.entity || '') ? ' open' : '') + '>' +
        '<summary class="ph"><span class="sw" style="background:' + esc(color) + '">' + esc(p.initials || initialsOf(nm)) + '</span>' +
        '<span class="pt">' + esc(nm) + '</span><span class="pb">' +
        '<button data-act="up" data-i="' + i + '"' + (i === 0 ? ' disabled' : '') + ' title="Move up">↑</button>' +
        '<button data-act="down" data-i="' + i + '"' + (i === people.length - 1 ? ' disabled' : '') + ' title="Move down">↓</button>' +
        '<button data-act="del" data-i="' + i + '" title="Remove">✕</button></span></summary><div class="pf">';
      PERSON_FIELDS.forEach(([k, type, label, extra]) => {
        html += this._field(k, type, label, extra, k === 'color' ? color : p[k], 'p-' + i + '-');
      });
      html += '</div></details>';
    });
    html += '<button class="add" data-act="add">+ Add person</button>' +
      '<div class="hint">Any tracker with a location works: Companion App, person, OwnTracks, Life360, Traccar…</div></div></details>';

    EDITOR_SECTIONS.forEach((sec) => {
      html += '<details data-sec="' + esc(sec.title) + '"' + (isOpen(sec.title, !!sec.open) ? ' open' : '') + '><summary>' + esc(sec.title) + '</summary><div class="body">';
      sec.fields.forEach(([k, type, label, extra]) => { html += this._field(k, type, label, extra, c[k], ''); });
      html += '</div></details>';
    });
    html += '</div>' + ['tracker', 'sensor', 'charging', 'zone', 'any'].map((k) => '<datalist id="dl-' + k + '"></datalist>').join('');

    this.shadowRoot.innerHTML = html;
    this._rendered = true;
    this._fillLists();
    this._bind();
  }

  _bind() {
    const root = this.shadowRoot;
    root.querySelectorAll('[data-key]').forEach((el) => {
      el.addEventListener('change', () => this._onField(el));
      if (el.type === 'color') el.addEventListener('input', () => {
        const t = root.getElementById(el.dataset.sync);
        if (t) t.value = el.value;
      });
    });
    root.querySelectorAll('button[data-act]').forEach((b) => b.addEventListener('click', (e) => {
      e.preventDefault();
      const i = +b.dataset.i, people = this._mutable().people;
      const act = b.dataset.act;
      if (act === 'add') {
        const used = new Set(people.map((p) => p.entity));
        const next = this._hass ? Object.keys(this._hass.states).find((id) => /^(person|device_tracker)\./.test(id) && !used.has(id) && hasLocation(this._hass.states[id])) : null;
        people.push({ entity: next || '', color: PALETTE[people.length % PALETTE.length] });
        this._openNew = people.length - 1;
      } else if (act === 'del') people.splice(i, 1);
      else if (act === 'up' && i > 0) people.splice(i - 1, 0, people.splice(i, 1)[0]);
      else if (act === 'down' && i < people.length - 1) people.splice(i + 1, 0, people.splice(i, 1)[0]);
      this._emit();
      this._render();
    }));
  }

  _onField(el) {
    this._mutable();
    const key = el.dataset.key;
    let v;
    if (el.type === 'checkbox') v = el.checked;
    else if (el.type === 'number') v = el.value === '' ? '' : Number(el.value);
    else v = el.value.trim();
    const pi = el.dataset.person;
    if (pi != null) {
      const p = this._config.people[+pi];
      if (!p) return;
      p[key] = v;
      if (key === 'color') {
        const other = this.shadowRoot.getElementById('p-' + pi + '-color' + (el.type === 'color' ? '' : '-pick'));
        if (other && /^#[0-9a-f]{6}$/i.test(v)) other.value = v;
      }
      this._emit();
      if (['entity', 'name', 'initials', 'color'].includes(key)) this._render();   // refresh the header swatch
      return;
    }
    if (v === DEFAULTS[key] && typeof v !== 'boolean') v = '';
    this._config[key] = v;
    this._emit();
  }
}

if (!customElements.get(EDITOR)) customElements.define(EDITOR, GlideMapCardEditor);
if (!customElements.get(ELEMENT)) customElements.define(ELEMENT, GlideMapCard);
window.customCards = window.customCards || [];
if (!window.customCards.some((c) => c.type === ELEMENT)) {
  window.customCards.push({
    type: ELEMENT,
    name: 'Glide Map Card',
    description: 'Live 3D family map: markers glide along real roads, car / bike / walker icons, trails and a people list.',
    preview: false,
    documentationURL: 'https://github.com/gera-devp/glide-map-card',
  });
}
console.info('%c GLIDE-MAP-CARD %c v' + VERSION + ' ', 'background:#818cf8;color:#fff;font-weight:700', 'color:#818cf8');

