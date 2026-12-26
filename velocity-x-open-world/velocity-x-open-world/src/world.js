import * as THREE from 'three';
import { WORLD_SIZE, DECK_Y, ROAD_HALF, SUN_DIR } from './config.js';
import { groundHeight, getSamples, getRoutes, buildRibbon } from './roads.js';
import { rawHeight } from './terrain.js';
import { buildScenery } from './scenery.js';
import { buildCampus } from './campus.js';
import { buildExpansion } from './expansion.js';
import { buildPlaces } from './places.js';
import { buildLivingWorld } from './traffic.js';
import { makeNoise } from './noise.js';
import { LAKES } from './terrain.js';
import { asphaltMaps, concreteMaps, dirtMaps, terrainDetailMap } from './textures.js';

// Time-of-day palettes. Sky, fog and lights are driven from these so the
// horizon always matches the fog colour (no silhouette seam).
export const TIME_OF_DAY = {
  day: {
    label: 'DAY', skyTop: 0x2f6fd0, skyMid: 0x7fb2e5, horizon: 0xdcebf2,
    sun: 0xfff2dc, sunIntensity: 3.4, hemiSky: 0xcfe6ff, hemiGround: 0x5d6b45,
    hemiIntensity: 0.95, exposure: 1.08, envIntensity: 0.6, fog: 0xdcebf2,
    cloud: 0xffffff, sunDir: [-0.45, 0.85, -0.3], stars: 0, darkness: 0
  },
  sunset: {
    label: 'SUNSET', skyTop: 0x3a5fa8, skyMid: 0x8fa8cf, horizon: 0xf6c98b,
    sun: 0xffc98a, sunIntensity: 3.1, hemiSky: 0xbdd4f2, hemiGround: 0x5a5c3e,
    hemiIntensity: 0.8, exposure: 1.14, envIntensity: 0.55, fog: 0xf0c795,
    cloud: 0xffe9d2, sunDir: [-0.72, 0.42, -0.4], stars: 0.12, darkness: 0.35
  },
  night: {
    label: 'NIGHT', skyTop: 0x060d24, skyMid: 0x12264a, horizon: 0x2c3e5e,
    sun: 0x9db8e8, sunIntensity: 0.55, hemiSky: 0x33456e, hemiGround: 0x1c2418,
    hemiIntensity: 0.5, exposure: 1.0, envIntensity: 0.3, fog: 0x1a2947,
    cloud: 0x5a6c8c, sunDir: [0.4, 0.7, 0.35], stars: 0.95, darkness: 1
  }
};
const SKY_TOP = TIME_OF_DAY.sunset.skyTop;
const SKY_HORIZON = TIME_OF_DAY.sunset.horizon;
const tint = makeNoise(77);
const tick = () => new Promise((r) => setTimeout(r, 16));

// ---------------- Terrain ----------------
function buildTerrain() {
  const RES = 256; // 15.6 m cells: smooth hills, ~131k tris for stable mobile fps
  const geo = new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE, RES, RES);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    pos.setY(i, groundHeight(pos.getX(i), pos.getZ(i)));
  }
  geo.computeVertexNormals();

  const nor = geo.attributes.normal;
  const colors = new Float32Array(pos.count * 3);
  const sand = new THREE.Color(0xc9b483);
  const mud = new THREE.Color(0x33503f);
  const grass = new THREE.Color(0x47742f);
  const grass2 = new THREE.Color(0x6d9c3e);
  const dry = new THREE.Color(0x9aa054);
  const rock = new THREE.Color(0x6e6a62);
  const snow = new THREE.Color(0xeef3f6);
  const c = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const h = pos.getY(i);
    const ny = nor.getY(i);

    if (h < -1.5) c.copy(mud);
    else if (h < 1.5) c.copy(sand);
    else {
      c.copy(grass).lerp(grass2, tint.value(x * 0.02, z * 0.02));
      // Dry Braj farmland patches in the flatter east/south surroundings
      const patch = tint.value(x * 0.004 + 40, z * 0.004 - 25);
      if (h < 26 && patch > 0.62) c.lerp(dry, Math.min(0.75, (patch - 0.62) * 2.2));
    }

    const rockMix = Math.max(ny < 0.74 ? (0.74 - ny) * 4 : 0, h > 62 ? (h - 62) / 25 : 0);
    c.lerp(rock, Math.min(1, rockMix));
    if (h > 95 && ny > 0.6) c.lerp(snow, Math.min(1, (h - 95) / 15));

    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
    vertexColors: true, map: terrainDetailMap(), roughness: 1
  }));
  mesh.receiveShadow = true;
  return mesh;
}

