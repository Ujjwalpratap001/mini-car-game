import * as THREE from 'three';
import { getRoutes, getSamples, groundHeight } from './roads.js';

// Living world: left-hand AI traffic on the road network, pedestrians on
// sidewalks, and working traffic lights in Velocity City. Lightweight:
// simple models, shared materials, distance culling, no per-frame allocation
// beyond a few reused vectors.

const TRAFFIC_ROUTES = [
  { name: 'DELHI ROAD', count: 5, speed: [11, 16] },
  { name: 'COASTAL HIGHWAY', count: 4, speed: [12, 17] },
  { name: 'HIGHWAY RING', count: 5, speed: [13, 18] },
  { name: 'CITY LOOP', count: 4, speed: [7, 10] },
  { name: 'PALM AVENUE', count: 2, speed: [6, 9] },
  { name: 'LAKE ROAD', count: 2, speed: [8, 12] },
  { name: 'LAKEVIEW DRIVE', count: 1, speed: [7, 10] },
  { name: 'VILLAGE LANE', count: 1, speed: [4, 6] },
  { name: 'SUMMIT ROAD', count: 1, speed: [6, 9] },
  { name: 'LAKESIDE BRIDGE', count: 1, speed: [10, 14] }
];
const CAR_COLORS_TRAFFIC = [0xc8ccd2, 0x8fa3b8, 0xb3202e, 0x24586b, 0xf2f4f7, 0x3a3f47, 0xc9a24d, 0x5d8f3e, 0xe8e2d5, 0x7a4a8f];

function routeData(name) {
  const route = getRoutes().find((r) => r.name === name);
  if (!route) return null;
  const samples = getSamples();
  return { route, samples: Array.from({ length: route.count }, (_, k) => samples[route.start + k]) };
}

// Shared geometries/materials across all traffic cars (was: fresh copies
// per car, ~300 meshes with unique materials).
const SHARED = {
  glass: new THREE.MeshStandardMaterial({ color: 0x14222f, roughness: 0.16, metalness: 0.3 }),
  dark: new THREE.MeshStandardMaterial({ color: 0x14161b, roughness: 0.8 }),
  wheelGeo: new THREE.CylinderGeometry(0.34, 0.34, 0.24, 12).rotateZ(Math.PI / 2),
  wheelMat: new THREE.MeshStandardMaterial({ color: 0x111317, roughness: 0.92 }),
  green: new THREE.MeshStandardMaterial({ color: 0x1f7a4d, roughness: 0.55 }),
  yellow: new THREE.MeshStandardMaterial({ color: 0xf2c230, roughness: 0.5 }),
  paintCache: new Map(),
  geoCache: new Map()
};
function sharedGeo(key, make) {
  if (!SHARED.geoCache.has(key)) SHARED.geoCache.set(key, make());
  return SHARED.geoCache.get(key);
}
function paintMat(color) {
  if (!SHARED.paintCache.has(color)) {
    SHARED.paintCache.set(color,
      new THREE.MeshPhysicalMaterial({ color, metalness: 0.18, roughness: 0.38, clearcoat: 0.7 }));
  }
  return SHARED.paintCache.get(color);
}

