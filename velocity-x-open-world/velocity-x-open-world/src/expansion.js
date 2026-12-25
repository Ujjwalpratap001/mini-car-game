import * as THREE from 'three';
import { getRoutes, getSamples, groundHeight } from './roads.js';
import { addBoxCollider } from './scenery.js';

// World expansion beyond the campus: a cable-stayed bridge over the lake
// crossing, guardrails + lighting on the fast roads, and a small city
// district on the City Loop. All procedural, instanced where repeated.

function routeSamples(name) {
  const route = getRoutes().find((r) => r.name === name);
  if (!route) return [];
  const samples = getSamples();
  return Array.from({ length: route.count }, (_, k) => samples[route.start + k]);
}

function cityWindowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#8d97a5';
  ctx.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 6; col++) {
      const lit = ((row * 7 + col * 13) % 5) === 0;
      ctx.fillStyle = lit ? '#ffd98a' : '#22384c';
      ctx.fillRect(14 + col * 40, 14 + row * 30, 26, 19);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function buildCity(scene) {
  const group = new THREE.Group();
  group.name = 'VelocityX_City';
  scene.add(group);
  const texture = cityWindowTexture();
  const palette = [0xb8c0cc, 0x9fb4c8, 0xcbb59a, 0xa8b8a4, 0xc4a4a4, 0x8fa3b8];
  let seed = 9182;
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

  // Blocks inside and around the City Loop rectangle (-700..-420, 330..500).
  const spots = [];
  for (let gx = 0; gx < 5; gx++) {
    for (let gz = 0; gz < 3; gz++) {
      spots.push([-665 + gx * 52, 375 + gz * 42]);
    }
  }
  spots.push([-735, 380], [-735, 450], [-385, 380], [-385, 450], [-560, 545], [-650, 545], [-470, 545]);

  spots.forEach(([x, z], i) => {
    const w = 22 + random() * 16;
    const d = 20 + random() * 14;
    const h = 18 + random() * 52 + (i % 7 === 0 ? 26 : 0);
    const map = texture.clone();
    map.repeat.set(Math.max(1, w / 14), Math.max(1, h / 16));
    map.needsUpdate = true;
    const mat = new THREE.MeshStandardMaterial({
      color: palette[i % palette.length], map, roughness: 0.78, metalness: 0.08
    });
    const y = groundHeight(x, z);
    const tower = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    tower.position.set(x, y + h / 2 - 0.5, z);
    tower.castShadow = true;
    tower.receiveShadow = true;
    group.add(tower);
    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(w + 1, 1.1, d + 1),
      new THREE.MeshStandardMaterial({ color: 0x4a5158, roughness: 0.9 })
    );
    roof.position.set(x, y + h + 0.05, z);
    group.add(roof);
    if (h > 48) {
      const beacon = new THREE.Mesh(
        new THREE.SphereGeometry(0.55, 10, 8),
        new THREE.MeshStandardMaterial({ color: 0xff3344, emissive: 0xff2233, emissiveIntensity: 2.4 })
      );
      beacon.position.set(x, y + h + 2.2, z);
      group.add(beacon);
      const mast = new THREE.Mesh(
        new THREE.CylinderGeometry(0.09, 0.14, 2.4, 6),
        new THREE.MeshStandardMaterial({ color: 0x333a42, roughness: 0.6 })
      );
      mast.position.set(x, y + h + 1.1, z);
      group.add(mast);
    }
    addBoxCollider(x, z, w / 2, d / 2, 0);
  });

  // A simple "CITY" gateway sign on the City Link approach.
  const signCanvas = document.createElement('canvas');
  signCanvas.width = 512;
  signCanvas.height = 128;
  const ctx = signCanvas.getContext('2d');
  ctx.fillStyle = '#0d2b45';
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = '#54a8ff';
  ctx.lineWidth = 6;
  ctx.strokeRect(6, 6, 500, 116);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 56px Arial';
  ctx.textAlign = 'center';
  ctx.fillText('VELOCITY CITY', 256, 82);
  const signTex = new THREE.CanvasTexture(signCanvas);
  signTex.colorSpace = THREE.SRGBColorSpace;
  const sign = new THREE.Mesh(
    new THREE.BoxGeometry(11, 2.6, 0.3),
    new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.5 })
  );
  const sx = -600;
  const sz = 318;
  sign.position.set(sx, groundHeight(sx, sz) + 5.4, sz);
  group.add(sign);
  for (const off of [-4.6, 4.6]) {
    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.2, 4.4, 8),
      new THREE.MeshStandardMaterial({ color: 0x4a5553, metalness: 0.6, roughness: 0.4 })
    );
    post.position.set(sx + off, groundHeight(sx, sz) + 2.2, sz);
    group.add(post);
  }
}

