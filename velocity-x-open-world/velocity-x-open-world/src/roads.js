import * as THREE from 'three';
import { rawHeight } from './terrain.js';
import { HALF_WORLD, ROAD_HALF, SHOULDER, DECK_Y, SAMPLE_SPACING } from './config.js';

// ---------------------------------------------------------------
// ROAD NETWORK
// Each route is a smooth spline through control points (x, z in metres).
// Where a route crosses water it automatically becomes a bridge.
// ---------------------------------------------------------------

const RING = Array.from({ length: 16 }, (_, i) => {
  const a = (i / 16) * Math.PI * 2;
  return [
    Math.cos(a) * 760 + Math.sin(i * 2.3) * 25,
    Math.sin(a) * 700 + Math.cos(i * 1.7) * 25
  ];
});

const ROUTE_DEFS = [
  { name: 'HIGHWAY RING', pts: RING, closed: true },
  {
    name: 'LAKE ROAD',
    pts: [[-760, -20], [-600, -90], [-420, -60], [-240, -10], [-60, 40], [120, 70],
      [300, 120], [480, 70], [640, -40], [748, -60]]
  },
  {
    name: 'LAKESIDE BRIDGE',
    pts: [[0, -330], [150, -340], [300, -332], [450, -330], [600, -322], [700, -300], [712, -250]]
  },
  {
    name: 'MOUNTAIN PASS',
    pts: [[560, 520], [500, 600], [430, 640], [380, 600], [340, 530], [300, 470], [250, 430], [180, 400]]
  },
  {
    name: 'FOREST TRAIL',
    pts: [[-430, -700], [-330, -600], [-230, -545], [-120, -520], [-20, -470], [60, -380], [120, -300]]
  },
  {
    name: 'COUNTRY LINK',
    pts: [[-760, -20], [-720, 160], [-640, 260], [-520, 300], [-380, 330], [-250, 300]]
  }
];

const CELL = 40;
const samples = [];      // flat list of every road sample
const routes = [];       // { name, start, count, closed }
const grid = new Map();  // spatial index for fast nearest-road lookups

function cellKey(cx, cz) {
  return (cx + 200) * 1000 + (cz + 200);
}

function smoothArray(arr, w, closed) {
  const n = arr.length;
  const out = new Array(n);
  for (let i = 0; i < n; i++) {
    let sum = 0;
    let count = 0;
    for (let j = -w; j <= w; j++) {
      let k = i + j;
      if (closed) k = ((k % n) + n) % n;
      else if (k < 0 || k >= n) continue;
      sum += arr[k];
      count++;
    }
    out[i] = sum / count;
  }
  return out;
}

function buildNetwork() {
  ROUTE_DEFS.forEach((def, ri) => {
    const pts = def.pts.map(([x, z]) => new THREE.Vector3(x, 0, z));
    const curve = new THREE.CatmullRomCurve3(pts, def.closed, 'centripetal');
    const count = Math.max(2, Math.ceil(curve.getLength() / SAMPLE_SPACING));
    const spaced = curve.getSpacedPoints(count);
    if (def.closed) spaced.pop();
    const m = spaced.length;

    const raw = spaced.map((p) => rawHeight(p.x, p.z));
    const wet = raw.map((h) => h < -0.3);            // under water -> bridge deck
    const target = raw.map((h, i) => (wet[i] ? DECK_Y : h + 0.3));
    const smooth = smoothArray(target, 8, def.closed); // gentle ramps and slopes

    const start = samples.length;
    for (let i = 0; i < m; i++) {
      const prev = spaced[def.closed ? (i - 1 + m) % m : Math.max(0, i - 1)];
      const next = spaced[def.closed ? (i + 1) % m : Math.min(m - 1, i + 1)];
      let tx = next.x - prev.x;
      let tz = next.z - prev.z;
      const len = Math.hypot(tx, tz) || 1;
      tx /= len;
      tz /= len;

      const y = wet[i] ? Math.max(smooth[i], DECK_Y) : smooth[i];
      const s = {
        x: spaced[i].x,
        z: spaced[i].z,
        tx,
        tz,
        y,
        raw: raw[i],
        bridge: wet[i],
        route: ri
      };
      samples.push(s);

      const key = cellKey(Math.floor((s.x + HALF_WORLD) / CELL), Math.floor((s.z + HALF_WORLD) / CELL));
      if (!grid.has(key)) grid.set(key, []);
      grid.get(key).push(samples.length - 1);
    }
    routes.push({ name: def.name, start, count: m, closed: def.closed });
  });
}

buildNetwork();

// Find the closest road segment and interpolate its height/tangent.
 // Sampling only the nearest centre point caused small height steps as the car moved
 // from one 2 m road sample to the next. Those steps made the chassis visibly wobble.
