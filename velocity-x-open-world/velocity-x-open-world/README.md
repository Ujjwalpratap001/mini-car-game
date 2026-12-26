# VELOCITY X — Open World Driving

A free, browser-based 3D open-world driving game built with **Three.js** and **Vite**.
Start on **Delhi Road**, drive east through the GLA University Main Gate and explore a
detailed 3D recreation of the Mathura campus — then continue to the coastal highway,
cable-stayed bridge and Velocity City in the same open world.

## Features

- **Free-roam only** — no races, countdowns, positions or leaderboards. Explore, drive, discover.
- **Six premium cars** — AURELION GT-S (sports), ZEPHYR S9 (supercar, butterfly doors),
  ROADHAWK 440 (muscle), MERIDIAN GRAND (modern SUV), SOVEREIGN L (premium sedan) and
  TRAILMASTER 110 (off-road SUV). Each has its own model, handling, top speed, braking and
  procedural engine sound. Switch anytime from the garage (G), with 3D turntable preview,
  paint swatches and spec bars; your car and paint are saved.
- **One connected world** — the GLA University campus (50 named landmarks, grounds, Main Gate)
  on Delhi Road, Velocity City with traffic lights, palm-lined residential Palm Avenue,
  highway ring + coastal highway, cable-stayed Lakeside Bridge, Braj Village with fields and
  dirt Village Lane, Mirror Lake pier, forest trail, mountain pass and Summit Viewpoint,
  Highway Fuel & Café petrol station, city parking and autumn groves. Place-discovery toasts
  and a full world map with waypoints (M) guide exploration.
- **Living world** — left-hand AI traffic (sedans, SUVs, auto-rickshaws) that brakes for you
  and obeys city traffic lights, plus pedestrians on campus, city, village and lake paths.
- **Day/night cycle** — Day, Sunset, Night or a smooth 7-minute Cycle; stars, streetlights,
  lit windows, auto headlights with a real light beam (L for manual), and optional rain with
  wet-road grip.
- **Believable driving** — per-car engine/brake/grip/steering, weight transfer pitch & roll,
  suspension bob, slope gravity, surface grip (asphalt/dirt/grass/wet), handbrake slides,
  collisions, automatic gears with RPM, off-road dust, tyre smoke and skid marks.
- **Procedural audio** — WebAudio engine (unique voice per car), engine-start, horn (H),
  tyre/wind/rain/ambience and collision thuds. No audio files.
- **Cameras & photo mode** — chase, close and cockpit (C); P hides the HUD for photos.
- **HUD** — circular minimap with waypoint, compass, place/car/distance readout,
  speedometer with gear + RPM, and touch controls on mobile.
- **Graphics presets** — Low / Medium / High / Ultra (resolution, shadows, traffic and
  pedestrian density), audio volume/mute, tuning sliders; all saved in the browser.

## TRAILMASTER 110 (off-road SUV) model notes

The off-road SUV is a procedural utility build generated directly with Three.js geometry,
so no third-party model file is required. The other five cars are likewise procedural
(see `src/car.js`).

| Specification | Value |
|---|---:|
| Body length / width | 4.60 m / 1.85 m |
| Total height (roof rack and lamps) | 2.05 m |
| Body roof height | 1.92 m |
| Wheelbase | 2.79 m |
| Front/rear track | 1.56 m |
| Tyre radius / width | 0.41 m / 0.26 m |
| Ground clearance target | 0.25 m |
| Reference mass / suspension travel | 2,150 kg / 0.22 m |

The model root is named `Defender_110_Root`. Its origin is at ground level, midway
between the front and rear axle centres; local axes are +Y up, +Z forward and +X
vehicle-right. Named wheel pivots, door groups, steering wheel, lamps, camera/seat/
exhaust sockets and hidden body/roof-rack collider proxies are included for future
rigging.

The existing game controller remains an arcade-style 2D vehicle solver with terrain
height following and circular obstacle contacts. The 2,150 kg mass, 0.22 m suspension
travel and collider proxies are reference/rig metadata; this update does not claim a
full rigid-body, raycast-wheel or anti-roll simulation.

## Controls

| Key | Action |
|---|---|
| W / ↑ | Accelerate |
| S / ↓ | Brake / reverse |
| A / ← | Steer left |
| D / → | Steer right |
| Space | Handbrake (slide) |
| C | Change camera (chase → close → cockpit) |
| G | Garage (switch car / paint) |
| M | World map & waypoints |
| L | Headlights auto/on/off |
| H | Horn |
| T | Time of day |
| P | Photo mode (hide HUD) |
| R | Reset car to the nearest road |
| Esc | Pause / resume |

