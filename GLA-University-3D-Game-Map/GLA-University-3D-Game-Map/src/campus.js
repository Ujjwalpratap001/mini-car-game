import * as THREE from 'three';
import { MAP, pxToWorld, pxPointToVec } from './geo.js';
import { getRoutes, getSamples, nearestRoad } from './roads.js';
import { addCollider } from './scenery.js';
import { makeWindowTexture } from './textures.js';

// Builds ground, roads, green areas, buildings, the gate and trees.
// Every building also registers a circular collider so the car cannot drive through it.
export function buildCampus(scene) {
  // Ground: surrounding fields
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(3000, 3000),
    new THREE.MeshStandardMaterial({ color: 0x8c9b5a, roughness: 1 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  // Green areas
  for (const g of MAP.green_areas) {
    const shape = new THREE.Shape();
    g.points.forEach((p, i) => {
      const w = pxToWorld(p[0], p[1]);
      if (i === 0) shape.moveTo(w.x, w.z);
      else shape.lineTo(w.x, w.z);
    });
    const mesh = new THREE.Mesh(
      new THREE.ShapeGeometry(shape),
      new THREE.MeshStandardMaterial({ color: 0x6fae4f, roughness: 1, side: THREE.DoubleSide })
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = 0.03;
    mesh.receiveShadow = true;
    scene.add(mesh);
  }

  // Roads: asphalt, edge lines, centre dashes
  const asphalt = new THREE.MeshStandardMaterial({ color: 0x33373f, roughness: 0.92, side: THREE.DoubleSide });
  const lines = new THREE.MeshStandardMaterial({ color: 0xeef1f4, roughness: 0.6, side: THREE.DoubleSide });
  const samples = getSamples();
  for (const r of getRoutes()) {
    const pos = [];
    const idx = [];
    const hw = r.halfWidth;
    for (let k = 0; k < r.count; k++) {
      const s = samples[r.start + k];
      const nx = -s.tz;
      const nz = s.tx;
      pos.push(s.x + nx * hw, 0.2, s.z + nz * hw, s.x - nx * hw, 0.2, s.z - nz * hw);
      if (k < r.count - 1) {
        const a = 2 * k;
        idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const road = new THREE.Mesh(geo, asphalt);
    road.receiveShadow = true;
    scene.add(road);

    // edge lines: thin white strips just inside each road edge
    const edge = (off) => {
      const p = [];
      const ii = [];
      for (let k = 0; k < r.count; k++) {
        const s = samples[r.start + k];
        const cx = s.x + -s.tz * off;
        const cz = s.z + s.tx * off;
        p.push(cx - -s.tz * 0.12, 0.25, cz - s.tx * 0.12);
        p.push(cx + -s.tz * 0.12, 0.25, cz + s.tx * 0.12);
        if (k < r.count - 1) { const a = 2 * k; ii.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
      g.setIndex(ii);
      g.computeVertexNormals();
      return new THREE.Mesh(g, lines);
    };
    scene.add(edge(hw - 0.4), edge(-(hw - 0.4)));
  }

  // Buildings
  const wallsTex = makeWindowTexture();
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x8a8175, roughness: 0.9 });
  const buildingInfo = [];
  for (const b of MAP.buildings) {
    const c = pxToWorld(b.center_px[0], b.center_px[1]);
    const tex = wallsTex.clone();
    tex.needsUpdate = true;
    tex.repeat.set(Math.max(1, b.width_m / 4), Math.max(1, b.height_m / 4));
    const wallMat = new THREE.MeshStandardMaterial({ color: b.color, map: tex, roughness: 0.85 });
    const mats = [wallMat, wallMat, roofMat, roofMat, wallMat, wallMat];
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(b.width_m, b.height_m, b.depth_m), mats);
    mesh.position.set(c.x, b.height_m / 2, c.z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);

    // Rooftop water tank for the larger blocks
    if (b.height_m >= 14) {
      const tank = new THREE.Mesh(
        new THREE.CylinderGeometry(1.8, 1.8, 2.6, 12),
        new THREE.MeshStandardMaterial({ color: 0x5b6670, roughness: 0.7 })
      );
      tank.position.set(c.x + b.width_m * 0.25, b.height_m + 1.3, c.z);
      tank.castShadow = true;
      scene.add(tank);
    }

    const r = Math.hypot(b.width_m / 2, b.depth_m / 2) * 0.85;
    addCollider(c.x, c.z, r);
    buildingInfo.push({ name: b.name, x: c.x, z: c.z, r, height: b.height_m });
  }

  // Main gate: two pillars and an arch at the highway entrance
  const gate = pxToWorld(MAP.spawn.point_px[0] + 10, MAP.spawn.point_px[1] - 10);
  const gateMat = new THREE.MeshStandardMaterial({ color: 0xd8cbb0, roughness: 0.8 });
  for (const dx of [-6, 6]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(1.6, 7, 1.6), gateMat);
    p.position.set(gate.x + dx, 3.5, gate.z);
    p.castShadow = true;
    scene.add(p);
    addCollider(gate.x + dx, gate.z, 1.2);
  }
  const arch = new THREE.Mesh(new THREE.BoxGeometry(13.6, 1.4, 1.6), gateMat);
  arch.position.set(gate.x, 7.2, gate.z);
  arch.castShadow = true;
  scene.add(arch);

  // Trees: instanced, placed off roads and away from buildings
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5a4130 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });
  const N = 350;
  const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.3, 0.4, 3, 6).translate(0, 1.5, 0), trunkMat, N);
  const leaves = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(2.6, 1).translate(0, 4.8, 0), leafMat, N);
  const m = new THREE.Matrix4();
  const p = new THREE.Vector3();
  const q = new THREE.Quaternion();
  const sc = new THREE.Vector3(1, 1, 1);
  const col = new THREE.Color();
  let placed = 0;
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const minX = pxToWorld(0, 0).x, maxX = pxToWorld(1441, 0).x;
  const minZ = pxToWorld(0, 0).z, maxZ = pxToWorld(0, 732).z;
  for (let tries = 0; tries < 8000 && placed < N; tries++) {
    const x = minX + rnd() * (maxX - minX);
    const z = minZ + rnd() * (maxZ - minZ);
    const nr = roadDistance(x, z);
    if (nr < 6) continue;
    if (buildingInfo.some((b) => Math.hypot(b.x - x, b.z - z) < b.r + 6)) continue;
    const s = 0.8 + rnd() * 0.6;
    p.set(x, 0, z);
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rnd() * 6.28);
    sc.set(s, s, s);
    m.compose(p, q, sc);
    trunks.setMatrixAt(placed, m);
    leaves.setMatrixAt(placed, m);
    col.setHSL(0.25 + rnd() * 0.07, 0.45, 0.22 + rnd() * 0.1);
    leaves.setColorAt(placed, col);
    placed++;
    addCollider(x, z, 0.6 * s);
  }
  trunks.count = placed;
  leaves.count = placed;
  trunks.instanceMatrix.needsUpdate = true;
  leaves.instanceMatrix.needsUpdate = true;
  if (leaves.instanceColor) leaves.instanceColor.needsUpdate = true;
  trunks.castShadow = leaves.castShadow = true;
  scene.add(trunks, leaves);

  return { buildings: buildingInfo, treeCount: placed };
}

function roadDistance(x, z) {
  const n = nearestRoad(x, z);
  return n ? n.d - n.s.halfWidth : Infinity;
}
