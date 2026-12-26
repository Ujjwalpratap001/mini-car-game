# VELOCITY — Premium Free-Roam Transformation: research & design notes

Date: 2026-12-25. Inspiration only; no assets, branding, models, maps or audio were
copied from any reference game. Everything in VELOCITY is procedural (Three.js geometry,
canvas textures, WebAudio) so the whole game stays under ~1 MB and loads instantly on
GitHub Pages — the single biggest lesson from the browser reference (Highvale), whose
tens-of-megabytes payload is the main thing to avoid.

## What each reference taught us, and what we built from it

- **Forza Horizon 5 (world/visuals):** variety is contrast within short drive time, not
  map size. VELOCITY packs distinct zones into one loop — ordered green GLA campus,
  glass-and-palm Velocity City, wide highway + cable-stayed bridge, dusty Braj Village
  with fields, forest trail, mountain switchbacks, open Mirror Lake — each with its own
  palette, road width and vegetation. Tall landmarks (GLA gate, bridge pylons, city
  towers, summit viewpoint) act as navigation beacons.
- **The Crew Motorfest (environment variety):** a smaller, denser world beats a huge
  empty one. We kept the existing 4 km world and densified it (Palm Avenue residential
  loop, village, fuel station, parking, pier, viewpoint, autumn groves) instead of
  enlarging it. "Playlists" became optional place waypoints + discovery toasts — no
  timers, no positions.
- **GTA V (freedom/layout only):** whole map open from the start; a highway loop plus
  radial connectors; distances compressed so campus→city→lake→summit is one flowing
  drive; one tall orientation landmark per district. No crime/mission content.
- **BeamNG.drive (physics feel):** soft-body simulation is not browser-feasible, so we
  fake the feel: per-car engine/brake/grip/steering, progressive handbrake slides,
  weight-transfer pitch/roll, suspension bob over terrain, slope gravity, and surface
  grip differences (asphalt / dirt / grass / wet). Players read weight from body
  motion, camera and sound.
- **Test Drive Unlimited Solar Crown (car presentation):** with exactly six cars, each
  one gets a ritual — turntable garage with drag orbit, spec bars, paint swatches,
  engine-start sound, and butterfly doors that open on the ZEPHYR S9. No currency grind.
- **Highvale (browser proof + warning):** steal the structure (named places, sky
  presets, map waypoints, engine-start moment, touch controls), not the asset weight.

## Non-negotiables honoured

- Free-roam only: no races, countdowns, leaderboards, drift scores or boost.
- Exactly six distinct premium cars, switchable anytime, saved with paint + settings.
- GLA University campus kept geographically recognisable (OSM-derived, © OpenStreetMap
  contributors, ODbL) as the spawn/core; everything else connects to it by road.
- Performance: instancing, distance culling, pixel-ratio caps per preset
  (Low/Medium/High/Ultra), traffic/pedestrian density per preset, no per-frame
  allocations in hot loops. Target: smooth on iPhone 14 and desktop browsers.

## Honest limits vs AAA references

No photogrammetry, ray tracing/global illumination, licensed cars, 1:1 city,
soft-body deformation, crowd AI or multiplayer. The achievable premium target in a
browser is golden-hour lighting, environment reflections on paint, dense instanced
detail near roads, a polished garage/HUD, living traffic, and a smooth frame rate.
