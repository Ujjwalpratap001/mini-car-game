import * as THREE from 'three';
import { rawHeight, isWater } from './terrain.js';
import { HALF_WORLD, ROAD_HALF, SHOULDER, DECK_Y, SAMPLE_SPACING, GLA_CAMPUS_ORIGIN, CITY_RAMP } from './config.js';
import CAMPUS_MAP from '../data/gla-campus.js';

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

const mapPointToWorld = ([px, py]) => [
  GLA_CAMPUS_ORIGIN.x + (px - CAMPUS_MAP.frame.origin_px[0]) * CAMPUS_MAP.frame.metres_per_px,
  GLA_CAMPUS_ORIGIN.z + (py - CAMPUS_MAP.frame.origin_px[1]) * CAMPUS_MAP.frame.metres_per_px
];
const GLA_HIGHWAY_START = mapPointToWorld(CAMPUS_MAP.roads[0].points[0]);
const CAMPUS_ROUTE_DEFS = CAMPUS_MAP.roads.map((road) => ({
  name: road.name.toUpperCase(),
  pts: road.points.map(mapPointToWorld),
  halfWidth: road.halfWidth,
  centerLine: road.centerLine === true
}));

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
  },
  {
    name: 'DELHI ROAD',
    pts: [
      [-760, -20], [-600, -25], [-420, -25], [-220, -10], [0, 0],
      [220, 8], [420, 10], [600, 18], [720, 26], [810, 30], [870, 30], GLA_HIGHWAY_START
    ],
    halfWidth: 9,
    centerLine: true
  },
  {
    name: 'COASTAL HIGHWAY',
    pts: [[-760, 180], [-640, 300], [-460, 380], [-260, 420], [-60, 430], [140, 400],
      [320, 330], [470, 230], [560, 120], [600, 18]],
    halfWidth: 8,
    centerLine: true
  },
  {
    name: 'CITY LOOP',
    pts: [[-700, 330], [-560, 330], [-420, 330], [-420, 470], [-560, 500], [-700, 470]],
    closed: true,
    halfWidth: 6,
    centerLine: true
  },
  {
    name: 'CITY LINK',
    pts: [[-640, 260], [-620, 330], [-560, 400], [-520, 470]],
    halfWidth: 6,
    centerLine: true
  },
  {
    name: 'PALM AVENUE',
    pts: [[-700, 470], [-705, 525], [-620, 545], [-520, 545], [-435, 525], [-420, 470]],
    halfWidth: 6,
    centerLine: true
  },
  {
    name: 'VILLAGE LANE',
    pts: [[-720, 160], [-645, 172], [-575, 185], [-505, 238], [-458, 288], [-420, 330]],
    halfWidth: 4.2,
    centerLine: false,
    surface: 'dirt'
  },
  {
    name: 'LAKEVIEW DRIVE',
    pts: [[-240, -10], [-168, 92], [-98, 202], [-82, 328], [-162, 405], [-260, 420]],
    halfWidth: 5,
    centerLine: true
  },
  {
    name: 'SUMMIT ROAD',
    pts: [[430, 640], [518, 692], [618, 662], [682, 592], [642, 518], [560, 520]],
    halfWidth: 4.6,
    centerLine: true
  },
  ...CAMPUS_ROUTE_DEFS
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
    // Bridge only over an actual lake basin, not every dry dip below y=0.
    const wet = spaced.map((p, i) => isWater(p.x, p.z) && raw[i] < 0.4);
    // Deck height follows the smoothed shore height (clamped), instead of
    // snapping to one absolute height that approaches must dive/climb to.
    // Short campus streets keep a tight window; long rural routes smooth
    // over ~72 m so grades stay drivable without leaving the terrain.
    const win = ri >= 14 ? 4 : 18;
    const landSmooth = smoothArray(raw.map((h) => h + 0.3), win, def.closed);
    const target = raw.map((h, i) => (wet[i]
      ? Math.max(DECK_Y, Math.min(landSmooth[i], DECK_Y + 7))
      : h + 0.3));
    const smooth = smoothArray(target, win, def.closed);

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
      const halfWidth = def.halfWidth ?? ROAD_HALF;
      const s = {
        x: spaced[i].x,
        z: spaced[i].z,
        tx,
        tz,
        y,
        raw: raw[i],
        bridge: wet[i],
        route: ri,
        halfWidth
      };
      samples.push(s);

      const key = cellKey(Math.floor((s.x + HALF_WORLD) / CELL), Math.floor((s.z + HALF_WORLD) / CELL));
      if (!grid.has(key)) grid.set(key, []);
      grid.get(key).push(samples.length - 1);
    }
    routes.push({
      name: def.name, start, count: m, closed: def.closed,
      halfWidth: def.halfWidth ?? ROAD_HALF,
      centerLine: def.centerLine !== false,
      surface: def.surface || 'asphalt'
    });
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
        bridge: a.bridge && b.bridge,
        route: a.route,
        halfWidth: a.halfWidth ?? ROAD_HALF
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
  const roadHalf = s.halfWidth ?? ROAD_HALF;
  if (s.bridge) return d <= roadHalf + 0.6 ? s.y : raw;
  if (d <= roadHalf) return s.y;
  if (d < roadHalf + SHOULDER) {
    const t = (d - roadHalf) / SHOULDER;
    const k = t * t * (3 - 2 * t);
    return s.y + (raw - s.y) * k;
  }
  return raw;
}

