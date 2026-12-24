# VELOCITY X — Open World Driving

A free, browser-based 3D open-world driving game built with **Three.js** and **Vite**.
Start on the long **Delhi Road**, follow it east, pass the GLA University main gate and explore
an approximate 3D version of the Mathura campus with the same Defender and driving physics.

## Features

- **Extended world** — 4 km × 4 km driving area with mountains, rolling hills, four lakes and snowy peaks.
- **Delhi Road** — a roughly 1.65 km connector from the original Highway Ring to the GLA University entrance.
- **GLA University campus** — 11 campus roads, a main gate, named academic blocks, lawns, trees and building collisions.
- **18 mapped routes** — the six original open-world routes, Delhi Road and the GLA campus network.
- **Scenery** — pine and round trees, bushes, flowers, rocks, houses along the roads, drifting clouds, sky gradient and sun shadows.
- **Five driveable vehicles** — Azure GT, Crimson R, Solar Yellow, Arctic White and the new default Defender 110 utility build.
- **Driving model** — acceleration, braking, reverse, speed-sensitive steering, handbrake drift,
  automatic gears with RPM, collisions with trees, rocks and houses, and water that blocks the car.
- **Cameras** — chase, close and cockpit views (press **C**). Speed widens the field of view.
- **HUD** — digital KM/H speedometer, gear, RPM bar, time, distance, top speed, current route name and a live mini-map.
- **Menus** — main menu, car selection, controls guide, credits, pause menu and graphics settings.
- **Graphics presets** — Low, Medium and High (shadow quality and resolution). Settings are saved in the browser.
- **Mobile** — on-screen steering, gas, brake, handbrake and camera controls.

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
  campus.js         GLA buildings, gate, campus lawns, trees and road signs
  world.js          terrain mesh, roads, water, sky, clouds
  scenery.js        trees, bushes, flowers, rocks, houses and collision grid
data/
  gla-campus.json   editable campus roads and estimated building footprints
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

The game is built with Vite, so GitHub needs to build it before publishing. The included
workflow does this automatically on every push to `main`.

1. Replace the old files in your repository with the contents of this project.
   The project root should contain `package.json`, `vite.config.js`, `index.html`, `src/`,
   and `.github/workflows/deploy.yml`.
2. Commit and push to `main`.
3. On GitHub, open **Settings → Pages**.
4. Under **Build and deployment → Source**, choose **GitHub Actions**.
   (This replaces the old "Deploy from a branch" option, which cannot run a build.)
5. Open the **Actions** tab and wait for "Deploy VELOCITY X to GitHub Pages" to finish.
6. Your game will be live at `https://USERNAME.github.io/REPOSITORY-NAME/`.

Asset paths are relative (`base: './'`), so the game works from a repository subfolder
without any changes.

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
- GLA campus roads, building footprints and the 0.7 m/px map scale are first-pass estimates traced from screenshots, not a verified survey or GIS dataset.

## Licence

Educational project. All world geometry is generated in code, so there are no external
3D models or textures to license. Three.js is MIT-licensed.
