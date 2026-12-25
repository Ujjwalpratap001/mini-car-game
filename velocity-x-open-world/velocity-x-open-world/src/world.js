import * as THREE from 'three';
import { WORLD_SIZE, DECK_Y, ROAD_HALF, SUN_DIR } from './config.js';
import { groundHeight, getSamples, getRoutes, buildRibbon } from './roads.js';
import { buildScenery } from './scenery.js';
import { buildCampus } from './campus.js';
import { buildExpansion } from './expansion.js';
import { makeNoise } from './noise.js';

const SKY_TOP = 0x2e6fc4;
const SKY_HORIZON = 0xf2cf9e; // warm late-afternoon horizon
const tint = makeNoise(77);
const tick = () => new Promise((r) => setTimeout(r, 16));

// ---------------- Terrain ----------------
function buildTerrain() {
  const RES = 500;
  const geo = new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE, RES, RES);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    pos.setY(i, groundHeight(pos.getX(i), pos.getZ(i)));
  }
  geo.computeVertexNormals();

  const nor = geo.attributes.normal;
  const colors = new Float32Array(pos.count * 3);
  const sand = new THREE.Color(0xcfbf8a);
  const mud = new THREE.Color(0x3d5b4a);
  const grass = new THREE.Color(0x4f7d3a);
  const grass2 = new THREE.Color(0x6e9a45);
  const rock = new THREE.Color(0x77716a);
  const snow = new THREE.Color(0xeef3f6);
  const c = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const h = pos.getY(i);
    const ny = nor.getY(i);

    if (h < -1.5) c.copy(mud);
    else if (h < 1.5) c.copy(sand);
    else c.copy(grass).lerp(grass2, tint.value(x * 0.02, z * 0.02));

    const rockMix = Math.max(ny < 0.74 ? (0.74 - ny) * 4 : 0, h > 62 ? (h - 62) / 25 : 0);
    c.lerp(rock, Math.min(1, rockMix));
    if (h > 95 && ny > 0.6) c.lerp(snow, Math.min(1, (h - 95) / 15));

    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }));
  mesh.receiveShadow = true;
  return mesh;
}

// ---------------- Roads ----------------
function buildRoads(scene) {
  const group = new THREE.Group();
  const side = (m) => { m.side = THREE.DoubleSide; return m; };

  const asphalt = new THREE.Mesh(
    buildRibbon(ROAD_HALF, -ROAD_HALF, 0.3),
    side(new THREE.MeshStandardMaterial({ color: 0x30343c, roughness: 0.92, polygonOffset: true, polygonOffsetFactor: -1 }))
  );
  asphalt.receiveShadow = true;
  group.add(asphalt);

  const gravelMat = side(new THREE.MeshStandardMaterial({ color: 0x8a8170, roughness: 1 }));
  group.add(new THREE.Mesh(buildRibbon(ROAD_HALF + 1.7, ROAD_HALF, 0.22), gravelMat));
  group.add(new THREE.Mesh(buildRibbon(-ROAD_HALF, -ROAD_HALF - 1.7, 0.22), gravelMat));

  const curbMat = side(new THREE.MeshStandardMaterial({ color: 0xb9b2a2, roughness: 0.9 }));
  group.add(new THREE.Mesh(buildRibbon(ROAD_HALF + 0.55, ROAD_HALF + 0.05, 0.34), curbMat));
  group.add(new THREE.Mesh(buildRibbon(-(ROAD_HALF + 0.05), -(ROAD_HALF + 0.55), 0.34), curbMat));

  const lineMat = side(new THREE.MeshStandardMaterial({ color: 0xe9edf2, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2 }));
  group.add(new THREE.Mesh(buildRibbon(ROAD_HALF - 0.45, ROAD_HALF - 0.25, 0.36), lineMat));
  group.add(new THREE.Mesh(buildRibbon(-(ROAD_HALF - 0.25), -(ROAD_HALF - 0.45), 0.36), lineMat));

  // Dashed centre line
  const samples = getSamples();
  const dashPositions = [];
  for (const r of getRoutes()) {
    if (r.centerLine === false) continue;
    for (let k = 0; k < r.count; k += 3) {
      const s = samples[r.start + k];
      if (!r.closed && k === r.count - 1) continue;
      dashPositions.push(s);
    }
  }
  const dashes = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.22, 0.03, 3.2),
    new THREE.MeshStandardMaterial({ color: 0xdfe3e8, roughness: 0.6 }),
    dashPositions.length
  );
  const dummy = new THREE.Object3D();
  dashPositions.forEach((s, i) => {
    dummy.position.set(s.x, s.y + 0.34, s.z);
    dummy.rotation.set(0, Math.atan2(s.tx, s.tz), 0);
    dummy.updateMatrix();
    dashes.setMatrixAt(i, dummy.matrix);
  });
  dashes.instanceMatrix.needsUpdate = true;
  group.add(dashes);

  // Bridge pillars
  const pillarMat = new THREE.MeshStandardMaterial({ color: 0xb9bfc8, roughness: 0.8 });
  const pillarGeo = new THREE.CylinderGeometry(1.4, 1.6, DECK_Y + 16, 10);
  for (let idx = 0; idx < samples.length; idx++) {
    // only every 12th bridge sample gets a pillar, keeping the count low
    const s = samples[idx];
    if (!s.bridge || idx % 12 !== 0) continue;
    const p = new THREE.Mesh(pillarGeo, pillarMat);
    p.position.set(s.x, (DECK_Y - 16) / 2, s.z);
    p.castShadow = true;
    group.add(p);
  }

  scene.add(group);
}

