import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { groundHeight, nearestRoad, getSamples } from './roads.js';
import { ROAD_HALF, SHOULDER, HALF_WORLD, GLA_CAMPUS_BOUNDS } from './config.js';
import { mulberry32 } from './noise.js';

// ---------- Collision grid for trees, rocks and houses ----------
const COLLIDER_CELL = 30;
const colliderGrid = new Map();

function colliderKey(cx, cz) {
  return (cx + 200) * 1000 + (cz + 200);
}

export function addCollider(x, z, r) {
  const key = colliderKey(Math.floor(x / COLLIDER_CELL), Math.floor(z / COLLIDER_CELL));
  if (!colliderGrid.has(key)) colliderGrid.set(key, []);
  colliderGrid.get(key).push({ x, z, r });
}

// Oriented-box collider for buildings: half extents along the building's local
// x/z axes, rotated by yaw. Registered in every grid cell the box can reach so
// nearbyColliders() finds it from any side. This replaces the old huge
// circular building colliders that blocked roads near buildings.
export function addBoxCollider(x, z, halfW, halfD, yaw = 0) {
  const reach = Math.hypot(halfW, halfD);
  const collider = { x, z, r: reach, box: true, halfW, halfD, yaw };
  const x0 = Math.floor((x - reach) / COLLIDER_CELL);
  const x1 = Math.floor((x + reach) / COLLIDER_CELL);
  const z0 = Math.floor((z - reach) / COLLIDER_CELL);
  const z1 = Math.floor((z + reach) / COLLIDER_CELL);
  for (let cx = x0; cx <= x1; cx++) {
    for (let cz = z0; cz <= z1; cz++) {
      const key = colliderKey(cx, cz);
      if (!colliderGrid.has(key)) colliderGrid.set(key, []);
      colliderGrid.get(key).push(collider);
    }
  }
  return collider;
}

export function nearbyColliders(x, z, radius) {
  const out = [];
  const seen = new Set();
  const x0 = Math.floor((x - radius) / COLLIDER_CELL);
  const x1 = Math.floor((x + radius) / COLLIDER_CELL);
  const z0 = Math.floor((z - radius) / COLLIDER_CELL);
  const z1 = Math.floor((z + radius) / COLLIDER_CELL);
  for (let cx = x0; cx <= x1; cx++) {
    for (let cz = z0; cz <= z1; cz++) {
      const list = colliderGrid.get(colliderKey(cx, cz));
      if (list) for (const c of list) if (!seen.has(c)) { seen.add(c); out.push(c); }
    }
  }
  return out;
}

// ---------- Placement helper ----------
// Returns height and slope if a spot is dry, fairly flat and far enough from the road
function placeable(x, z, minRoadDist) {
  const h = groundHeight(x, z);
  if (h < 1.2) return null;
  const n = nearestRoad(x, z);
  // Clearance is relative to the actual road half-width: fixed offsets
  // based on ROAD_HALF let rocks/bushes spawn on the 18 m Delhi Road.
  if (n && n.d < Math.max(minRoadDist, (n.s.halfWidth ?? ROAD_HALF) + 2.5)) return null;
  const d = 2.5;
  const slope = Math.max(
    Math.abs(groundHeight(x + d, z) - h),
    Math.abs(groundHeight(x, z + d) - h)
  ) / d;
  return { h, slope };
}

function mergeAll(geos) {
  return mergeGeometries(geos.map((g) => (g.index ? g.toNonIndexed() : g)), false);
}

function makeInstanced(geo, mat, items, colored, castShadow = true) {
  const mesh = new THREE.InstancedMesh(geo, mat, Math.max(1, items.length));
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const p = new THREE.Vector3();
  const sc = new THREE.Vector3();
  const c = new THREE.Color();
  items.forEach((it, i) => {
    p.set(it.x, it.y, it.z);
    q.setFromAxisAngle(up, it.ry);
    sc.set(it.sx, it.sy, it.sx);
    m.compose(p, q, sc);
    mesh.setMatrixAt(i, m);
    if (colored) mesh.setColorAt(i, c.set(it.color));
  });
  mesh.count = items.length;
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false; // perf.js chunks these and enables culling
  return mesh;
}