export function nearestRoad(x, z) {
  const cx = Math.floor((x + HALF_WORLD) / CELL);
  const cz = Math.floor((z + HALF_WORLD) / CELL);
  let nearestIndex = -1;
  let nearestSampleD2 = Infinity;

  for (let dx = -1; dx <= 1; dx++) {
    for (let dz = -1; dz <= 1; dz++) {
      const list = grid.get(cellKey(cx + dx, cz + dz));
      if (!list) continue;
      for (const idx of list) {
        const sample = samples[idx];
        const d2 = (sample.x - x) ** 2 + (sample.z - z) ** 2;
        if (d2 < nearestSampleD2) {
          nearestSampleD2 = d2;
          nearestIndex = idx;
        }
      }
    }
  }

  if (nearestIndex < 0) return null;

  const nearestSample = samples[nearestIndex];
  const route = routes[nearestSample.route];
  const localIndex = nearestIndex - route.start;
  const segmentStarts = new Set([nearestIndex]);

  if (localIndex > 0) {
    segmentStarts.add(nearestIndex - 1);
  } else if (route.closed) {
    segmentStarts.add(route.start + route.count - 1);
  }

  let best = null;
  let bestD2 = Infinity;

  for (const startIndex of segmentStarts) {
    const startLocal = startIndex - route.start;
    let endIndex;

    if (startLocal === route.count - 1) {
      if (!route.closed) continue;
      endIndex = route.start;
    } else {
      endIndex = startIndex + 1;
    }

    const a = samples[startIndex];
    const b = samples[endIndex];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const lengthSq = dx * dx + dz * dz;
    if (lengthSq < 1e-8) continue;

    const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / lengthSq));
    const px = a.x + dx * t;
    const pz = a.z + dz * t;
    const d2 = (x - px) ** 2 + (z - pz) ** 2;

    if (d2 < bestD2) {
      const length = Math.sqrt(lengthSq);
      const raw = a.raw + (b.raw - a.raw) * t;
      bestD2 = d2;
      best = {
        x: px,
        z: pz,
        tx: dx / length,
        tz: dz / length,
        y: a.y + (b.y - a.y) * t,
        raw,
        bridge: (a.bridge && b.bridge) || raw < -0.3,
        route: a.route
      };
    }
  }

  return best ? { s: best, d: Math.sqrt(bestD2) } : { s: nearestSample, d: Math.sqrt(nearestSampleD2) };
}

// Terrain/deck foundation height. The visible asphalt ribbon is lifted by 0.30 m.
export function groundHeight(x, z) {
  const raw = rawHeight(x, z);
  const n = nearestRoad(x, z);
  if (!n) return raw;

  const { s, d } = n;
  if (s.bridge) return d <= ROAD_HALF + 0.6 ? s.y : raw;
  if (d <= ROAD_HALF) return s.y;
  if (d < ROAD_HALF + SHOULDER) {
    const t = (d - ROAD_HALF) / SHOULDER;
    const k = t * t * (3 - 2 * t);
    return s.y + (raw - s.y) * k;
  }
  return raw;
}

// Height of the surface the tyres should actually touch (asphalt is lifted above terrain).
export function drivingHeight(x, z) {
  const raw = rawHeight(x, z);
  const n = nearestRoad(x, z);
  if (!n) return raw;

  const { s, d } = n;
  if (s.bridge) return d <= ROAD_HALF + 0.6 ? s.y + 0.3 : raw;
  if (d <= ROAD_HALF) return s.y + 0.3;
  if (d < ROAD_HALF + SHOULDER) {
    const t = (d - ROAD_HALF) / SHOULDER;
    const k = t * t * (3 - 2 * t);
    const shoulderSurface = s.y + 0.28;
    return shoulderSurface + (raw - shoulderSurface) * k;
  }
  return raw;
}

export function getSamples() {
  return samples;
}

export function getRoutes() {
  return routes;
}

// Ribbon mesh between two lateral offsets along every route
export function buildRibbon(offA, offB, lift) {
  const pos = [];
  const idx = [];
  let base = 0;

  for (const r of routes) {
    const total = r.closed ? r.count + 1 : r.count;
    const start = base;
    for (let k = 0; k < total; k++) {
      const s = samples[r.start + (k % r.count)];
      const nx = -s.tz;
      const nz = s.tx;
      pos.push(
        s.x + nx * offA, s.y + lift, s.z + nz * offA,
        s.x + nx * offB, s.y + lift, s.z + nz * offB
      );
    }
    for (let k = 0; k < total - 1; k++) {
      const a = start + 2 * k;
      idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
    base += total * 2;
  }

  const vertexCount = pos.length / 3;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const normals = new Float32Array(vertexCount * 3);
  for (let i = 0; i < vertexCount; i++) normals[i * 3 + 1] = 1;
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setIndex(idx);
  return geo;
}

// Start position on the Highway Ring, on dry land
export function getSpawnPose() {
  const r = routes[0];
  for (let k = 0; k < r.count; k++) {
    const s = samples[r.start + k];
    if (!s.bridge && groundHeight(s.x, s.z) > 1.5) {
      return { x: s.x, z: s.z, yaw: Math.atan2(s.tx, s.tz) };
    }
  }
  const s = samples[r.start];
  return { x: s.x, z: s.z, yaw: Math.atan2(s.tx, s.tz) };
}

// Put the car back on the nearest road, pointing along it
export function getResetPose(x, z) {
  const n = nearestRoad(x, z);
  if (!n) return getSpawnPose();
  const s = n.s;
  return { x: s.x, z: s.z, yaw: Math.atan2(s.tx, s.tz) };
}
