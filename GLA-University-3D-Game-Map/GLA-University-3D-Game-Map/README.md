# GLA University Campus Map (approximate) — for VELOCITY X

A drivable, approximate 3D map of the GLA University area in Mathura, built with Three.js and Vite
and driven by the VELOCITY X car physics.

**Read this first:** this is a first-pass prototype, not an accurate survey. Roads and buildings were
traced by eye from three screenshots. Building heights, footprints and the map scale are estimates.
Nothing here has been checked against OpenStreetMap, official university plans, or ground surveys.
The unverified values are listed in section 5.

## 1. What is in the ZIP

```
index.html            page with loader and HUD (speed, route name, notice)
style.css             styling
package.json          Three.js 0.180.0 + Vite 6
vite.config.js        base './' so it runs from a GitHub Pages subfolder
data/gla-campus.json  EDITABLE map data: frame, spawn, roads, buildings, green areas
src/geo.js            pixel → world metres conversion
src/roads.js          road network from the JSON, nearest-road lookup, spawn and reset points
src/scenery.js        collision grid for buildings and trees
src/campus.js         ground, roads, edge lines, buildings, gate, trees
src/textures.js       window texture
src/car.js            VELOCITY X sports car (unchanged copy)
src/physics.js        VELOCITY X driving model (copy; only the world limit changed to 900 m)
src/camera.js         VELOCITY X chase / close / cockpit cameras (unchanged copy)
src/input.js          VELOCITY X keyboard input (unchanged copy)
src/config.js         VELOCITY X constants (unchanged copy)
src/main.js           game loop; ?overview shows a top-down view of the whole map
tests/map-data.test.mjs  checks the JSON data (npm test)
```

Not included: a GLB file. See section 6.

## 2. Install and run

```bash
npm install
npm run dev          # open the address it prints
npm run build        # production build in dist/
npm test             # data checks
```

Open `http://localhost:5173/?overview` for a top-down view of the map. Use it to compare against the
screenshots.

Controls are the same as VELOCITY X: W/S accelerate and brake/reverse, A/D steer, Space handbrake,
C cycles camera (chase → close → cockpit), R returns the car to the nearest road.

## 3. How the map is built

- **Coordinates.** Positions in `data/gla-campus.json` are pixels in the close-up screenshot
  (1441 × 732). They are converted to metres with
  `metres_per_px` and the origin at the "GLA University" pin:
  `x = (px − 773) × m_per_px` (east), `z = (py − 275) × m_per_px` (south). North is world −z.
- **Scale.** `metres_per_px = 0.7`. This is an estimate based on typical road widths (about 10–12 px
  for a 7–9 m road). The scale bar in the screenshot is cut off and could not be read.
- **Roads.** Each road is a Catmull-Rom spline through the listed points. Asphalt and edge lines use
  the `halfWidth` from the JSON. The campus is flat (y = 0). There is no terrain elevation.
- **Buildings.** Each building is a box of the given size and height, with a window texture and a
  rooftop tank for blocks of 14 m or taller. Each building has a circular collider with radius
  ≈ 0.85 × half-diagonal, so the car stops at the wall.
- **Spawn.** The car starts on the Highway at the assumed campus entrance, facing along the highway.
- **Gate.** Two pillars and an arch, at the spawn point. The gate's position is an estimate.

## 4. How to correct the map

Edit `data/gla-campus.json`, then run `npm run build`. Nothing else needs to change.

- Fix a road: change its `points` (pixel coordinates) or `halfWidth`.
- Fix a building: change `center_px`, `width_m`, `depth_m`, `height_m`. Set `confidence` to what
  you verified.
- Fix the scale: change `frame.metres_per_px`. This moves and scales everything together.
- Fix the spawn: change `spawn.point_px` and `spawn.road`.

For accurate positions, open the same Google Maps location, read the coordinates of each feature,
and convert them to metres with `x = (lon − lon0) × 111320 × cos(lat0)`,
`z = −(lat − lat0) × 110540` (lat0, lon0 = the origin pin). Then put those metres into the JSON
in the same way.

