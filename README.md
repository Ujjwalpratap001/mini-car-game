# VELOCITY X — Open World Driving

A browser-based 3D driving game built with Three.js.

**Current experience:** start on the long Delhi Road, drive towards the GLA University main gate, then explore the campus roads and buildings in the same open world with the Defender 110.

## Play

Open the GitHub Pages site:

https://ujjwalpratap001.github.io/mini-car-game/

The repository's root page forwards to the current VELOCITY X game entry.

## Controls

| Key | Action |
|---|---|
| W / ↑ | Accelerate |
| S / ↓ | Brake / reverse |
| A / ← | Steer left |
| D / → | Steer right |
| Space | Handbrake / drift |
| C | Change camera |
| R | Reset to the nearest road |
| Esc | Pause / resume |

Mobile touch controls are included.

## Development

The active Vite project is in `velocity-x-open-world/velocity-x-open-world/`.

```bash
npm install
npm run dev
npm test
npm run build
```

The GLA campus map is an approximate first pass traced from screenshots. Roads, scale and building footprints should be verified before treating it as a surveyed map.
