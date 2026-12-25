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
brakes, nitro) and Low/Medium/High graphics presets are in Settings.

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