// ---------------- Roads ----------------
function buildRoads(scene) {
  const group = new THREE.Group();
  const side = (m) => { m.side = THREE.DoubleSide; return m; };

  const asphaltTex = asphaltMaps();
  const asphalt = new THREE.Mesh(
    buildRibbon(ROAD_HALF, -ROAD_HALF, 0.3, 'asphalt'),
    side(new THREE.MeshStandardMaterial({
      ...asphaltTex, roughness: 0.95, bumpScale: 0.12,
      polygonOffset: true, polygonOffsetFactor: -1
    }))
  );
  asphalt.receiveShadow = true;
  group.add(asphalt);
  const dirtRoad = new THREE.Mesh(
    buildRibbon(ROAD_HALF, -ROAD_HALF, 0.28, 'dirt'),
    side(new THREE.MeshStandardMaterial({ ...dirtMaps(), roughness: 1, polygonOffset: true, polygonOffsetFactor: -1 }))
  );
  dirtRoad.receiveShadow = true;
  group.add(dirtRoad);

  const gravelMat = side(new THREE.MeshStandardMaterial({ ...dirtMaps(), roughness: 1 }));
  group.add(new THREE.Mesh(buildRibbon(ROAD_HALF + 1.7, ROAD_HALF, 0.22, null, { terrainEdge: true }), gravelMat));
  group.add(new THREE.Mesh(buildRibbon(-ROAD_HALF, -ROAD_HALF - 1.7, 0.22, null, { terrainEdge: true }), gravelMat));
  // Embankment skirts: road edge down to the terrain, so mountain roads
  // sit in the hillside instead of floating above it.
  const skirtMat = side(new THREE.MeshStandardMaterial({ color: 0x4d5c3a, roughness: 1 }));
  const skirtR = new THREE.Mesh(buildRibbon(ROAD_HALF + 2.3, ROAD_HALF + 0.4, 0.24, null, { terrainEdge: true, edgeLift: 0.02 }), skirtMat);
  const skirtL = new THREE.Mesh(buildRibbon(-(ROAD_HALF + 0.4), -(ROAD_HALF + 2.3), 0.24, null, { terrainEdge: true, edgeLift: 0.02 }), skirtMat);
  skirtR.receiveShadow = skirtL.receiveShadow = true;
  group.add(skirtR, skirtL);

  const curbMat = side(new THREE.MeshStandardMaterial({ color: 0x8f887a, roughness: 0.92 }));
  group.add(new THREE.Mesh(buildRibbon(ROAD_HALF + 0.55, ROAD_HALF + 0.05, 0.34, null, { terrainEdgeA: true, edgeLift: 0.1 }), curbMat));
  group.add(new THREE.Mesh(buildRibbon(-(ROAD_HALF + 0.05), -(ROAD_HALF + 0.55), 0.34, null, { terrainEdgeB: true, edgeLift: 0.1 }), curbMat));

  const lineMat = side(new THREE.MeshStandardMaterial({ color: 0xd8dce0, roughness: 0.75, polygonOffset: true, polygonOffsetFactor: -2 }));
  group.add(new THREE.Mesh(buildRibbon(ROAD_HALF - 0.32, ROAD_HALF - 0.18, 0.345), lineMat));
  group.add(new THREE.Mesh(buildRibbon(-(ROAD_HALF - 0.18), -(ROAD_HALF - 0.32), 0.345), lineMat));

  // Dashed centre line
  const samples = getSamples();
  const dashPositions = [];
  for (const r of getRoutes()) {
    if (r.centerLine === false) continue;
    for (let k = 0; k < r.count; k += 3) {
      const s = samples[r.start + k];
      if (!r.closed && k === r.count - 1) continue;
      const ahead = samples[r.start + Math.min(r.count - 1, k + 2)];
      const behind = samples[r.start + Math.max(0, k - 2)];
      dashPositions.push({ s, grade: (ahead.y - behind.y) / 8 });
    }
  }
  const dashes = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.16, 0.025, 2.6),
    new THREE.MeshStandardMaterial({ color: 0xd4d8dc, roughness: 0.75 }),
    dashPositions.length
  );
  const dummy = new THREE.Object3D();
  dashPositions.forEach(({ s, grade }, i) => {
    dummy.position.set(s.x, s.y + 0.335, s.z);
    dummy.rotation.set(-Math.atan(grade), Math.atan2(s.tx, s.tz), 0, 'YXZ');
    dummy.updateMatrix();
    dashes.setMatrixAt(i, dummy.matrix);
  });
  dashes.instanceMatrix.needsUpdate = true;
  group.add(dashes);

  // Bridge pillars: one pair every ~20 m along each contiguous bridge
  // run, sized from the lake bed to the actual deck height at that
  // sample (the old fixed-height pillars stopped short of raised decks
  // and were placed by global index, leaving unsupported spans).
  const pillarSpots = [];
  for (const r of getRoutes()) {
    let run = 0;
    for (let k = 0; k < r.count; k++) {
      const s = samples[r.start + k];
      if (!s.bridge) { run = 0; continue; }
      if (run % 10 === 4) pillarSpots.push(s);
      run++;
    }
  }
  const pillars = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(1.25, 1.5, 1, 10),
    new THREE.MeshStandardMaterial({ color: 0xb9bfc8, roughness: 0.8 }),
    Math.max(1, pillarSpots.length * 2));
  let pi = 0;
  for (const s of pillarSpots) {
    for (const side of [-1, 1]) {
      const px = s.x - s.tz * side * (s.halfWidth - 0.8);
      const pz = s.z + s.tx * side * (s.halfWidth - 0.8);
      const top = s.y + 0.15;
      const bottom = Math.min(rawHeight(px, pz), -1) - 1.5;
      dummy.position.set(px, (top + bottom) / 2, pz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, top - bottom, 1);
      dummy.updateMatrix();
      pillars.setMatrixAt(pi++, dummy.matrix);
    }
  }
  pillars.count = pi;
  pillars.instanceMatrix.needsUpdate = true;
  pillars.frustumCulled = false;
  pillars.castShadow = true;
  group.add(pillars);

  scene.add(group);
}

