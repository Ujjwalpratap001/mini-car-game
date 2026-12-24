import * as THREE from 'three';
import { SAMPLE_SPACING, ROAD_HALF } from './config.js';
import { MAP, pxPointToVec } from './geo.js';

// Road network built from data/gla-campus.json. The campus is treated as flat ground (y = 0).
// Same exported API as the VELOCITY X roads module, so the car physics works unchanged.

const CELL = 40;
const samples = [];
const routes = [];
const grid = new Map();
const key = (cx, cz) => (cx + 500) * 2000 + (cz + 500);

MAP.roads.forEach((def, ri) => {
  const pts = def.points.map(pxPointToVec);
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
  const count = Math.max(2, Math.ceil(curve.getLength() / SAMPLE_SPACING));
  const spaced = curve.getSpacedPoints(count);
  const m = spaced.length;
  const start = samples.length;
  for (let i = 0; i < m; i++) {
    const prev = spaced[Math.max(0, i - 1)];
    const next = spaced[Math.min(m - 1, i + 1)];
    let tx = next.x - prev.x;
    let tz = next.z - prev.z;
    const len = Math.hypot(tx, tz) || 1;
    tx /= len;
    tz /= len;
    const s = {
      x: spaced[i].x, z: spaced[i].z, tx, tz, y: 0, bridge: false,
      route: ri, halfWidth: def.halfWidth ?? ROAD_HALF
    };
    samples.push(s);
    const k = key(Math.floor(s.x / CELL), Math.floor(s.z / CELL));
    if (!grid.has(k)) grid.set(k, []);
    grid.get(k).push(samples.length - 1);
  }
  routes.push({ name: def.name, start, count: m, closed: false, halfWidth: def.halfWidth ?? ROAD_HALF });
});

export function nearestRoad(x, z) {
  const cx = Math.floor(x / CELL);
  const cz = Math.floor(z / CELL);
  let best = null;
  let bestD2 = Infinity;
  for (let dx = -1; dx <= 1; dx++) {
    for (let dz = -1; dz <= 1; dz++) {
      const list = grid.get(key(cx + dx, cz + dz));
      if (!list) continue;
      for (const idx of list) {
        const s = samples[idx];
        const d2 = (s.x - x) ** 2 + (s.z - z) ** 2;
        if (d2 < bestD2) { bestD2 = d2; best = s; }
      }
    }
  }
  return best ? { s: best, d: Math.sqrt(bestD2) } : null;
}

export function groundHeight() {
  return 0;
}

export function getSamples() { return samples; }
export function getRoutes() { return routes; }

// Spawn on the named road (so the heading is unambiguous where roads meet)
export function getSpawnPose() {
  const sp = pxPointToVec(MAP.spawn.point_px);
  const ri = routes.findIndex((r) => r.name === MAP.spawn.road);
  const r = ri >= 0 ? routes[ri] : null;
  let best = null;
  let bestD2 = Infinity;
  const list = r ? samples.slice(r.start, r.start + r.count) : samples;
  for (const s of list) {
    const d2 = (s.x - sp.x) ** 2 + (s.z - sp.z) ** 2;
    if (d2 < bestD2) { bestD2 = d2; best = s; }
  }
  return { x: best.x, z: best.z, yaw: Math.atan2(best.tx, best.tz) };
}

export function getResetPose(x, z) {
  const n = nearestRoad(x, z);
  if (!n) return getSpawnPose();
  const s = n.s;
  return { x: s.x, z: s.z, yaw: Math.atan2(s.tx, s.tz) };
}