## 5. Unverified and estimated values

| Item | Value used | Status |
|---|---|---|
| Map scale | 0.7 m per pixel | Estimate (road width); scale bar not readable |
| North direction | Image up = north | Assumed from Google Maps default view |
| Origin | "GLA University" pin | Read from screenshot; not surveyed |
| Campus entrance / spawn | Highway point at (120, 520) px | Inferred from the Main Gate pin in screenshot 2; not verified |
| Main Gate position | Next to spawn | Inferred, not verified |
| GLA Road, GLNA Roads, G Block Road, Wings Path | Traced by eye | Medium/low confidence |
| Highway (road name and width) | Traced; 14 m wide | Name and width assumed |
| Main Gate Link | Traced | Low confidence; inferred connection |
| Admin / academic block | 60 × 40 m, 24 m high (6 floors) | Low confidence; footprint and height estimated |
| GLAIPS & IPR, GLA ITM, D Block, E Block | Footprints 42–52 × 28–32 m; heights 14–18 m | Low confidence; estimated |
| C Block Mess, Mess E & F Block | 38–56 m wide; 9–10 m high | Low confidence |
| G Block | Placed at (1100, 300) px | Very low confidence; position inferred from road label |
| GLA Staff Residence 1 and 2 | 42 × 20 m; 14 m high | Low confidence |
| Yamuna Hostel | 56 × 28 m; 20 m high at (40, 28) px | Very low confidence; outside the screenshot |
| ITM Canteen | 14 × 10 m; 4 m high | Low confidence |
| Sports ground / green area | Quad at GLNA Road | Traced; low confidence |
| Trees | 350 random placements, off roads | Not real tree positions |
| Surrounding land | Flat green plane, 3 km | Not the real terrain or fields |
| Terrain elevation | None (flat, y = 0) | Not verified; the real campus has slopes |

Building heights are estimates from floor counts and typical storey heights (about 3.5–4 m per floor).
None have been checked against measured data.

## 6. What was not done

- **No GLB export.** The map is built at runtime from the JSON and code. To produce a GLB, run
  `GLTFExporter` on the `campus` group in a browser console, or add an export script. This was not
  done here.
- **No building models.** Buildings are boxes with a window texture, not architectural models.
  Roofs, entrances, facades and rooftop detail are not modelled.
- **No road markings beyond edge lines.** No junction geometry, kerbs, footpaths, road markings or
  signage. Where roads cross they simply overlap.
- **Surroundings not modelled.** The fields, neighbourhoods and highway furniture from screenshot 1
  are not in the map.
- **No OSM or GIS data.** The map was not built from OpenStreetMap, building footprint datasets, or
  published elevation data, because those sources were not reachable from the build environment.
  This is the main reason the geometry is approximate.
- **Not merged into VELOCITY X.** This is a separate project that reuses the VELOCITY X car, physics,
  camera and input files. Adding it as a selectable map inside the main game would mean replacing
  the main game's `roads.js` and `scenery.js` with a map-selection layer. That layer was not written.
- **Driving tested only on a simple route.** The car accelerates on the highway, reaches the
  collider of the academic block and stops there. Other roads, junctions and off-road areas were not
  tested in detail.

## 7. Tests and verification done

- `npm test`: JSON structure, road points within the screenshot, spawn on a road, building heights in a
  plausible range, and confidence notes on every road and building.
- `npm run build`: production build passes.
- Headless Chrome: the page loads with no errors. The car accelerates from the spawn. The car stops at
  the academic block's collider (x = −31.4 m, against a building edge of −29.2 m, which fits the car's
  1.25 m radius).
- Top-down overview compared side by side with the close-up screenshot. Relative positions of the roads
  and blocks are broadly similar. Exact matching is not claimed.

## 8. Licence and credits

Map geometry was traced by hand from screenshots that were supplied with the request. Google Maps
imagery is not used or embedded. Three.js is MIT-licensed. The car and driving code come from VELOCITY X.