// ---------------- Lakes ----------------
// Water is one disc per lake basin (not a world-size transparent plane):
// far less transparent overdraw, and the gentle wave animation only touches
// a few hundred vertices at 12 Hz instead of rebuilding 4k normals.
function buildWater(scene) {
  const mat = new THREE.MeshPhysicalMaterial({
    color: 0x146b84,
    roughness: 0.06,
    metalness: 0.02,
    transparent: true,
    opacity: 0.92,
    envMapIntensity: 1.9,
    clearcoat: 0.6,
    clearcoatRoughness: 0.12
  });
  const discs = [];
  for (const lake of LAKES) {
    const geo = new THREE.CircleGeometry(lake.r * 1.02, 40);
    geo.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(lake.x, 0, lake.z);
    mesh.receiveShadow = true;
    mesh.name = 'Water';
    scene.add(mesh);
    discs.push({ geo, base: Float32Array.from(geo.attributes.position.array), x: lake.x, z: lake.z });
  }

  let updateAccumulator = 0;
  return {
    update(t, dt) {
      updateAccumulator += dt;
      if (updateAccumulator < 1 / 12) return;
      updateAccumulator %= 1 / 12;
      for (const d of discs) {
        const p = d.geo.attributes.position;
        for (let i = 0; i < p.count; i++) {
          const x = d.base[i * 3] + d.x;
          const z = d.base[i * 3 + 2] + d.z;
          p.setY(i, 0.1 * Math.sin(x * 0.021 + t * 1.3) * Math.cos(z * 0.017 - t * 0.8));
        }
        p.needsUpdate = true;
      }
    }
  };
}