function buildTrafficCar(kind, color, headMat, tailMat) {
  const g = new THREE.Group();
  const paint = paintMat(color);
  const glass = SHARED.glass;
  const dark = SHARED.dark;
  const wheels = [];
  const wheelGeo = SHARED.wheelGeo;
  const wheelMat = SHARED.wheelMat;
  const addWheel = (x, z, r = 0.34) => {
    const w = new THREE.Mesh(wheelGeo, wheelMat);
    w.scale.setScalar(r / 0.34);
    w.position.set(x, r, z);
    g.add(w); // wheels don't cast (shadow pass cost)
    wheels.push(w);
  };
  if (kind === 'rickshaw') {
    const green = SHARED.green;
    const yellow = SHARED.yellow;
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.75, 2.5), green);
    body.position.y = 0.72;
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.75, 1.7), yellow);
    canopy.position.set(0, 1.45, -0.3);
    const screen = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.7, 0.08), glass);
    screen.position.set(0, 1.35, 0.72);
    screen.rotation.x = -0.25;
    body.castShadow = canopy.castShadow = true;
    g.add(body, canopy, screen);
    addWheel(0, 1.15, 0.28);
    addWheel(-0.62, -0.85, 0.3);
    addWheel(0.62, -0.85, 0.3);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), headMat);
    head.position.set(0, 0.85, 1.28);
    g.add(head);
    return { group: g, wheels, length: 2.6 };
  }
  const tall = kind === 'suv';
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.82, tall ? 0.78 : 0.6, 4.35), paint);
  body.position.y = tall ? 0.78 : 0.62;
  body.castShadow = true;
  const cabin = new THREE.Mesh(
    new THREE.BoxGeometry(1.64, tall ? 0.72 : 0.54, tall ? 2.7 : 2.15), glass);
  cabin.position.set(0, tall ? 1.5 : 1.16, tall ? -0.25 : -0.18);
  cabin.castShadow = true;
  g.add(body, cabin);
  for (const side of [-1, 1]) {
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.13, 0.07), headMat);
    head.position.set(side * 0.58, tall ? 0.95 : 0.78, 2.18);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.07), tailMat);
    tail.position.set(side * 0.58, tall ? 0.98 : 0.8, -2.18);
    g.add(head, tail);
    addWheel(side * 0.86, 1.42, tall ? 0.4 : 0.34);
    addWheel(side * 0.86, -1.42, tall ? 0.4 : 0.34);
  }
  const bumper = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.22, 0.16), dark);
  bumper.position.set(0, 0.38, 2.2);
  g.add(bumper);
  return { group: g, wheels, length: 4.4 };
}