// Height of the surface the tyres should actually touch (asphalt is lifted above terrain).
export function drivingHeight(x, z) {
  // City stunt ramp wedge (smoothstep profile, flush at the base).
  if (Math.abs(z - CITY_RAMP.z) <= CITY_RAMP.halfWidth &&
      x >= CITY_RAMP.xBase && x <= CITY_RAMP.xTop) {
    const t = (x - CITY_RAMP.xBase) / (CITY_RAMP.xTop - CITY_RAMP.xBase);
    const base = rawHeight(CITY_RAMP.xBase, CITY_RAMP.z);
    return base + CITY_RAMP.height * t * t * (3 - 2 * t) + 0.05;
  }
  const raw = rawHeight(x, z);
  const n = nearestRoad(x, z);
  if (!n) return raw;

  const { s, d } = n;
  const roadHalf = s.halfWidth ?? ROAD_HALF;
  if (s.bridge) return d <= roadHalf + 0.6 ? s.y + 0.3 : raw;
  if (d <= roadHalf) return s.y + 0.3;
  if (d < roadHalf + SHOULDER) {
    const t = (d - roadHalf) / SHOULDER;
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
export function buildRibbon(offA, offB, lift, surfaceFilter = null, opts = {}) {
  const pos = [];
  const uv = [];
  const idx = [];
  let base = 0;

  for (const r of routes) {
    if (surfaceFilter && (r.surface || 'asphalt') !== surfaceFilter) continue;
    const total = r.closed ? r.count + 1 : r.count;
    const start = base;
    const widthScale = (r.halfWidth ?? ROAD_HALF) / ROAD_HALF;
    for (let k = 0; k < total; k++) {
      const s = samples[r.start + (k % r.count)];
      const nx = -s.tz;
      const nz = s.tx;
      const vxA = s.x + nx * offA * widthScale;
      const vzA = s.z + nz * offA * widthScale;
      const vxB = s.x + nx * offB * widthScale;
      const vzB = s.z + nz * offB * widthScale;
      // Outer edges can hug the terrain so shoulders/skirts never float
      // as slabs over steep slopes (bridges keep deck height).
      const edgeA = opts.terrainEdgeA ?? (opts.terrainEdge && Math.abs(offA) > ROAD_HALF);
      const edgeB = opts.terrainEdgeB ?? (opts.terrainEdge && Math.abs(offB) > ROAD_HALF);
      const yA = edgeA && !s.bridge
        ? Math.min(s.y + lift, rawHeight(vxA, vzA) + (opts.edgeLift ?? 0.12)) : s.y + lift;
      const yB = edgeB && !s.bridge
        ? Math.min(s.y + lift, rawHeight(vxB, vzB) + (opts.edgeLift ?? 0.12)) : s.y + lift;
      pos.push(vxA, yA, vzA, vxB, yB, vzB);
      // World-scale UVs: u across the road in metres/8, v along arc length/8
      // so an 8 m asphalt tile keeps its size on every road width.
      uv.push(offA * widthScale / 8, (k * SAMPLE_SPACING) / 8,
              offB * widthScale / 8, (k * SAMPLE_SPACING) / 8);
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
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  if (opts.terrainEdge || opts.terrainEdgeA || opts.terrainEdgeB) {
    geo.computeVertexNormals();
  } else {
    const normals = new Float32Array(vertexCount * 3);
    for (let i = 0; i < vertexCount; i++) normals[i * 3 + 1] = 1;
    geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  }
  geo.setIndex(idx);
  return geo;
}

// Start on Delhi Road, facing the GLA University campus.
export function getSpawnPose() {
  const r = routes.find((route) => route.name === 'DELHI ROAD') || routes[0];
  // Spawn on Delhi Road a short drive west of the GLA Main Gate, facing east.
  const index = Math.max(0, Math.min(r.count - 1, Math.floor(r.count * 0.84)));
  const s = samples[r.start + index];
  return { x: s.x, z: s.z, yaw: Math.atan2(s.tx, s.tz) };
}

// Put the car back on the nearest road, pointing along it
export function getResetPose(x, z) {
  const n = nearestRoad(x, z);
  if (!n) return getSpawnPose();
  const s = n.s;
  return { x: s.x, z: s.z, yaw: Math.atan2(s.tx, s.tz) };
}