// ---------------- Sky and clouds ----------------
function buildSky(scene) {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      top: { value: new THREE.Color(SKY_TOP) },
      mid: { value: new THREE.Color(TIME_OF_DAY.sunset.skyMid) },
      horizon: { value: new THREE.Color(SKY_HORIZON) },
      sunDir: { value: SUN_DIR.clone() },
      sunColor: { value: new THREE.Color(0xffe3b0) }
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 top;
      uniform vec3 mid;
      uniform vec3 horizon;
      uniform vec3 sunDir;
      uniform vec3 sunColor;
      varying vec3 vDir;
      void main() {
        vec3 dir = normalize(vDir);
        float h = clamp(dir.y, -0.08, 1.0);
        vec3 col = mix(horizon, mid, smoothstep(0.0, 0.22, h));
        col = mix(col, top, smoothstep(0.18, 0.75, h));
        float s = max(dot(dir, normalize(sunDir)), 0.0);
        col += sunColor * pow(s, 24.0) * 0.38;          // warm glow around sun
        col += sunColor * pow(s, 350.0) * 1.6;          // sun disc (bloom source)
        col += horizon * pow(1.0 - abs(dir.y), 9.0) * 0.35; // horizon haze band
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }
    `
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(2400, 24, 12), mat);
  mesh.name = 'Sky';
  mesh.renderOrder = -1;
  scene.add(mesh);
  return mesh;
}

function buildClouds(scene) {
  const CLOUDS = 40;
  const BLOBS = 6;
  const geo = new THREE.IcosahedronGeometry(1, 1);
  const mat = new THREE.MeshStandardMaterial({
    color: 0xfff4e4, roughness: 1, emissive: 0xffe8cc, emissiveIntensity: 0.1,
    flatShading: true, fog: false, transparent: true, opacity: 0.84
  });
  const mesh = new THREE.InstancedMesh(geo, mat, CLOUDS * BLOBS);
  mesh.name = 'Clouds';
  mesh.frustumCulled = false;
  scene.add(mesh);

  const clouds = [];
  for (let i = 0; i < CLOUDS; i++) {
    const blobs = [];
    for (let b = 0; b < BLOBS; b++) {
      blobs.push({
        dx: (b - 2.5) * 14 + (Math.sin(i * 3 + b) * 6),
        dy: Math.sin(b * 1.7 + i) * 4,
        dz: Math.cos(b * 2.3 + i) * 10,
        sx: 30 + Math.sin(i + b * 5) * 9,
        sy: 17 + Math.cos(i * 2 + b) * 4,
        sz: 24 + Math.sin(b * 3 + i) * 7
      });
    }
    clouds.push({
      x: -2000 + ((i * 977) % 4000),
      y: 150 + ((i * 37) % 90),
      z: -1800 + ((i * 1313) % 3600),
      wind: 6 + (i % 5) * 1.5,
      blobs
    });
  }

  const m = new THREE.Matrix4();
  const p = new THREE.Vector3();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();

  let cloudAcc = 0;
  return {
    material: mat,
    update(dt) {
      cloudAcc += dt;
      if (cloudAcc < 1 / 15) return; // clouds drift slowly; 15 Hz is plenty
      dt = cloudAcc;
      cloudAcc = 0;
      let n = 0;
      for (const c of clouds) {
        c.x += c.wind * dt;
        if (c.x > 2100) c.x -= 4200;
        for (const b of c.blobs) {
          p.set(c.x + b.dx, c.y + b.dy, c.z + b.dz);
          s.set(b.sx, b.sy, b.sz);
          m.compose(p, q, s);
          mesh.setMatrixAt(n++, m);
        }
      }
      mesh.instanceMatrix.needsUpdate = true;
    }
  };
}

// ---------------- Public entry point ----------------
export async function buildWorld(scene, onProgress) {
  const t0 = performance.now();
  const step = (label) => console.log(`[vx] ${label} ${Math.round(performance.now() - t0)}ms`);
  onProgress(0.05, 'Shaping mountains and lakes…');
  await tick();
  scene.add(buildTerrain()); step('buildTerrain');

  onProgress(0.3, 'Laying highways and bridges…');
  await tick();
  buildRoads(scene); step('buildRoads');

  onProgress(0.5, 'Building the GLA University campus…');
  await tick();
  buildCampus(scene); step('buildCampus');

  onProgress(0.58, 'Building the city and cable-stayed bridge…');
  await tick();
  buildExpansion(scene); step('buildExpansion');

  onProgress(0.6, 'Building the village, palm streets and viewpoints…');
  await tick();
  buildPlaces(scene); step('buildPlaces');
  const living = buildLivingWorld(scene);

  onProgress(0.62, 'Filling the lakes…');
  await tick();
  const water = buildWater(scene);

  onProgress(0.68, 'Planting forests and rocks…');
  await tick();
  buildScenery(scene); step('buildScenery');

  // Distant mountain silhouettes on the horizon (fog does the blending)
  {
    const mMat = new THREE.MeshStandardMaterial({ color: 0x7d90a8, roughness: 1, flatShading: true });
    const snowMat = new THREE.MeshStandardMaterial({ color: 0xe8eef4, roughness: 0.9, flatShading: true });
    const peaks = [
      [-1500, -900, 420, 300], [-700, -1500, 520, 380], [300, -1550, 460, 330],
      [1250, -1100, 540, 400], [1600, -200, 430, 290], [1550, 800, 500, 360],
      [700, 1500, 470, 320], [-300, 1550, 520, 370], [-1400, 950, 450, 310],
      [-1600, 100, 400, 270]
    ];
    for (const [x, z, r, h0] of peaks) {
      const h = h0 * 0.62;
      const cone = new THREE.ConeGeometry(r, h, 9, 3);
      const cp = cone.attributes.position;
      for (let v = 0; v < cp.count; v++) {
        const vy = cp.getY(v);
        if (vy < h / 2 - 1) {
          const j = 1 + Math.sin(v * 12.9898) * 0.16;
          cp.setX(v, cp.getX(v) * j);
          cp.setZ(v, cp.getZ(v) * (2 - j));
        }
      }
      cone.computeVertexNormals();
      const peak = new THREE.Mesh(cone, mMat);
      peak.position.set(x * 1.25, h / 2 - 26, z * 1.25);
      peak.rotation.y = x * 0.01;
      scene.add(peak);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.2, h * 0.2, 7), snowMat);
      cap.position.set(x * 1.25, h - 26 - h * 0.1, z * 1.25);
      cap.rotation.y = peak.rotation.y;
      scene.add(cap);
    }
  }

  onProgress(0.9, 'Painting the sky…');
  await tick();
  const sky = buildSky(scene);
  const clouds = buildClouds(scene);
  scene.fog = new THREE.Fog(SKY_HORIZON, 230, 1200);

  onProgress(1, 'Ready');
  await tick();

  // Stars (fade in at night) and rain (weather setting)
  const starGeo = new THREE.BufferGeometry();
  {
    const pts = [];
    for (let i = 0; i < 900; i++) {
      const a = Math.random() * Math.PI * 2;
      const e = Math.asin(Math.random() * 0.95 + 0.05);
      pts.push(Math.cos(a) * Math.cos(e) * 2200, Math.sin(e) * 2200, Math.sin(a) * Math.cos(e) * 2200);
    }
    starGeo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  }
  const starMat = new THREE.PointsMaterial({
    color: 0xdfeaff, size: 2.4, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false
  });
  const stars = new THREE.Points(starGeo, starMat);
  stars.name = 'Stars';
  stars.frustumCulled = false;
  scene.add(stars);

  const RAIN_COUNT = 2600;
  const rainGeo = new THREE.BufferGeometry();
  const rainPos = new Float32Array(RAIN_COUNT * 3);
  for (let i = 0; i < RAIN_COUNT; i++) {
    rainPos[i * 3] = (Math.random() - 0.5) * 90;
    rainPos[i * 3 + 1] = Math.random() * 45;
    rainPos[i * 3 + 2] = (Math.random() - 0.5) * 90;
  }
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rainMat = new THREE.PointsMaterial({
    color: 0xaac8e8, size: 0.14, transparent: true, opacity: 0.55, depthWrite: false
  });
  const rain = new THREE.Points(rainGeo, rainMat);
  rain.name = 'Rain';
  rain.frustumCulled = false;
  rain.visible = false;
  scene.add(rain);

  function applyPalette(tod) {
    const u = sky.material.uniforms;
    u.top.value.set(tod.skyTop);
    u.mid.value.set(tod.skyMid);
    u.horizon.value.set(tod.horizon);
    u.sunColor.value.set(tod.sun);
    u.sunDir.value.set(tod.sunDir[0], tod.sunDir[1], tod.sunDir[2]).normalize();
    scene.fog.color.set(tod.fog);
    clouds.material.color.set(tod.cloud);
    clouds.material.emissive.set(tod.cloud);
    starMat.opacity = tod.stars ?? 0;
    return tod;
  }

  return {
    living,
    applyPalette,
    setTimeOfDay(name) {
      return applyPalette(TIME_OF_DAY[name] || TIME_OF_DAY.sunset);
    },
    update(t, dt, camPos, player = null, opts = {}) {
      water.update(t, dt);
      clouds.update(dt);
      sky.position.copy(camPos);
      stars.position.copy(camPos);
      living.update(t, dt, player, opts);
      rain.visible = !!opts.rain;
      if (opts.rain) {
        rain.position.set(camPos.x, camPos.y - 6, camPos.z);
        const p = rainGeo.attributes.position;
        for (let i = 0; i < RAIN_COUNT; i++) {
          let y = p.getY(i) - dt * 34;
          if (y < 0) y += 45;
          p.setY(i, y);
        }
        p.needsUpdate = true;
      }
    }
  };
}