## Run locally

You need [Node.js](https://nodejs.org) 18 or newer.

```bash
npm install
npm run dev        # starts a local dev server, open the address it prints
```

Other commands:

```bash
npm test           # driving-physics and road-data checks (no browser needed)
npm run build      # production build into dist/
npm run preview    # serve the production build locally
```

## Project structure

```
index.html          page layout: menus, HUD, touch controls
style.css           styling for menus and HUD
src/
  main.js           game loop, state (menu / playing / paused), UI wiring
  config.js         world size, road width, sun direction, car colours
  noise.js          deterministic noise and random number generator
  terrain.js        height function: hills, mountains, lake basins
  roads.js          road network, Delhi Road, campus routes, bridges and reset points
  campus.js         GLA buildings, gate, grounds, parking, wall, footpaths, trees, signs
  expansion.js      Velocity City, cable-stayed bridge, guardrails, highway lights
  effects.js        pooled tyre smoke, skid marks and off-road dust
  world.js          terrain mesh, roads, water, sky, clouds
  scenery.js        trees, bushes, flowers, rocks, houses and collision grid
data/
  gla-campus.json   campus roads/buildings/grounds in local metres (see sources below)
  car.js            vehicle model dispatch, dashboard, wheel and body animation
  defender.js       procedural Defender 110 body, rack, lamps, spare, ladder and named rig sockets
  physics.js        vehicle model and collisions
  camera.js         chase, close and cockpit cameras
  input.js          keyboard and touch input
  hud.js            speedometer, gear, RPM, stats and mini-map
  settings.js       graphics presets and saved options
tests/sim.test.mjs  headless checks for the driving model
.github/workflows/  GitHub Pages deployment (build + deploy)
```

## Deploy on GitHub Pages

The live game at https://ujjwalpratap001.github.io/mini-car-game/ is served by
GitHub Pages directly from the repository `main` branch: the root `index.html`
forwards to `velocity-x-open-world/`, which forwards to this project, and the
browser loads Three.js from the CDN import map in `index.html`. Pushing to
`main` therefore updates the live game (allow a minute for Pages + CDN cache).
The Vite build (`npm run build`) is used for local production checks and by
the GitHub Actions test/build workflow; asset paths are relative
(`base: './'`), so the build also works from a repository subfolder.

## GLA campus map: sources, scale and accuracy

- **Coordinate frame:** `data/gla-campus.json` uses local metres. The origin is
  the GLA University Main Gate reference point (approx. 27.605135, 77.592406);
  +x is east, +z is south, north is -z. In the game world the gate sits at
  (920, 30) and the player spawns on Delhi Road west of it, facing east.
- **OpenStreetMap:** campus road geometry and the Academic Block / canteen /
  GD Subway / Girls Hostel / Boys Wings footprints are derived from
  OpenStreetMap data (© OpenStreetMap contributors, ODbL 1.0,
  https://www.openstreetmap.org/copyright), converted from lat/lon with an
  equirectangular projection around the Main Gate. Each such entry is marked
  `"confidence": "osm"` / `"osm-footprint"` with its OSM way id.
- **Reference screenshots:** the remaining labelled landmarks (hostels,
  messes, temple, grounds, parking) were placed from the owner's labelled
  campus reference images relative to the OSM anchors and are marked
  `"confidence": "reference-estimate"`.
- **Estimates / unverified:** building heights and floors (except where OSM
  has `building:levels`), supplemental landmark positions and dimensions,
  ground/court sizes, boundary-wall line, parking layout, and all surrounding
  highway/city/bridge geometry. This is a recognisable game recreation, not a
  surveyed map. No Google/Mappls tile imagery is embedded.

## Requirements

- A browser with WebGL 2 (current Chrome, Edge, Firefox or Safari).
- A dedicated graphics card is recommended for High quality.

## Known limitations

- This is a procedural browser game, not an AAA title: no photogrammetry, ray tracing,
  licensed cars or soft-body deformation. The target is a polished, smooth free-roam
  experience on desktop and phones (iPhone 14 class) via GitHub Pages.
- Rivers are not included; water is lakes only. Junctions are simple overlaps rather
  than fully modelled intersections.
- Campus accuracy limits are listed under "GLA campus map: sources, scale and accuracy" above.
- Design/research notes: `docs/TRANSFORM-RESEARCH.md`.

## Licence

Educational project. World geometry is generated in code; there are no external 3D models.
Campus map data derived from OpenStreetMap is © OpenStreetMap contributors (ODbL 1.0).
Three.js is MIT-licensed.