function buildCableStayedBridge(scene) {
  const samples = routeSamples('LAKESIDE BRIDGE').filter((s) => s.bridge);
  if (samples.length < 20) return;
  const group = new THREE.Group();
  group.name = 'CableStayedBridge';
  scene.add(group);
  const steel = new THREE.MeshStandardMaterial({ color: 0xd7dde6, metalness: 0.55, roughness: 0.35 });
  const cableMat = new THREE.LineBasicMaterial({ color: 0xe8f2fb, transparent: true, opacity: 0.9 });

  // Two pylons at the thirds of the water crossing, cables fanning to the deck.
  const pylonAt = [Math.floor(samples.length * 0.33), Math.floor(samples.length * 0.68)];
  const cablePoints = [];
  for (const idx of pylonAt) {
    const s = samples[idx];
    const nx = -s.tz;
    const nz = s.tx;
    for (const side of [-1, 1]) {
      const px = s.x + nx * side * (s.halfWidth + 1.6);
      const pz = s.z + nz * side * (s.halfWidth + 1.6);
      const pylon = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 1.15, 46, 10), steel);
      pylon.position.set(px, s.y + 16, pz);
      pylon.castShadow = true;
      group.add(pylon);
      const top = new THREE.Vector3(px, s.y + 38.5, pz);
      for (let k = -9; k <= 9; k++) {
        if (k === 0) continue;
        const deck = samples[Math.max(0, Math.min(samples.length - 1, idx + k * 7))];
        cablePoints.push(top.clone());
        cablePoints.push(new THREE.Vector3(
          deck.x + nx * side * (deck.halfWidth + 0.4), deck.y + 1.1, deck.z + nz * side * (deck.halfWidth + 0.4)
        ));
      }
    }
    const beam = new THREE.Mesh(new THREE.BoxGeometry((s.halfWidth + 2) * 2, 1.1, 1.1), steel);
    beam.position.set(s.x, s.y + 30, s.z);
    beam.rotation.y = Math.atan2(s.tx, s.tz) + Math.PI / 2;
    group.add(beam);
  }
  const cableGeo = new THREE.BufferGeometry().setFromPoints(cablePoints);
  group.add(new THREE.LineSegments(cableGeo, cableMat));
}

function buildGuardrailsAndLights(scene) {
  const fastRoutes = ['HIGHWAY RING', 'DELHI ROAD', 'COASTAL HIGHWAY', 'LAKESIDE BRIDGE', 'AGRA-DELHI ROAD (NH-19)'];
  const postPositions = [];
  const railSegments = [];
  const lampPositions = [];
  for (const name of fastRoutes) {
    const samples = routeSamples(name);
    samples.forEach((s, k) => {
      const nx = -s.tz;
      const nz = s.tx;
      const off = (s.halfWidth ?? 5.5) + 1.1;
      if (k % 6 === 0) {
        for (const side of [-1, 1]) {
          postPositions.push([s.x + nx * side * off, s.y, s.z + nz * side * off]);
        }
      }
      if (k % 6 === 0 && k + 6 < samples.length) {
        const next = samples[k + 6];
        const nnx = -next.tz;
        const nnz = next.tx;
        for (const side of [-1, 1]) {
          railSegments.push([
            [s.x + nx * side * off, s.y + 0.75, s.z + nz * side * off],
            [next.x + nnx * side * off, next.y + 0.75, next.z + nnz * side * off]
          ]);
        }
      }
      if (k % 26 === 0) {
        const side = (k / 26) % 2 === 0 ? 1 : -1;
        lampPositions.push({
          x: s.x + nx * side * (off + 1.4), y: s.y, z: s.z + nz * side * (off + 1.4),
          tx: s.tx, tz: s.tz, side
        });
      }
    });
  }

  const dummy = new THREE.Object3D();
  const posts = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.16, 0.8, 0.16),
    new THREE.MeshStandardMaterial({ color: 0x9aa4ae, metalness: 0.6, roughness: 0.4 }),
    Math.max(1, postPositions.length)
  );
  postPositions.forEach(([x, y, z], i) => {
    dummy.position.set(x, y + 0.55, z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    posts.setMatrixAt(i, dummy.matrix);
  });
  posts.count = postPositions.length;
  posts.instanceMatrix.needsUpdate = true;
  posts.frustumCulled = false;
  scene.add(posts);

  const rails = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.08, 0.32, 1),
    new THREE.MeshStandardMaterial({ color: 0xc3ccd6, metalness: 0.65, roughness: 0.32 }),
    Math.max(1, railSegments.length)
  );
  railSegments.forEach(([a, b], i) => {
    const dx = b[0] - a[0];
    const dz = b[2] - a[2];
    const len = Math.hypot(dx, dz) || 1;
    dummy.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
    dummy.rotation.set(0, Math.atan2(dx, dz), 0);
    dummy.scale.set(1, 1, len);
    dummy.updateMatrix();
    rails.setMatrixAt(i, dummy.matrix);
  });
  rails.count = railSegments.length;
  rails.instanceMatrix.needsUpdate = true;
  rails.frustumCulled = false;
  scene.add(rails);

  const poles = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.13, 0.2, 8.6, 7).translate(0, 4.3, 0),
    new THREE.MeshStandardMaterial({ color: 0x4a5553, metalness: 0.7, roughness: 0.36 }),
    Math.max(1, lampPositions.length)
  );
  const heads = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.5, 0.16, 1.5),
    new THREE.MeshStandardMaterial({
      color: 0xf6e6bc, emissive: 0xffd98a, emissiveIntensity: 1.6, roughness: 0.3
    }),
    Math.max(1, lampPositions.length)
  );
  lampPositions.forEach((lamp, i) => {
    dummy.position.set(lamp.x, lamp.y + 0.3, lamp.z);
    dummy.rotation.set(0, Math.atan2(lamp.tx, lamp.tz), 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    poles.setMatrixAt(i, dummy.matrix);
    const nx = -lamp.tz * lamp.side;
    const nz = lamp.tx * lamp.side;
    dummy.position.set(lamp.x - nx * 1.1, lamp.y + 8.75, lamp.z - nz * 1.1);
    dummy.updateMatrix();
    heads.setMatrixAt(i, dummy.matrix);
  });
  poles.count = heads.count = lampPositions.length;
  poles.instanceMatrix.needsUpdate = true;
  heads.instanceMatrix.needsUpdate = true;
  poles.frustumCulled = heads.frustumCulled = false;
  scene.add(poles, heads);
}

export function buildExpansion(scene) {
  buildCity(scene);
  buildCableStayedBridge(scene);
  buildGuardrailsAndLights(scene);
}