function inCampusBounds(x, z) {
  return x >= GLA_CAMPUS_BOUNDS.minX && x <= GLA_CAMPUS_BOUNDS.maxX &&
    z >= GLA_CAMPUS_BOUNDS.minZ && z <= GLA_CAMPUS_BOUNDS.maxZ;
}

function pick(rng, list) {
  return list[Math.floor(rng() * list.length)];
}

function buildHouse(rng) {
  const group = new THREE.Group();
  const walls = [0xf1e6d0, 0xd9c3a0, 0xe8dcc4, 0xb9d3c6, 0xc7d6e8];
  const roofs = [0x9c3d2c, 0x6b4a36, 0x3a5a6e];
  const wallMat = new THREE.MeshStandardMaterial({ color: pick(rng, walls), roughness: 0.85 });
  const roofMat = new THREE.MeshStandardMaterial({ color: pick(rng, roofs), roughness: 0.7 });
  const trim = new THREE.MeshStandardMaterial({ color: 0x2b2f36, roughness: 0.8 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x9fd4ea, roughness: 0.2, metalness: 0.2 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(7, 4.4, 6), wallMat);
  body.position.y = 2.2;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  const roof = new THREE.Mesh(new THREE.ConeGeometry(5.2, 2.8, 4), roofMat);
  roof.rotation.y = Math.PI / 4;
  roof.position.y = 5.8;
  roof.castShadow = true;
  group.add(roof);

  const door = new THREE.Mesh(new THREE.BoxGeometry(1.2, 2.2, 0.1), trim);
  door.position.set(0, 1.1, 3.03);
  group.add(door);

  for (const x of [-2.2, 2.2]) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.1, 0.1), glass);
    win.position.set(x, 2.6, 3.03);
    group.add(win);
  }
  return group;
}