export function buildLivingWorld(scene) {
  const group = new THREE.Group();
  group.name = 'LivingWorld';
  scene.add(group);

  const headMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffe9b8, emissiveIntensity: 1.2 });
  const tailMat = new THREE.MeshStandardMaterial({ color: 0xff2b3d, emissive: 0xff0022, emissiveIntensity: 1.1 });

  // ----- Traffic agents -----
  const agents = [];
  let seed = 31415;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (const def of TRAFFIC_ROUTES) {
    const data = routeData(def.name);
    if (!data) continue;
    for (let i = 0; i < def.count; i++) {
      const kind = def.name === 'VILLAGE LANE' || (def.name === 'CITY LOOP' && i === 0)
        ? 'rickshaw' : (i % 3 === 2 ? 'suv' : 'sedan');
      const built = buildTrafficCar(kind, CAR_COLORS_TRAFFIC[agents.length % CAR_COLORS_TRAFFIC.length], headMat, tailMat);
      group.add(built.group);
      agents.push({
        ...built,
        data,
        routeName: def.name,
        dist: rnd() * data.samples.length * 2,
        dir: i % 2 === 0 ? 1 : -1,
        cruise: def.speed[0] + rnd() * (def.speed[1] - def.speed[0]),
        speed: 0,
        x: 0, z: 0, yaw: 0,
        phase: rnd() * 10
      });
    }
  }

  // ----- Traffic lights (Velocity City junctions) -----
  const lights = [];
  const lightSpots = [
    { x: -712, z: 318, yaw: Math.PI }, { x: -408, z: 318, yaw: Math.PI },
    { x: -712, z: 512, yaw: 0 }, { x: -408, z: 512, yaw: 0 }
  ];
  for (const spot of lightSpots) {
    const y = groundHeight(spot.x, spot.z);
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.18, 5.6, 8),
      new THREE.MeshStandardMaterial({ color: 0x333a42, metalness: 0.6, roughness: 0.4 }));
    pole.position.set(spot.x, y + 2.8, spot.z);
    pole.castShadow = true;
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 1.5, 0.45),
      new THREE.MeshStandardMaterial({ color: 0x1c2026, roughness: 0.6 }));
    box.position.set(spot.x, y + 5.2, spot.z);
    box.rotation.y = spot.yaw;
    group.add(pole, box);
    const mats = {};
    ['red', 'yellow', 'green'].forEach((name, i) => {
      const colors = { red: 0xff3344, yellow: 0xffc230, green: 0x2ee66b };
      mats[name] = new THREE.MeshStandardMaterial({
        color: colors[name], emissive: colors[name], emissiveIntensity: 0.12
      });
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10), mats[name]);
      const fx = Math.sin(spot.yaw);
      const fz = Math.cos(spot.yaw);
      lamp.position.set(spot.x + fx * 0.26, y + 5.68 - i * 0.48, spot.z + fz * 0.26);
      group.add(lamp);
    });
    lights.push({ ...spot, mats });
    // Colliders registered by caller-side scenery grid would need import cycle care;
    // traffic-light poles are thin and at junctions, player collision is handled
    // through the dynamic collider list below.
  }

  // ----- Pedestrians (instanced bodies/heads/legs) -----
  const PED_PATHS = [
    // [x1,z1,x2,z2] sidewalk strolls
    [-680, 560, -450, 560],           // Palm Avenue
    [-690, 322, -430, 322],           // City north sidewalk
    [-632, 163, -558, 174],           // Village north sidewalk (clear of lane)
    [478, 44, 532, 44],               // Fuel station forecourt
    [838, 54, 884, 54],               // GLA gate south footpath (not crossing road)
    [985, -30, 985, 90],              // Campus main street
    [-168, 232, -168, 268]            // Lake pier shore
  ];
  const PED_COUNT = 34;
  const pedBody = new THREE.InstancedMesh(
    new THREE.CapsuleGeometry(0.21, 0.72, 4, 10),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 }), PED_COUNT);
  const pedHead = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.17, 12, 10),
    new THREE.MeshStandardMaterial({ color: 0xc89878, roughness: 0.7 }), PED_COUNT);
  const pedLegs = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.13, 0.78, 0.16),
    new THREE.MeshStandardMaterial({ color: 0x2e3440, roughness: 0.9 }), PED_COUNT * 2);
  pedBody.castShadow = pedHead.castShadow = true;
  pedBody.frustumCulled = pedHead.frustumCulled = pedLegs.frustumCulled = false;
  group.add(pedBody, pedHead, pedLegs);
  const pedColors = [0xe03a4d, 0x54a8ff, 0xf2c230, 0x2ee6a8, 0xf2f4f7, 0xff8a5c, 0xb49cff, 0x24586b];
  const peds = [];
  {
    const c = new THREE.Color();
    for (let i = 0; i < PED_COUNT; i++) {
      const path = PED_PATHS[i % PED_PATHS.length];
      peds.push({
        path, t: rnd(), dir: i % 2 ? 1 : -1,
        speed: 0.9 + rnd() * 0.7, phase: rnd() * 10,
        lane: (rnd() - 0.5) * 2.4
      });
      pedBody.setColorAt(i, c.set(pedColors[i % pedColors.length]));
    }
    if (pedBody.instanceColor) pedBody.instanceColor.needsUpdate = true;
  }

  let trafficLimit = agents.length;
  let pedFrame = 0;
  { // start hidden until first real update (far peds update infrequently)
    const d = new THREE.Object3D();
    d.position.set(0, -50, 0);
    d.scale.setScalar(0.001);
    d.updateMatrix();
    for (let i = 0; i < PED_COUNT; i++) {
      pedBody.setMatrixAt(i, d.matrix);
      pedHead.setMatrixAt(i, d.matrix);
      pedLegs.setMatrixAt(i * 2, d.matrix);
      pedLegs.setMatrixAt(i * 2 + 1, d.matrix);
    }
  }
  let pedLimit = PED_COUNT;
  const dummy = new THREE.Object3D();
  const colliders = [];

  function sampleAt(agent) {
    const samples = agent.data.samples;
    const total = samples.length * 2;
    let d = agent.dist % total;
    if (d < 0) d += total;
    const idx = Math.floor(d / 2) % samples.length;
    const frac = (d - idx * 2) / 2;
    const a = samples[idx];
    const b = samples[(idx + 1) % samples.length];
    return {
      x: a.x + (b.x - a.x) * frac,
      z: a.z + (b.z - a.z) * frac,
      y: a.y + (b.y - a.y) * frac,
      tx: a.tx, tz: a.tz, halfWidth: a.halfWidth ?? 5.5, bridge: a.bridge
    };
  }

  return {
    colliders,
    setCounts(traffic, pedsCount) {
      trafficLimit = Math.max(0, Math.min(agents.length, traffic));
      pedLimit = Math.max(0, Math.min(PED_COUNT, pedsCount));
      agents.forEach((a, i) => { a.group.visible = i < trafficLimit; });
    },
    update(t, dt, player, opts = {}) {
      const dark = opts.dark ?? 0;
      headMat.emissiveIntensity = 1.1 + dark * 3.2;
      tailMat.emissiveIntensity = 1.0 + dark * 1.6;

      // Traffic-light cycle: green 7s, yellow 1.5s, red 5.5s (offset per junction)
      const cycle = t % 14;
      const state = cycle < 7 ? 'green' : cycle < 8.5 ? 'yellow' : 'red';
      for (const light of lights) {
        for (const name of ['red', 'yellow', 'green']) {
          light.mats[name].emissiveIntensity = name === state ? 3.2 : 0.12;
        }
      }

      colliders.length = 0;
      agents.forEach((agent, i) => {
        if (i >= trafficLimit) return;
        // Far traffic updates at 4 Hz with accumulated dt; near traffic
        // (the only kind the player can see/interact with) every frame.
        const nearPlayer = !player ||
          Math.hypot(agent.x - player.x, agent.z - player.z) < 420;
        agent.acc = (agent.acc || 0) + dt;
        if (!nearPlayer && agent.acc < 0.25) return;
        const dtEff = agent.acc;
        agent.acc = 0;
        const s = sampleAt(agent);
        const fx = s.tx * agent.dir;
        const fz = s.tz * agent.dir;
        // Left-hand traffic: lane centre is left of travel direction
        const laneOff = Math.min(3.4, s.halfWidth * 0.46);
        const lx = fz;
        const lz = -fx;
        const x = s.x + lx * laneOff;
        const z = s.z + lz * laneOff;

        let target = agent.cruise;
        // Slow for the player ahead in the same lane
        if (player) {
          const dx = player.x - x;
          const dz = player.z - z;
          const ahead = dx * fx + dz * fz;
          const side = Math.abs(dx * lx + dz * lz);
          if (ahead > 0 && ahead < 26 && side < 2.6) {
            target = Math.min(target, Math.max(0, (ahead - 9) * 0.55));
          }
          // Gentle separation from the traffic car ahead on the same route
          // (near player only — O(n^2) for invisible cars is wasted work)
          for (const other of nearPlayer ? agents : []) {
            if (other === agent || other.data !== agent.data || other.dir !== agent.dir) continue;
            const odx = other.x - x;
            const odz = other.z - z;
            const oahead = odx * fx + odz * fz;
            if (oahead > 0 && oahead < 18 && Math.abs(odx * lx + odz * lz) < 2.4) {
              target = Math.min(target, Math.max(0, (oahead - 8) * 0.6));
            }
          }
        }
        // Stop at red lights near city junctions
        if (state !== 'green' && (agent.routeName === 'CITY LOOP' || agent.routeName === 'PALM AVENUE')) {
          for (const light of lights) {
            const dx = light.x - x;
            const dz = light.z - z;
            const ahead = dx * fx + dz * fz;
            if (ahead > 4 && ahead < 30 && Math.abs(dx * lx + dz * lz) < 9) {
              target = Math.min(target, Math.max(0, (ahead - 10) * 0.5));
            }
          }
        }
        const accel = target > agent.speed ? 2.4 : 5.5;
        agent.speed += Math.max(-accel * dtEff, Math.min(accel * dtEff, target - agent.speed));
        agent.dist += agent.dir * agent.speed * dtEff;
        const total = agent.data.samples.length * 2;
        if (!agent.data.route.closed) {
          if (agent.dist > total - 4) { agent.dist = total - 4; agent.dir = -1; }
          if (agent.dist < 4) { agent.dist = 4; agent.dir = 1; }
        }

        const ns = sampleAt(agent);
        const nfx = ns.tx * agent.dir;
        const nfz = ns.tz * agent.dir;
        const nlx = nfz;
        const nlz = -nfx;
        agent.x = ns.x + nlx * laneOff;
        agent.z = ns.z + nlz * laneOff;
        agent.yaw = Math.atan2(nfx, nfz);
        const far = player && Math.hypot(agent.x - player.x, agent.z - player.z) > 780;
        agent.group.visible = !far;
        agent.group.position.set(agent.x, ns.y + 0.3, agent.z);
        agent.group.rotation.y = agent.yaw;
        for (const w of agent.wheels) w.rotation.x -= (agent.speed * dtEff) / 0.34;
        if (!far) colliders.push({ x: agent.x, z: agent.z, r: agent.length * 0.42 });
      });
      for (const light of lights) colliders.push({ x: light.x, z: light.z, r: 0.55 });

      // Pedestrians stroll their paths, bobbing with a leg swing.
      // Far-away paths only refresh every 20th frame.
      pedFrame++;
      peds.forEach((ped, i) => {
        if (player && pedFrame % 20 !== 0) {
          const mx = (ped.path[0] + ped.path[2]) / 2;
          const mz = (ped.path[1] + ped.path[3]) / 2;
          if (Math.hypot(mx - player.x, mz - player.z) > 380) return;
        }
        if (i >= pedLimit) {
          dummy.position.set(0, -50, 0);
          dummy.scale.setScalar(0.001);
          dummy.rotation.set(0, 0, 0);
          dummy.updateMatrix();
          pedBody.setMatrixAt(i, dummy.matrix);
          pedHead.setMatrixAt(i, dummy.matrix);
          pedLegs.setMatrixAt(i * 2, dummy.matrix);
          pedLegs.setMatrixAt(i * 2 + 1, dummy.matrix);
          return;
        }
        const [x1, z1, x2, z2] = ped.path;
        const len = Math.hypot(x2 - x1, z2 - z1) || 1;
        ped.t += (ped.dir * ped.speed * dt) / len;
        if (ped.t > 1) { ped.t = 1; ped.dir = -1; }
        if (ped.t < 0) { ped.t = 0; ped.dir = 1; }
        const dx = (x2 - x1) / len;
        const dz = (z2 - z1) / len;
        const x = x1 + (x2 - x1) * ped.t + dz * ped.lane;
        const z = z1 + (z2 - z1) * ped.t - dx * ped.lane;
        const y = groundHeight(x, z);
        const bob = Math.abs(Math.sin(t * 5.2 + ped.phase)) * 0.05;
        const yaw = Math.atan2(dx * ped.dir, dz * ped.dir);
        dummy.scale.setScalar(1);
        dummy.rotation.set(0, yaw, 0);
        dummy.position.set(x, y + 1.02 + bob, z);
        dummy.updateMatrix();
        pedBody.setMatrixAt(i, dummy.matrix);
        dummy.position.set(x, y + 1.72 + bob, z);
        dummy.updateMatrix();
        pedHead.setMatrixAt(i, dummy.matrix);
        const swing = Math.sin(t * 5.2 + ped.phase) * 0.5;
        for (let leg = 0; leg < 2; leg++) {
          const side = leg === 0 ? -0.11 : 0.11;
          dummy.position.set(
            x + Math.cos(yaw) * side,
            y + 0.4,
            z - Math.sin(yaw) * side);
          dummy.rotation.set(leg === 0 ? swing : -swing, yaw, 0, 'YXZ');
          dummy.updateMatrix();
          pedLegs.setMatrixAt(i * 2 + leg, dummy.matrix);
        }
      });
      pedBody.instanceMatrix.needsUpdate = true;
      pedHead.instanceMatrix.needsUpdate = true;
      pedLegs.instanceMatrix.needsUpdate = true;
    }
  };
}
