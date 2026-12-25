# VELOCITY X — Open World Driving

A browser-based 3D driving game built with Three.js.

**Current experience:** start on Delhi Road, drive through the GLA University
Main Gate, explore a detailed 3D recreation of the GLA University campus
(Mathura) — academic blocks, hostels, messes, grounds and named campus roads —
then head back out to the coastal highway, cable-stayed bridge and Velocity
City, all in one open world with the Defender 110 and four sports cars.

## Play

Open the GitHub Pages site:

https://ujjwalpratap001.github.io/mini-car-game/

The repository's root page forwards to the current VELOCITY X game entry.
GitHub Pages serves the game directly from the `main` branch, so pushing to
`main` updates the live game.

## Controls

| Key | Action |
|---|---|
| W / ↑ | Accelerate |
| S / ↓ | Brake / reverse |
| A / ← | Steer left |
| D / → | Steer right |
| Space | Handbrake / drift |
| Shift | Nitro boost (refills while drifting) |
| C | Change camera |
| R | Reset to the nearest road |
| Esc | Pause / resume |

Mobile touch controls are included, including nitro and camera buttons.
Car tuning sliders (acceleration, top speed, steering, drift, suspension,
brakes, nitro), Low/Medium/High graphics presets (High adds bloom) and
Day/Sunset/Night time-of-day are in Settings.

## Visual redesign (December 2026)

Procedural canvas textures (asphalt, concrete, grass, dirt, roofs, facade
variants), sky-derived environment reflections, warm sunset lighting with
day/night presets, a landmark Main Gate, layered tree canopies, contact
shadows, an H-frame cable-stayed bridge with real cable geometry, highway
gantry signs, a circular navigation minimap drawn from the actual
road/building data, and a gold-accent HUD. Research notes and honest limits
are in `velocity-x-open-world/velocity-x-open-world/docs/REDESIGN-RESEARCH.md`.
Campus geometry is derived from OpenStreetMap (© OpenStreetMap contributors,
ODbL) plus labelled reference screenshots; building heights and some
supplemental positions are estimates, not surveyed data.

## Development

The active Vite project is in `velocity-x-open-world/velocity-x-open-world/`.

```bash
npm install
npm run dev
npm test
npm run build
```

## GLA campus map data

Campus roads and the Academic Block footprints are derived from
**OpenStreetMap** data (© OpenStreetMap contributors, ODbL 1.0 —
https://www.openstreetmap.org/copyright), converted to local metres east/south
of the Main Gate reference point (approx. 27.605135, 77.592406; north = -z).
Additional labelled landmarks (hostels, messes, grounds, temple, canteens)
were placed from reference screenshots relative to those OSM anchors; their
exact positions, dimensions and building heights are estimates, documented in
`velocity-x-open-world/velocity-x-open-world/data/gla-campus.json`. No
Google/Mappls map tile imagery is used. The surrounding highway, bridge and
city are a game environment, not a surveyed recreation.