export function buildScenery(scene) {
  const rng = mulberry32(4242);
  const samples = getSamples();

  // ---------- Trees ----------
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5a4130, roughness: 0.95 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, flatShading: true });

  const pineTrunk = new THREE.CylinderGeometry(0.22, 0.3, 3.4, 6).translate(0, 1.7, 0);
  const pineFoliage = mergeAll([
    new THREE.ConeGeometry(2.7, 4.6, 9).translate(0, 4.2, 0),
    new THREE.ConeGeometry(2.05, 4.0, 9).translate(0, 6.2, 0),
    new THREE.ConeGeometry(1.3, 3.2, 8).translate(0, 8.2, 0)
  ]);
  const roundTrunk = new THREE.CylinderGeometry(0.24, 0.32, 3, 6).translate(0, 1.5, 0);
  const roundBlob = (r, x, y, z) => {
    const g = new THREE.IcosahedronGeometry(r, 0);
    g.scale(1, 0.74, 1);
    g.translate(x, y, z);
    return g;
  };
  const roundFoliage = mergeAll([
    roundBlob(2.4, 0, 4.7, 0), roundBlob(1.7, 1.2, 5.7, 0.5),
    roundBlob(1.5, -1.3, 5.4, -0.4), roundBlob(1.2, 0.1, 6.4, -0.6)
  ]);

  const pineColors = [0x1f4d33, 0x2a5e3a, 0x30683e, 0x1c4a3c];
  const roundColors = [0x2f6426, 0x3a752c, 0x478233, 0x2a5c24, 0x548c38];
  const pines = [];
  const rounds = [];
  const trees = [];

  for (let i = 0; i < 22000 && pines.length + rounds.length < 2400; i++) {
    const x = (rng() * 2 - 1) * HALF_WORLD * 0.96;
    const z = (rng() * 2 - 1) * HALF_WORLD * 0.96;
    if (inCampusBounds(x, z)) continue;
    const p = placeable(x, z, ROAD_HALF + SHOULDER + 4);
    if (!p || p.slope > 0.75 || p.h > 125) continue;

    const isPine = p.h > 22 ? rng() < 0.9 : rng() < 0.25;
    const s = 0.8 + rng() * 0.7;
    const item = {
      x, y: p.h, z, sx: s, sy: s * (0.85 + rng() * 0.4), ry: rng() * Math.PI * 2,
      color: isPine ? pick(rng, pineColors) : pick(rng, roundColors)
    };
    (isPine ? pines : rounds).push(item);
    trees.push(item);
    addCollider(x, z, 0.9 * s);
  }

  scene.add(makeInstanced(pineTrunk, trunkMat, pines, false));
  scene.add(makeInstanced(pineFoliage, leafMat, pines, true));
  scene.add(makeInstanced(roundTrunk, trunkMat, rounds, false));
  scene.add(makeInstanced(roundFoliage, leafMat, rounds, true));

  // ---------- Bushes and flowers along the roadside ----------
  const bushes = [];
  for (let i = 0; i < 1600 && bushes.length < 900; i++) {
    const s = samples[Math.floor(rng() * samples.length)];
    if (s.bridge) continue;
    const side = rng() < 0.5 ? 1 : -1;
    const off = ROAD_HALF + 1.5 + rng() * 18;
    const x = s.x - s.tz * side * off;
    const z = s.z + s.tx * side * off;
    const p = placeable(x, z, ROAD_HALF + 1.2);
    if (!p) continue;
    const sc = 0.9 + rng() * 0.9;
    bushes.push({
      x, y: p.h - 0.15, z, sx: sc, sy: sc * (0.6 + rng() * 0.4), ry: rng() * 6.28,
      color: new THREE.Color().setHSL(0.22 + rng() * 0.08, 0.45, 0.28 + rng() * 0.12).getHex()
    });
  }
  scene.add(makeInstanced(
    new THREE.IcosahedronGeometry(1, 0),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 }),
    bushes, true, false
  ));

  const flowers = [];
  const flowerColors = [0xfff06a, 0xff7fb3, 0xffffff, 0xb49cff, 0xff9b4a];
  for (let i = 0; i < 1400 && flowers.length < 500; i++) {
    const s = samples[Math.floor(rng() * samples.length)];
    if (s.bridge) continue;
    const side = rng() < 0.5 ? 1 : -1;
    const off = ROAD_HALF + 2 + rng() * 14;
    const x = s.x - s.tz * side * off;
    const z = s.z + s.tx * side * off;
    const p = placeable(x, z, ROAD_HALF + 1.5);
    if (!p || p.slope > 0.3) continue;
    flowers.push({ x, y: p.h + 0.08, z, sx: 0.55, sy: 0.4, ry: 0, color: pick(rng, flowerColors) });
  }
  scene.add(makeInstanced(
    new THREE.SphereGeometry(0.28, 6, 4),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 }),
    flowers, true, false
  ));

  // ---------- Rocks on slopes and mountains ----------
  const rocks = [];
  const rockColors = [0x8b877e, 0x6f6b64, 0x5e5a54, 0x9c978b];
  for (let i = 0; i < 4000 && rocks.length < 500; i++) {
    const x = (rng() * 2 - 1) * HALF_WORLD * 0.96;
    const z = (rng() * 2 - 1) * HALF_WORLD * 0.96;
    if (inCampusBounds(x, z)) continue;
    const p = placeable(x, z, ROAD_HALF + 3);
    if (!p || (p.slope < 0.3 && p.h < 70)) continue;
    const s = 0.8 + rng() * 2.4;
    rocks.push({
      x, y: p.h - 0.45 * s, z, // sunk into slope, never floating sx: s, sy: s * (0.5 + rng() * 0.6), ry: rng() * 6.28,
      color: pick(rng, rockColors)
    });
    if (s > 1.7) addCollider(x, z, 1.2 * s);
  }
  scene.add(makeInstanced(
    new THREE.DodecahedronGeometry(1, 0),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 }),
    rocks, true
  ));

  // ---------- Houses facing the highways ----------
  let houses = 0;
  for (let i = 0; i < 3000 && houses < 16; i++) {
    const s = samples[Math.floor(rng() * samples.length)];
    if (s.bridge) continue;
    const side = rng() < 0.5 ? 1 : -1;
    const off = ROAD_HALF + SHOULDER + 8 + rng() * 10;
    const nx = -s.tz * side;
    const nz = s.tx * side;
    const x = s.x + nx * off;
    const z = s.z + nz * off;
    if (inCampusBounds(x, z)) continue;
    const p = placeable(x, z, ROAD_HALF + SHOULDER + 4);
    if (!p || p.slope > 0.12) continue;

    const house = buildHouse(rng);
    house.position.set(x, p.h, z);
    // Front of the house faces the road
    house.rotation.y = Math.atan2(-nx, -nz);
    scene.add(house);
    addCollider(x, z, 4.6);
    houses++;
  }

  return { treeCount: trees.length };
}
