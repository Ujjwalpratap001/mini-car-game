# VELOCITY X — Open World Driving

A free, browser-based 3D open-world driving game built with **Three.js** and **Vite**.
Start on **Delhi Road**, drive east through the GLA University Main Gate and explore a
detailed 3D recreation of the Mathura campus — then continue to the coastal highway,
cable-stayed bridge and Velocity City in the same open world.

## Features

- **Extended world** — 4 km × 4 km driving area with mountains, rolling hills, four lakes and snowy peaks.
- **Delhi Road** — a roughly 1.65 km connector from the original Highway Ring to the GLA University entrance.
- **GLA University campus** — Main Gate, boundary wall, footpaths, streetlights, parking with
  parked cars, and 50 named buildings/landmarks: Academic Blocks 1–12, GLA ITM, IBM,
  Polytechnic, hostels (CV Ramayan, BK, Godavari, BI, I&J, Boys Wings, G Block, Girls),
  messes (C, E&F, G&H, Wing's), canteens, Hindu Temple, Staff Residences and Guest House.
  Grounds include KC, Ninad, Cricket (with pitch), Football, Basketball, Handball,
  Children, Lawn Tennis and a helipad.
- **68 mapped routes** — the original open-world routes, Delhi Road, Coastal Highway,
  City Loop/Link and the GLA campus network (GLA Road, GLNA Road, G Block Road,
  Wings Path and the OSM campus streets).
- **Velocity City + cable-stayed bridge** — city towers with lit windows, guardrails and
  highway lighting on the fast roads, and a cable-stayed bridge over the lake crossing.
- **Nitro + drift scoring** — Shift (or the mobile NITRO button) for boost with exhaust
  flames, a HUD nitro meter, drift smoke, skid marks and a combo drift score.
- **Car tuning** — Settings sliders for acceleration, top speed, steering, drift,
  suspension, brakes and nitro strength; saved in the browser and applied live.
- **Scenery** — pine and round trees, bushes, flowers, rocks, houses along the roads, drifting clouds, sky gradient and sun shadows.
- **Five driveable vehicles** — Azure GT, Crimson R, Solar Yellow, Arctic White and the new default Defender 110 utility build.
- **Driving model** — acceleration, braking, reverse, speed-sensitive steering, handbrake drift,
  automatic gears with RPM, collisions with trees, rocks and houses, and water that blocks the car.
- **Cameras** — chase, close and cockpit views (press **C**). Speed widens the field of view.
- **HUD** — digital KM/H speedometer, gear, RPM bar, nitro meter, drift score, camera mode, time, distance, top speed, current route name and a live mini-map with GLA landmark labels.
- **Menus** — main menu, car selection, controls guide, credits, pause menu and graphics settings.
- **Graphics presets** — Low, Medium and High (shadow quality and resolution). Settings are saved in the browser.
- **Mobile** — on-screen steering, gas, brake, handbrake, nitro and camera controls.

## Default vehicle — Defender 110

The game now starts with a procedural, clay/gunmetal-grey Defender 110-style utility build.
It is generated directly with Three.js geometry, so no third-party model file is required.
The four sports cars remain selectable in the garage.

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
| Space | Handbrake / drift |
| Shift | Nitro boost |
| C | Change camera (chase → close → cockpit) |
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
  effects.js        pooled drift smoke, skid marks and nitro exhaust flames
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

- No AI traffic, checkpoints, time trials or race mode yet. The game is free-roam.
- Rivers are not included. Water is currently lakes only.
- No sound effects or engine audio.
- Trees and rocks can be collided with, but the world has no guard rails on land, so you can drive
  off-road across grass. Off-road is slower.
- Junctions where two routes cross are simple overlaps rather than designed intersections.
- Campus accuracy limits are listed under "GLA campus map: sources, scale and accuracy" above.

## Licence

Educational project. World geometry is generated in code; there are no external 3D models.
Campus map data derived from OpenStreetMap is © OpenStreetMap contributors (ODbL 1.0).
Three.js is MIT-licensed.