// ---------------- Lakes ----------------
function buildWater(scene) {
  const seg = 96;
  const geo = new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE, seg, seg);
  geo.rotateX(-Math.PI / 2);
  const base = Float32Array.from(geo.attributes.position.array);
  const mat = new THREE.MeshStandardMaterial({
    color: 0x2fb7c9,
    roughness: 0.08,
    metalness: 0.05,
    transparent: true,
    opacity: 0.88,
    envMapIntensity: 1.2
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  scene.add(mesh);

  let updateAccumulator = 0;
  return {
    // Water animation does not need a full vertex/normal rebuild every render frame.
    update(t, dt) {
      updateAccumulator += dt;
      if (updateAccumulator < 1 / 24) return;
      updateAccumulator %= 1 / 24;

      const p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = base[i * 3];
        const z = base[i * 3 + 2];
        const y = 0.16 * Math.sin(x * 0.021 + t * 1.3) * Math.cos(z * 0.017 - t * 0.8) +
          0.06 * Math.sin((x + z) * 0.05 + t * 2.1);
        p.setY(i, y);
      }
      p.needsUpdate = true;
      geo.computeVertexNormals();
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
      horizon: { value: new THREE.Color(SKY_HORIZON) },
      sunDir: { value: SUN_DIR.clone() }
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
      uniform vec3 horizon;
      uniform vec3 sunDir;
      varying vec3 vDir;
      void main() {
        float h = clamp(vDir.y, 0.0, 1.0);
        vec3 col = mix(horizon, top, pow(h, 0.55));
        float s = max(dot(normalize(vDir), normalize(sunDir)), 0.0);
        col += vec3(1.0, 0.9, 0.7) * pow(s, 64.0) * 0.6;
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }
    `
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(2400, 32, 16), mat);
  mesh.renderOrder = -1;
  scene.add(mesh);
  return mesh;
}

function buildClouds(scene) {
  const CLOUDS = 40;
  const BLOBS = 6;
  const geo = new THREE.IcosahedronGeometry(1, 1);
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff, roughness: 1, emissive: 0xffffff, emissiveIntensity: 0.12
  });
  const mesh = new THREE.InstancedMesh(geo, mat, CLOUDS * BLOBS);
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
        sx: 22 + Math.sin(i + b * 5) * 8,
        sy: 9 + Math.cos(i * 2 + b) * 3,
        sz: 16 + Math.sin(b * 3 + i) * 5
      });
    }
    clouds.push({
      x: -2000 + ((i * 977) % 4000),
      y: 190 + ((i * 37) % 80),
      z: -1800 + ((i * 1313) % 3600),
      wind: 6 + (i % 5) * 1.5,
      blobs
    });
  }

  const m = new THREE.Matrix4();
  const p = new THREE.Vector3();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();

  return {
    update(dt) {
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
  onProgress(0.05, 'Shaping mountains and lakes…');
  await tick();
  scene.add(buildTerrain());

  onProgress(0.3, 'Laying highways and bridges…');
  await tick();
  buildRoads(scene);

  onProgress(0.5, 'Building the GLA University campus…');
  await tick();
  buildCampus(scene);

  onProgress(0.58, 'Building the city and cable-stayed bridge…');
  await tick();
  buildExpansion(scene);

  onProgress(0.62, 'Filling the lakes…');
  await tick();
  const water = buildWater(scene);

  onProgress(0.68, 'Planting forests and rocks…');
  await tick();
  buildScenery(scene);

  onProgress(0.9, 'Painting the sky…');
  await tick();
  const sky = buildSky(scene);
  const clouds = buildClouds(scene);
  scene.fog = new THREE.Fog(SKY_HORIZON, 230, 1200);

  onProgress(1, 'Ready');
  await tick();

  return {
    update(t, dt, camPos) {
      water.update(t, dt);
      clouds.update(dt);
      sky.position.copy(camPos);
    }
  };
}
